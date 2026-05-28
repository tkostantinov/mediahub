<?php

declare(strict_types=1);

namespace App\Service;

final class MagicNumberValidator
{
    /**
     * @var array<string, array<int, array{int, string}>>
     */
    private const SIGNATURES = [
        'jpg' => [[0, "\xFF\xD8\xFF"]],
        'jpeg' => [[0, "\xFF\xD8\xFF"]],
        'png' => [[0, "\x89\x50\x4E\x47\x0D\x0A\x1A\x0A"]],
        'gif' => [[0, 'GIF87a'], [0, 'GIF89a']],
        'webp' => [[0, 'RIFF'], [8, 'WEBP']],
        'bmp' => [[0, 'BM']],
        'mp4' => [[4, 'ftyp']],
        'mov' => [[4, 'ftyp']],
        'avi' => [[0, 'RIFF'], [8, 'AVI ']],
        'mkv' => [[0, "\x1A\x45\xDF\xA3"]],
        'webm' => [[0, "\x1A\x45\xDF\xA3"]],
    ];

    public function isValid(string $filePath, string $extension): bool
    {
        $extension = strtolower($extension);
        $rules = self::SIGNATURES[$extension] ?? null;
        if ($rules === null) {
            return false;
        }

        $handle = fopen($filePath, 'rb');
        if ($handle === false) {
            return false;
        }

        $header = fread($handle, 32);
        fclose($handle);

        if ($header === false) {
            return false;
        }

        foreach ($rules as [$offset, $pattern]) {
            if (substr($header, $offset, strlen($pattern)) !== $pattern) {
                return false;
            }
        }

        return true;
    }
}
