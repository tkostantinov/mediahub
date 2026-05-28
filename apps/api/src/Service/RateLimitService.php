<?php

declare(strict_types=1);

namespace App\Service;

final class RateLimitService
{
    private const WINDOW_SECONDS = 60;
    private const MAX_REQUESTS = 10;

    public function __construct(private ChunkStorageService $chunkStorage)
    {
    }

    public function consume(string $key): bool
    {
        $safeKey = preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', $key) ?? 'unknown';
        $path = sprintf('%s/ratelimit_%s.json', $this->chunkStorage->getStateDirectory(), $safeKey);

        $now = time();
        $events = [];
        if (is_file($path)) {
            $decoded = json_decode((string) file_get_contents($path), true);
            if (is_array($decoded)) {
                $events = array_values(array_filter($decoded, static fn ($ts) => is_int($ts) && $ts > ($now - self::WINDOW_SECONDS)));
            }
        }

        if (count($events) >= self::MAX_REQUESTS) {
            return false;
        }

        $events[] = $now;
        file_put_contents($path, json_encode($events, JSON_THROW_ON_ERROR));

        return true;
    }
}
