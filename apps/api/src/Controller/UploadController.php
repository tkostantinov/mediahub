<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\ChunkStorageService;
use App\Service\ChunkTrackingService;
use App\Service\DeduplicationService;
use App\Service\FileAssemblyService;
use App\Service\RateLimitService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Annotation\Route;

final class UploadController extends AbstractController
{
    public function __construct(
        private ChunkStorageService $chunkStorage,
        private ChunkTrackingService $chunkTracking,
        private FileAssemblyService $assembly,
        private DeduplicationService $deduplication,
        private RateLimitService $rateLimiter,
    ) {
    }

    #[Route('/health', name: 'health', methods: ['GET'])]
    public function health(): JsonResponse
    {
        return $this->json(['status' => 'ok']);
    }

    #[Route('/api/upload/initiate', name: 'upload_initiate', methods: ['POST'])]
    public function initiate(Request $request): JsonResponse
    {
        $ipKey = $request->getClientIp() ?? 'unknown';
        if (!$this->rateLimiter->consume($ipKey)) {
            return $this->json(['error' => 'RATE_LIMITED'], 429);
        }

        $payload = json_decode($request->getContent(), true);
        if (!is_array($payload)) {
            return $this->json(['error' => 'INVALID_JSON'], 400);
        }

        foreach (['fileName', 'fileSize', 'mimeType', 'md5', 'totalChunks'] as $requiredField) {
            if (!array_key_exists($requiredField, $payload)) {
                return $this->json(['error' => 'VALIDATION_FAILED', 'field' => $requiredField], 400);
            }
        }

        $fileName = (string) $payload['fileName'];
        $fileSize = (int) $payload['fileSize'];
        $totalChunks = (int) $payload['totalChunks'];
        $md5 = strtolower((string) $payload['md5']);

        if ($fileName === '' || $fileSize <= 0 || $totalChunks < 1 || $totalChunks > 4096) {
            return $this->json(['error' => 'VALIDATION_FAILED'], 400);
        }

        if (!preg_match('/^[a-f0-9]{32}$/', $md5)) {
            return $this->json(['error' => 'INVALID_MD5'], 400);
        }

        $extension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
        $allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'mp4', 'mov', 'avi', 'mkv', 'webm'];
        if ($extension === '' || !in_array($extension, $allowedExtensions, true)) {
            return $this->json(['error' => 'INVALID_EXTENSION'], 400);
        }

        $this->chunkStorage->ensureBaseDirectories();

        $duplicatePath = $this->deduplication->findByMd5($md5);
        if ($duplicatePath !== null) {
            return $this->json([
                'uploadId' => $md5,
                'chunkSize' => 1048576,
                'duplicate' => true,
                'filePath' => $duplicatePath,
            ]);
        }

        $uploadId = $this->chunkTracking->initiate([
            'fileName' => $fileName,
            'fileSize' => $fileSize,
            'mimeType' => (string) $payload['mimeType'],
            'md5' => $md5,
            'totalChunks' => $totalChunks,
        ]);

        return $this->json([
            'uploadId' => $uploadId,
            'chunkSize' => 1048576,
            'duplicate' => false,
        ]);
    }

    #[Route('/api/upload/chunk', name: 'upload_chunk', methods: ['POST'])]
    public function chunk(Request $request): JsonResponse
    {
        $uploadId = (string) $request->request->get('uploadId', '');
        $chunkIndex = (int) $request->request->get('chunkIndex', -1);

        /** @var UploadedFile|null $chunk */
        $chunk = $request->files->get('chunk');

        if ($uploadId === '' || $chunkIndex < 0 || $chunk === null) {
            return $this->json(['error' => 'VALIDATION_FAILED'], 400);
        }

        if (!$this->chunkTracking->hasState($uploadId)) {
            return $this->json(['error' => 'UPLOAD_NOT_FOUND'], 404);
        }

        $state = $this->chunkTracking->status($uploadId);
        $totalChunks = (int) $state['totalChunks'];
        if ($chunkIndex >= $totalChunks) {
            return $this->json(['error' => 'CHUNK_OUT_OF_RANGE'], 422);
        }

        if ($chunk->getSize() !== null && $chunk->getSize() > 1049600) {
            return $this->json(['error' => 'CHUNK_TOO_LARGE'], 413);
        }

        $this->chunkStorage->storeChunk($uploadId, $chunkIndex, $chunk);
        $updatedState = $this->chunkTracking->markReceived($uploadId, $chunkIndex);

        return $this->json([
            'chunkIndex' => $chunkIndex,
            'received' => true,
            'receivedChunks' => $updatedState['receivedChunks'],
        ]);
    }

    #[Route('/api/upload/finalize/{uploadId}', name: 'upload_finalize', methods: ['POST'])]
    public function finalizeUpload(string $uploadId): JsonResponse
    {
        if (!$this->chunkTracking->hasState($uploadId)) {
            return $this->json(['error' => 'UPLOAD_NOT_FOUND'], 404);
        }

        $state = $this->chunkTracking->status($uploadId);
        $missing = $this->chunkTracking->missingChunks($state);

        if (!empty($missing)) {
            return $this->json(['error' => 'INCOMPLETE_UPLOAD', 'missingChunks' => $missing], 422);
        }

        try {
            $filePath = $this->assembly->assemble($uploadId, $state);
            $this->chunkTracking->complete($uploadId);
            $this->chunkStorage->deleteChunkDirectory($uploadId);
        } catch (\RuntimeException $e) {
            $code = $e->getMessage();
            $httpCode = in_array($code, ['CHECKSUM_MISMATCH', 'MAGIC_NUMBER_MISMATCH', 'INCOMPLETE_UPLOAD'], true)
                ? 422
                : 400;

            return $this->json(['error' => $code], $httpCode);
        }

        return $this->json([
            'uploadId' => $uploadId,
            'status' => 'complete',
            'filePath' => $filePath,
            'md5' => $state['md5'],
        ]);
    }

    #[Route('/api/upload/status/{uploadId}', name: 'upload_status', methods: ['GET'])]
    public function status(string $uploadId): JsonResponse
    {
        if (!$this->chunkTracking->hasState($uploadId)) {
            return $this->json(['error' => 'UPLOAD_NOT_FOUND'], 404);
        }

        $state = $this->chunkTracking->status($uploadId);
        $missing = $this->chunkTracking->missingChunks($state);

        return $this->json([
            'uploadId' => $uploadId,
            'status' => $state['status'],
            'totalChunks' => $state['totalChunks'],
            'receivedChunks' => $state['receivedChunks'],
            'missingChunks' => $missing,
            'expiresAt' => date(DATE_ATOM, (int) $state['expiresAt']),
        ]);
    }
}
