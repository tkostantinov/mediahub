<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Service\ChunkStorageService;
use App\Service\RateLimitService;
use PHPUnit\Framework\TestCase;

final class RateLimitServiceTest extends TestCase
{
    private string $tmpDir;
    private string $previousCwd;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tmpDir = sys_get_temp_dir() . '/mediahub_ratelimit_' . bin2hex(random_bytes(6));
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

    public function testAllowsTenRequestsAndBlocksEleventhWithinWindow(): void
    {
        $chunkStorage = new ChunkStorageService();
        $chunkStorage->ensureBaseDirectories();
        $rateLimiter = new RateLimitService($chunkStorage);

        for ($i = 0; $i < 10; $i++) {
            self::assertTrue($rateLimiter->consume('127.0.0.1'));
        }

        self::assertFalse($rateLimiter->consume('127.0.0.1'));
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
