<?php

declare(strict_types=1);

namespace App\Service;

use Symfony\Component\HttpFoundation\File\UploadedFile;

final class ChunkStorageService
{
    private string $basePath;

    public function __construct()
    {
        $this->basePath = 'var/uploads';
    }

    public function ensureBaseDirectories(): void
    {
        $this->ensureDirectory($this->basePath);
        $this->ensureDirectory($this->getChunksBaseDirectory());
        $this->ensureDirectory($this->getFilesBaseDirectory());
        $this->ensureDirectory($this->getStateDirectory());
    }

    public function getChunkDirectory(string $uploadId): string
    {
        return sprintf('%s/%s', $this->getChunksBaseDirectory(), $uploadId);
    }

    public function getChunkPath(string $uploadId, int $chunkIndex): string
    {
        return sprintf('%s/%d.chunk', $this->getChunkDirectory($uploadId), $chunkIndex);
    }

    public function storeChunk(string $uploadId, int $chunkIndex, UploadedFile $chunk): void
    {
        $chunkDir = $this->getChunkDirectory($uploadId);
        $this->ensureDirectory($chunkDir);
        $chunk->move($chunkDir, sprintf('%d.chunk', $chunkIndex));
    }

    public function listChunkIndexes(string $uploadId): array
    {
        $chunkDir = $this->getChunkDirectory($uploadId);
        if (!is_dir($chunkDir)) {
            return [];
        }

        $indexes = [];
        foreach (glob($chunkDir . '/*.chunk') ?: [] as $chunkPath) {
            $fileName = basename($chunkPath);
            $index = (int) str_replace('.chunk', '', $fileName);
            $indexes[] = $index;
        }

        sort($indexes);
        return $indexes;
    }

    public function deleteChunkDirectory(string $uploadId): void
    {
        $chunkDir = $this->getChunkDirectory($uploadId);
        if (!is_dir($chunkDir)) {
            return;
        }

        foreach (glob($chunkDir . '/*') ?: [] as $filePath) {
            @unlink($filePath);
        }
        @rmdir($chunkDir);
    }

    public function getFilesBaseDirectory(): string
    {
        return sprintf('%s/files', $this->basePath);
    }

    public function getStateDirectory(): string
    {
        return sprintf('%s/state', $this->basePath);
    }

    public function getChunksBaseDirectory(): string
    {
        return sprintf('%s/chunks', $this->basePath);
    }

    public function buildFinalFilePath(string $md5, string $extension): string
    {
        $year = date('Y');
        $month = date('m');
        $targetDir = sprintf('%s/%s/%s', $this->getFilesBaseDirectory(), $year, $month);
        $this->ensureDirectory($targetDir);

        return sprintf('%s/%s.%s', $targetDir, $md5, $extension);
    }

    public function ensureDirectory(string $path): void
    {
        if (!is_dir($path)) {
            mkdir($path, 0775, true);
        }
    }
}
