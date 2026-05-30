<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Service\ChunkStorageService;
use App\Service\ChunkTrackingService;
use PHPUnit\Framework\TestCase;

final class ChunkTrackingServiceTest extends TestCase
{
    private string $tmpDir;
    private string $previousCwd;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tmpDir = sys_get_temp_dir() . '/mediahub_chunktracking_' . bin2hex(random_bytes(6));
        mkdir($this->tmpDir, 0775, true);

        $this->previousCwd = getcwd() ?: '/';
        chdir($this->tmpDir);
    }

    protected function tearDown(): void
    {
        chdir($this->previousCwd);
        $this->deleteDirectory($this->tmpDir);
        parent::tearDown();
    }

    public function testComputesMissingChunksAfterProgressUpdates(): void
    {
        $chunkStorage = new ChunkStorageService();
        $service = new ChunkTrackingService($chunkStorage);

        $uploadId = $service->initiate([
            'fileName' => 'video.mp4',
            'fileSize' => 100,
            'mimeType' => 'video/mp4',
            'md5' => md5('payload'),
            'totalChunks' => 4,
        ]);

        $service->markReceived($uploadId, 0);
        $state = $service->markReceived($uploadId, 2);

        self::assertSame([1, 3], $service->missingChunks($state));
        self::assertSame('uploading', $state['status']);
    }

    private function deleteDirectory(string $path): void
    {
        if (!is_dir($path)) {
            return;
        }

        $items = scandir($path);
        if (!is_array($items)) {
            return;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }

            $fullPath = $path . '/' . $item;
            if (is_dir($fullPath)) {
                $this->deleteDirectory($fullPath);
                continue;
            }

            @unlink($fullPath);
        }

        @rmdir($path);
    }
}
