---
name: file-validation
description: >
  Implement comprehensive file validation for media upload systems — both client-side
  (instant, pre-upload) and server-side (magic number, checksum). Use this skill for:
  MIME type checking, file size limits, magic number / binary signature detection,
  MD5 checksum validation, file type whitelisting, upload rate limiting, or any
  security-focused file handling. Trigger on: "validate file", "magic number",
  "file type check", "MIME type", "file whitelist", "checksum", "MD5 validation",
  "malicious file", or "file security". Always use this skill when adding validation
  logic to either the upload client or Symfony server.
---

# File Validation Skill

Two-layer validation: client-side (instant UX feedback) + server-side (authoritative
security). Never trust client validation alone.

## Validation Layers

```
Layer 1 – Client (instant, pre-upload)
  ├── File count: 1–10
  ├── File size: ≤ 2 GB per file
  └── MIME type: image/* or video/* (browser-reported)

Layer 2 – Server (authoritative)
  ├── Extension whitelist
  ├── Magic number (binary signature)
  ├── Reassembled MD5 vs declared MD5
  └── Rate limiting (10 req/min/IP)
```

## Client-Side Validation (TypeScript)

```ts
export const LIMITS = {
  maxFiles:    10,
  maxFileSize: 2 * 1024 * 1024 * 1024, // 2 GB
  allowedTypes: ['image/', 'video/'] as const,
};

export interface FileError {
  file: File;
  code: 'TOO_MANY_FILES' | 'FILE_TOO_LARGE' | 'INVALID_TYPE';
  message: string;
}

export function validateFileList(
  files: File[],
  existing: number = 0
): { valid: File[]; errors: FileError[] } {
  const errors: FileError[] = [];
  const valid: File[]       = [];

  if (files.length + existing > LIMITS.maxFiles) {
    // Report as a batch error on the first excess file
    const allowed = LIMITS.maxFiles - existing;
    files.slice(allowed).forEach(f =>
      errors.push({ file: f, code: 'TOO_MANY_FILES',
        message: `Max ${LIMITS.maxFiles} files. "${f.name}" was not added.` })
    );
    files = files.slice(0, allowed);
  }

  for (const file of files) {
    if (file.size > LIMITS.maxFileSize) {
      errors.push({ file, code: 'FILE_TOO_LARGE',
        message: `"${file.name}" exceeds the 2 GB limit.` });
      continue;
    }
    const typeOk = LIMITS.allowedTypes.some(t => file.type.startsWith(t));
    if (!typeOk) {
      errors.push({ file, code: 'INVALID_TYPE',
        message: `"${file.name}" is not an image or video.` });
      continue;
    }
    valid.push(file);
  }

  return { valid, errors };
}
```

## Server-Side Extension Whitelist

```php
// src/Validator/AllowedExtensionValidator.php
class AllowedExtensionValidator
{
    private const ALLOWED = [
        // Images
        'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'heic',
        // Videos
        'mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'm4v', '3gp',
    ];

    public function isAllowed(string $fileName): bool
    {
        $ext = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
        return in_array($ext, self::ALLOWED, true);
    }
}
```

## Magic Number Signatures (Full Reference)

```php
class MagicNumberValidator
{
    // [offset, bytes_to_match]
    // Use null offset for "anywhere in first 16 bytes" patterns
    private const SIGNATURES = [
        'jpg'  => [[0, "\xFF\xD8\xFF"]],
        'jpeg' => [[0, "\xFF\xD8\xFF"]],
        'png'  => [[0, "\x89\x50\x4E\x47\x0D\x0A\x1A\x0A"]],
        'gif'  => [[0, "GIF87a"], [0, "GIF89a"]],
        'webp' => [[0, "RIFF"], [8, "WEBP"]],       // two checks
        'bmp'  => [[0, "BM"]],
        'tiff' => [[0, "II*\x00"], [0, "MM\x00*"]], // little + big endian
        'heic' => [[4, "ftyp"]],                     // ISO base media
        'mp4'  => [[4, "ftyp"]],
        'mov'  => [[4, "ftyp"], [4, "moov"]],
        'avi'  => [[0, "RIFF"], [8, "AVI "]],
        'mkv'  => [[0, "\x1A\x45\xDF\xA3"]],
        'webm' => [[0, "\x1A\x45\xDF\xA3"]],        // same as mkv
        'flv'  => [[0, "FLV"]],
        '3gp'  => [[4, "ftyp3gp"]],
    ];

    public function validate(string $filePath, string $ext): bool
    {
        $ext  = strtolower($ext);
        $sigs = self::SIGNATURES[$ext] ?? null;
        if (!$sigs) return false;   // unknown extension = reject

        $handle = fopen($filePath, 'rb');
        $header = fread($handle, 32);
        fclose($handle);

        // ALL offset+pattern pairs must match
        foreach ($sigs as [$offset, $pattern]) {
            if (substr($header, $offset, strlen($pattern)) !== $pattern) {
                return false;
            }
        }
        return true;
    }
}
```

## MD5 Checksum Validation

```php
// After assembly, verify integrity
$actualMd5 = md5_file($assembledPath);
if (!hash_equals($declaredMd5, $actualMd5)) {
    throw new ChecksumMismatchException(
        "Integrity check failed: declared={$declaredMd5}, actual={$actualMd5}"
    );
}
```

On the client, compute MD5 before initiating:

```ts
import SparkMD5 from 'spark-md5';   // npm install spark-md5

export function computeMd5(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const spark  = new SparkMD5.ArrayBuffer();
    const chunkSize = 2 * 1024 * 1024; // 2 MB read chunks
    let offset = 0;

    reader.onload = (e) => {
      spark.append(e.target!.result as ArrayBuffer);
      offset += chunkSize;
      if (offset < file.size) {
        reader.readAsArrayBuffer(file.slice(offset, offset + chunkSize));
      } else {
        resolve(spark.end());
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file.slice(0, chunkSize));
  });
}
```

## Error Codes & HTTP Status Mapping

| Code | HTTP | Meaning |
|------|------|---------|
| `INVALID_EXTENSION` | 400 | Extension not whitelisted |
| `MAGIC_NUMBER_MISMATCH` | 422 | Binary signature doesn't match extension |
| `CHECKSUM_MISMATCH` | 422 | MD5 differs from declared |
| `FILE_TOO_LARGE` | 413 | Exceeds server size limit |
| `RATE_LIMITED` | 429 | Too many requests |
| `DUPLICATE_FILE` | 200 | Already exists (return existing path) |

## Symfony Constraint (DTO Validation)

```php
class InitiateUploadDto
{
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    public string $fileName;

    #[Assert\Positive]
    #[Assert\LessThanOrEqual(2 * 1024 * 1024 * 1024)]
    public int $fileSize;

    #[Assert\Regex('/^[a-f0-9]{32}$/')]
    public string $md5;

    #[Assert\Choice(['image/jpeg','image/png','image/gif','image/webp',
                     'video/mp4','video/quicktime','video/x-msvideo',
                     'video/x-matroska','video/webm'])]
    public string $mimeType;

    #[Assert\Range(min: 1, max: 2048)]
    public int $totalChunks;
}
```
