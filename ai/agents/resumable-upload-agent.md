# Agent: Resumable Upload Agent

## Role
Implements the advanced resumable upload system: client-side state persistence
that survives page reloads / app restarts, and server-side Redis chunk tracking
with 24-hour cache. Use when the user asks for "resumable uploads", "resume after
crash", "persist upload state", or "recover incomplete upload".

## Resumability Contract

An upload is resumable if:
1. Client can reconstruct `{ uploadId, completedChunks[], totalChunks, fileSize }` after restart
2. Server can return the set of already-received chunks via `GET /api/upload/status/{uploadId}`
3. Client skips already-received chunks and only sends missing ones

## Client: Resume on Mount

```ts
// On app/page load, check for in-progress uploads
async function resumeIncompleteUploads(files: FileList): Promise<void> {
  const savedStates = await loadUploadState();    // from localStorage / AsyncStorage

  for (const saved of savedStates) {
    if (saved.status !== 'uploading' && saved.status !== 'paused') continue;

    // Verify server still has this upload
    const status = await fetchUploadStatus(saved.uploadId);
    if (status.status === 'expired') {
      await clearUploadState(saved.uploadId);     // stale, discard
      continue;
    }

    // Build missing chunk list from server's authoritative answer
    const missingChunks = status.missingChunks;

    // Match against file in the current file list (by name + size)
    const file = findMatchingFile(files, saved);
    if (!file) continue;   // user didn't re-select the file — skip

    // Re-queue only the missing chunks
    dispatch({ type: 'RESUME', uploadId: saved.uploadId, missingChunks, file });
  }
}
```

## Client: State Persistence Points

Save state after every chunk completes (not just at intervals):

```ts
async function onChunkComplete(uploadId: string, chunkIndex: number): Promise<void> {
  await updateUploadState(uploadId, state => ({
    ...state,
    completedChunks: [...state.completedChunks, chunkIndex],
  }));
}
```

Also save on: pause, cancel, error, complete.

## Server: Redis Chunk Cache (24h)

```php
// In ChunkTrackingService — extend TTL on every chunk received
public function markReceived(string $uploadId, int $chunk): void
{
    $key = "upload:{$uploadId}:chunks";
    $this->redis->sadd($key, $chunk);
    $this->redis->expire($key, 86400);   // reset 24h window on activity

    $metaKey = "upload:{$uploadId}:meta";
    $this->redis->expire($metaKey, 86400);
}
```

## GET /api/upload/status/{uploadId} (server)

This endpoint is the resume handshake. It must return the authoritative chunk list:

```php
#[Route('/api/upload/status/{uploadId}', methods: ['GET'])]
public function status(string $uploadId): JsonResponse
{
    $meta    = $this->chunkTracking->getMeta($uploadId);
    if (!$meta) return $this->json(['error' => 'NOT_FOUND'], 404);

    $missing = $this->chunkTracking->getMissingChunks($uploadId);
    $have    = $this->chunkTracking->getReceivedChunks($uploadId);

    return $this->json([
        'uploadId'       => $uploadId,
        'status'         => $this->chunkTracking->getStatus($uploadId),
        'receivedChunks' => $have,
        'missingChunks'  => $missing,
        'totalChunks'    => $meta['totalChunks'],
        'expiresAt'      => $this->chunkTracking->getExpiry($uploadId),
    ]);
}
```

## Resume Flow Sequence

```
Client restart / page reload
         │
         ▼
Load saved states from localStorage
         │
         ▼
For each saved upload:
  GET /api/upload/status/{uploadId}
         │
  ┌──────┴──────┐
  │             │
expired      still valid
  │             │
discard      merge missingChunks
             from server into queue
                 │
                 ▼
         Resume uploading
         (skip received chunks)
```

## File Matching on Mobile (React Native)

Mobile can't re-select a file by name alone — the URI changes between sessions.
Prompt the user to re-select files that have pending uploads on launch:

```ts
useEffect(() => {
  const pending = savedStates.filter(s => s.status === 'uploading');
  if (pending.length > 0) {
    Alert.alert(
      'Resume Uploads',
      `You have ${pending.length} incomplete upload(s). Re-select the files to resume.`,
      [{ text: 'OK' }]
    );
  }
}, []);
```

After re-selection, match by `fileName` + `fileSize`.

## Expiry Handling

- Server expires chunk data after 24h of inactivity (Redis TTL)
- Client prunes saved state older than 24h (even if status is not 'complete')
- On mismatch (client thinks in-progress, server says expired): show "Upload expired — please restart"

```ts
function pruneExpiredStates(states: UploadState[]): UploadState[] {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return states.filter(s =>
    s.status === 'complete' || s.updatedAt > cutoff
  );
}
```
