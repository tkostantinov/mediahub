<?php

declare(strict_types=1);

namespace App\Service;

final class FileAssemblyService
{
    public function __construct(
        private ChunkStorageService $chunkStorage,
        private DeduplicationService $deduplication,
        private MagicNumberValidator $magicNumberValidator,
    ) {
    }

    /**
     * @param array{fileName:string,md5:string,totalChunks:int} $state
     */
    public function assemble(string $uploadId, array $state): string
    {
        $this->chunkStorage->ensureBaseDirectories();

        $chunkDir = $this->chunkStorage->getChunkDirectory($uploadId);
        $tmpFile = sprintf('%s/%s.assembled.tmp', $chunkDir, $uploadId);

        $output = fopen($tmpFile, 'wb');
        if ($output === false) {
            throw new \RuntimeException('ASSEMBLY_OPEN_FAILED');
        }

        $totalChunks = (int) $state['totalChunks'];
        for ($i = 0; $i < $totalChunks; $i++) {
            $chunkPath = $this->chunkStorage->getChunkPath($uploadId, $i);
            if (!is_file($chunkPath)) {
                fclose($output);
                @unlink($tmpFile);
                throw new \RuntimeException('INCOMPLETE_UPLOAD');
            }

            $chunkData = file_get_contents($chunkPath);
            if ($chunkData === false) {
                fclose($output);
                @unlink($tmpFile);
                throw new \RuntimeException('CHUNK_READ_FAILED');
            }

            fwrite($output, $chunkData);
        }

        fclose($output);

        $actualMd5 = hash_file('md5', $tmpFile);
        $declaredMd5 = strtolower((string) $state['md5']);
        if (!is_string($actualMd5) || !hash_equals($declaredMd5, $actualMd5)) {
            @unlink($tmpFile);
            throw new \RuntimeException('CHECKSUM_MISMATCH');
        }

        $extension = strtolower(pathinfo((string) $state['fileName'], PATHINFO_EXTENSION));
        if ($extension === '') {
            @unlink($tmpFile);
            throw new \RuntimeException('INVALID_EXTENSION');
        }

        if (!$this->magicNumberValidator->isValid($tmpFile, $extension)) {
            @unlink($tmpFile);
            throw new \RuntimeException('MAGIC_NUMBER_MISMATCH');
        }

        return $this->deduplication->moveIntoFinalLocation($tmpFile, $declaredMd5, $extension);
    }
}
