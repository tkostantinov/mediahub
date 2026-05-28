<?php

declare(strict_types=1);

namespace App\Service;

final class ChunkTrackingService
{
    private const STATE_TTL_SECONDS = 86400;

    public function __construct(private ChunkStorageService $chunkStorage)
    {
    }

    /**
     * @param array{fileName:string,fileSize:int,mimeType:string,md5:string,totalChunks:int} $payload
     */
    public function initiate(array $payload): string
    {
        $this->chunkStorage->ensureBaseDirectories();
        $uploadId = $this->newUploadId();

        $state = [
            'uploadId' => $uploadId,
            'status' => 'pending',
            'fileName' => $payload['fileName'],
            'fileSize' => $payload['fileSize'],
            'mimeType' => $payload['mimeType'],
            'md5' => strtolower($payload['md5']),
            'totalChunks' => $payload['totalChunks'],
            'receivedChunks' => [],
            'createdAt' => time(),
            'updatedAt' => time(),
            'expiresAt' => time() + 86400,
        ];

        $this->writeState($uploadId, $state);

        return $uploadId;
    }

    public function markReceived(string $uploadId, int $chunkIndex): array
    {
        $state = $this->requireState($uploadId);
        $received = $state['receivedChunks'];
        if (!in_array($chunkIndex, $received, true)) {
            $received[] = $chunkIndex;
            sort($received);
        }

        $state['receivedChunks'] = $received;
        $state['status'] = 'uploading';
        $state['updatedAt'] = time();
        $state['expiresAt'] = time() + 86400;

        $this->writeState($uploadId, $state);
        return $state;
    }

    public function complete(string $uploadId): array
    {
        $state = $this->requireState($uploadId);
        $state['status'] = 'complete';
        $state['updatedAt'] = time();
        $this->writeState($uploadId, $state);

        return $state;
    }

    public function status(string $uploadId): array
    {
        return $this->requireState($uploadId);
    }

    public function missingChunks(array $state): array
    {
        $total = (int) $state['totalChunks'];
        $expected = $total > 0 ? range(0, $total - 1) : [];
        $received = array_map('intval', $state['receivedChunks']);
        return array_values(array_diff($expected, $received));
    }

    public function hasState(string $uploadId): bool
    {
        $redis = $this->getRedisClient();
        if ($redis !== null) {
            return $redis->exists($this->redisKey($uploadId)) > 0;
        }

        return is_file($this->getStatePath($uploadId));
    }

    public function removeState(string $uploadId): void
    {
        $redis = $this->getRedisClient();
        if ($redis !== null) {
            $redis->del($this->redisKey($uploadId));
        }

        $path = $this->getStatePath($uploadId);
        if (is_file($path)) {
            @unlink($path);
        }
    }

    private function newUploadId(): string
    {
        return bin2hex(random_bytes(16));
    }

    private function getStatePath(string $uploadId): string
    {
        return sprintf('%s/%s.json', $this->chunkStorage->getStateDirectory(), $uploadId);
    }

    private function redisKey(string $uploadId): string
    {
        return sprintf('upload:%s:state', $uploadId);
    }

    private function requireState(string $uploadId): array
    {
        $redis = $this->getRedisClient();
        if ($redis !== null) {
            $raw = $redis->get($this->redisKey($uploadId));
            if (is_string($raw)) {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    return $decoded;
                }
            }
        }

        $path = $this->getStatePath($uploadId);
        if (!is_file($path)) {
            throw new \RuntimeException('UPLOAD_NOT_FOUND');
        }

        $decoded = json_decode((string) file_get_contents($path), true);
        if (!is_array($decoded)) {
            throw new \RuntimeException('UPLOAD_STATE_CORRUPTED');
        }

        return $decoded;
    }

    private function writeState(string $uploadId, array $state): void
    {
        $redis = $this->getRedisClient();
        if ($redis !== null) {
            $redis->setex(
                $this->redisKey($uploadId),
                self::STATE_TTL_SECONDS,
                json_encode($state, JSON_THROW_ON_ERROR)
            );
            return;
        }

        $this->chunkStorage->ensureBaseDirectories();
        file_put_contents(
            $this->getStatePath($uploadId),
            json_encode($state, JSON_THROW_ON_ERROR)
        );
    }

    private function getRedisClient(): ?object
    {
        $redisClass = '\\Redis';
        if (!class_exists($redisClass)) {
            return null;
        }

        static $redis = null;
        static $attempted = false;
        if ($attempted) {
            return $redis;
        }
        $attempted = true;

        $dsn = $_ENV['REDIS_URL'] ?? getenv('REDIS_URL') ?: 'redis://127.0.0.1:6379';
        $parts = parse_url($dsn);
        if (!is_array($parts) || !isset($parts['host'])) {
            return null;
        }

        $host = (string) $parts['host'];
        $port = isset($parts['port']) ? (int) $parts['port'] : 6379;

        $client = new $redisClass();

        try {
            if (!$client->connect($host, $port, 1.5)) {
                return null;
            }
        } catch (\Throwable) {
            return null;
        }

        $redis = $client;
        return $redis;
    }
}
