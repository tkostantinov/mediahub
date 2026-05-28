---
name: symfony-upload-api
description: >
  Build the Symfony 6 / PHP server-side of a chunked media upload system.
  Use this skill for: Symfony controllers for chunk reception, file reassembly,
  magic number validation, MD5 deduplication, organized directory storage,
  Redis-backed chunk tracking, rate limiting, and automated cleanup commands.
  Trigger on: "Symfony upload", "PHP chunk handler", "file reassembly", "magic
  number detection", "upload controller", "chunk cleanup", or any server-side
  work for the media upload project. Always use this skill before writing any
  Symfony controller, service, or console command related to file uploads.
---

# Symfony Upload API Skill

Implements the PHP/Symfony 6 server: chunk reception + reassembly, magic number
validation, MD5 deduplication, Redis chunk tracking, rate limiting, and scheduled
cleanup.

## Bundle / Service Map

```
src/
├── Controller/
│   └── UploadController.php      ← REST endpoints
├── Service/
│   ├── ChunkStorageService.php   ← temp chunk I/O
│   ├── FileAssemblyService.php   ← concatenation + validation
│   ├── DeduplicationService.php  ← MD5 lookup
│   ├── ChunkTrackingService.php  ← Redis state
│   └── MagicNumberValidator.php  ← binary signature check
├── Command/
│   └── CleanupUploadsCommand.php ← cron-driven cleanup
└── Entity/
    └── UploadRecord.php          ← Doctrine entity
```

## Chunk Directory Layout

```
var/uploads/
├── chunks/
│   └── {uploadId}/
│       ├── 0.chunk
│       ├── 1.chunk
│       └── meta.json         ← stored on initiate
└── files/
    └── {YYYY}/
        └── {MM}/
            └── {MD5}.{ext}   ← deduplicated by checksum
```

## Controller Endpoints

### POST /api/upload/initiate

```php
#[Route('/api/upload/initiate', methods: ['POST'])]
#[RateLimit(limit: 10, period: 60)]     // ≤10 req/min per IP
public function initiate(Request $request): JsonResponse
{
    $dto = $this->serializer->deserialize(
        $request->getContent(), InitiateUploadDto::class, 'json'
    );
    $this->validator->validate($dto);

    // Deduplication check before accepting
    if ($existing = $this->dedup->findByMd5($dto->md5)) {
        return $this->json(['uploadId' => $existing->id, 'duplicate' => true, 'filePath' => $existing->path]);
    }

    $uploadId = $this->chunkTracking->initiate($dto);
    return $this->json(['uploadId' => $uploadId, 'chunkSize' => 1048576]);
}
```

### POST /api/upload/chunk

```php
#[Route('/api/upload/chunk', methods: ['POST'])]
public function uploadChunk(Request $request): JsonResponse
{
    $uploadId   = $request->request->get('uploadId');
    $chunkIndex = (int)$request->request->get('chunkIndex');
    $chunk      = $request->files->get('chunk');

    $this->chunkStorage->store($uploadId, $chunkIndex, $chunk);
    $this->chunkTracking->markReceived($uploadId, $chunkIndex);

    return $this->json(['chunkIndex' => $chunkIndex, 'received' => true]);
}
```

### POST /api/upload/finalize/{uploadId}

```php
#[Route('/api/upload/finalize/{uploadId}', methods: ['POST'])]
public function finalize(string $uploadId): JsonResponse
{
    $meta     = $this->chunkTracking->getMeta($uploadId);
    $missing  = $this->chunkTracking->getMissingChunks($uploadId);

    if (!empty($missing)) {
        return $this->json(['error' => 'INCOMPLETE_UPLOAD', 'missingChunks' => $missing], 422);
    }

    $filePath = $this->assembly->assemble($uploadId, $meta);
    $this->chunkTracking->complete($uploadId);
    $this->chunkStorage->cleanup($uploadId);   // remove temp chunks

    return $this->json(['filePath' => $filePath, 'status' => 'complete']);
}
```

## Magic Number Validation

Validate AFTER assembly — never trust MIME type alone:

```php
class MagicNumberValidator
{
    private const SIGNATURES = [
        'jpg'  => ["\xFF\xD8\xFF"],
        'png'  => ["\x89PNG\r\n\x1a\n"],
        'gif'  => ['GIF87a', 'GIF89a'],
        'webp' => ['RIFF????WEBP'],      // bytes 0-3 + 8-11
        'mp4'  => ['????ftyp'],           // box type at offset 4
        'mov'  => ['????ftyp', '????moov'],
        'avi'  => ['RIFF????AVI '],
        'mkv'  => ["\x1A\x45\xDF\xA3"],
    ];

    public function validate(string $filePath, string $declaredExtension): bool
    {
        $handle = fopen($filePath, 'rb');
        $header = fread($handle, 16);
        fclose($handle);
        foreach (self::SIGNATURES[$declaredExtension] ?? [] as $sig) {
            if ($this->matches($header, $sig)) return true;
        }
        return false;
    }
}
```

## Redis Chunk Tracking

```php
class ChunkTrackingService
{
    // Key schema: upload:{uploadId}:meta  → JSON (fileName, totalChunks, …)
    //             upload:{uploadId}:chunks → Redis SET of received indices
    //             upload:{uploadId}:status → string

    public function initiate(InitiateUploadDto $dto): string
    {
        $id = Uuid::v4()->toRfc4122();
        $this->redis->setex("upload:{$id}:meta",   86400, json_encode($dto));
        $this->redis->set("upload:{$id}:status", 'pending');
        return $id;
    }

    public function markReceived(string $id, int $chunk): void
    {
        $this->redis->sadd("upload:{$id}:chunks", $chunk);
        $this->redis->set("upload:{$id}:status", 'uploading');
        $this->redis->expire("upload:{$id}:chunks", 86400); // 24h
    }

    public function getMissingChunks(string $id): array
    {
        $meta  = json_decode($this->redis->get("upload:{$id}:meta"), true);
        $total = range(0, $meta['totalChunks'] - 1);
        $have  = $this->redis->smembers("upload:{$id}:chunks");
        return array_values(array_diff($total, $have));
    }
}
```

## File Deduplication

```php
class DeduplicationService
{
    public function findByMd5(string $md5): ?UploadRecord
    {
        return $this->repository->findOneBy(['md5' => $md5]);
    }

    public function register(string $filePath, string $md5): UploadRecord
    {
        // Destination: var/uploads/files/YYYY/MM/{md5}.{ext}
        $dest = $this->buildPath($filePath, $md5);
        if (!file_exists($dest)) rename($filePath, $dest);
        return $this->repository->save(new UploadRecord($md5, $dest));
    }
}
```

## Automated Cleanup Command

```php
#[AsCommand(name: 'uploads:cleanup')]
class CleanupUploadsCommand extends Command
{
    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        // 1. Delete incomplete chunk dirs older than 30 min
        $this->purgeStaleChunks(30 * 60);

        // 2. Delete completed files older than 30 days
        $this->purgeExpiredFiles(30 * 86400);

        return Command::SUCCESS;
    }
}
```

Cron schedule (add to `config/packages/scheduler.yaml` or system cron):

```
*/30 * * * *  php bin/console uploads:cleanup
```

## Rate Limiting

Use Symfony's built-in rate limiter:

```yaml
# config/packages/rate_limiter.yaml
framework:
  rate_limiter:
    upload_initiate:
      policy: sliding_window
      limit: 10
      interval: '1 minute'
```

```php
// In controller:
$limiter = $this->rateLimiterFactory->create($request->getClientIp());
if (!$limiter->consume()->isAccepted()) {
    return $this->json(['error' => 'RATE_LIMITED'], 429);
}
```

## Security Checklist

- [ ] Whitelist file extensions: `jpg, jpeg, png, gif, webp, mp4, mov, avi, mkv, webm`
- [ ] Magic number validation on finalize
- [ ] uploadId format validated (UUID v4 only)
- [ ] chunkIndex bounds checked against totalChunks
- [ ] Max chunk size enforced (1 MB + 1 KB tolerance)
- [ ] Rate limiting on `/initiate` (10 req/min/IP)
- [ ] Chunk dir traversal prevented (basename sanitization)

## References

- `references/symfony-services.md` — DI wiring, service tags, event subscribers
- `references/doctrine-entities.md` — UploadRecord entity + migration
- `scripts/cleanup-orphans.sh` — Manual filesystem audit script
