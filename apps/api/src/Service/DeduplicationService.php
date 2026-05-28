<?php

declare(strict_types=1);

namespace App\Service;

final class DeduplicationService
{
    public function __construct(private ChunkStorageService $chunkStorage)
    {
    }

    public function findByMd5(string $md5): ?string
    {
        $root = $this->chunkStorage->getFilesBaseDirectory();
        if (!is_dir($root)) {
            return null;
        }

        $iterator = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS)
        );

        foreach ($iterator as $item) {
            if (!$item->isFile()) {
                continue;
            }

            $fileName = $item->getFilename();
            if (str_starts_with($fileName, $md5 . '.')) {
                return $item->getPathname();
            }
        }

        return null;
    }

    public function moveIntoFinalLocation(string $tempPath, string $md5, string $extension): string
    {
        $finalPath = $this->chunkStorage->buildFinalFilePath($md5, $extension);
        if (!file_exists($finalPath)) {
            rename($tempPath, $finalPath);
        } else {
            @unlink($tempPath);
        }

        return $finalPath;
    }
}
