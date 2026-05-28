---
name: chunked-upload
description: >
  Build chunked file upload systems with pause/resume/cancel, concurrency control,
  exponential backoff retry, and progress tracking. Use this skill whenever the
  user is working on: chunked uploads, resumable uploads, upload managers, parallel
  file uploads, drag-and-drop upload UIs, upload progress indicators, or any
  React-based media upload component. Triggers on phrases like "upload manager",
  "chunked upload", "resumable upload", "pause upload", "retry upload", "upload
  progress", or "concurrent uploads". Always use this skill when building or
  debugging the upload pipeline — web or mobile.
---

# Chunked Upload Skill

Implements a production-grade chunked upload system: 1MB fixed chunks, max 3
parallel uploads, pause/resume/cancel, exponential backoff (max 3 retries), and
real-time per-file + overall progress tracking.

## Architecture Overview

```
UploadManager (orchestrator)
├── FileQueue          – pending files, concurrency gate (max 3)
├── ChunkUploader      – per-file chunk state machine
│   ├── ChunkSplitter  – slices File into 1MB Blobs
│   ├── ChunkSender    – POST /api/upload/chunk with retry
│   └── StateStore     – persists upload state to localStorage
└── ProgressAggregator – merges per-file progress → overall %
```

## Key Constants

```ts
export const CHUNK_SIZE      = 1 * 1024 * 1024; // 1 MB
export const MAX_CONCURRENCY = 3;
export const MAX_RETRIES     = 3;
export const BASE_BACKOFF_MS = 1000; // doubles each retry
export const MAX_FILE_SIZE   = 2 * 1024 * 1024 * 1024; // 2 GB
export const ALLOWED_TYPES   = ['image/*', 'video/*'];
export const MAX_FILES       = 10;
```

## File Validation (client-side, instant)

Validate before anything touches the network:

```ts
function validateFile(file: File): ValidationResult {
  const typeOk = ALLOWED_TYPES.some(pattern =>
    pattern.endsWith('/*')
      ? file.type.startsWith(pattern.slice(0, -1))
      : file.type === pattern
  );
  return {
    valid: typeOk && file.size <= MAX_FILE_SIZE,
    errors: [
      !typeOk && `Invalid type: ${file.type}`,
      file.size > MAX_FILE_SIZE && `Exceeds 2 GB limit`,
    ].filter(Boolean),
  };
}
```

## Upload State Machine

Each file transitions through these states only in the listed directions:

```
PENDING → UPLOADING → PAUSED → UPLOADING   (resume)
                    → CANCELLED             (cancel)
                    → FAILED → UPLOADING    (retry)
                    → COMPLETE
```

State shape stored in localStorage:

```ts
interface UploadState {
  uploadId: string;       // server-assigned UUID
  fileName: string;
  fileSize: number;
  totalChunks: number;
  completedChunks: number[];  // indices
  status: UploadStatus;
  retries: number;
  createdAt: number;
}
```

## Chunk Sender with Retry

```ts
async function sendChunk(
  uploadId: string,
  chunkIndex: number,
  blob: Blob,
  signal: AbortSignal,
  retries = 0
): Promise<void> {
  const form = new FormData();
  form.append('uploadId', uploadId);
  form.append('chunkIndex', String(chunkIndex));
  form.append('chunk', blob);

  try {
    const res = await fetch('/api/upload/chunk', {
      method: 'POST', body: form, signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;   // pause/cancel
    if (retries >= MAX_RETRIES) throw err;
    const delay = BASE_BACKOFF_MS * Math.pow(2, retries);
    await sleep(delay);
    return sendChunk(uploadId, chunkIndex, blob, signal, retries + 1);
  }
}
```

## Concurrency Gate

```ts
class ConcurrencyGate {
  private active = 0;
  private queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (this.active < MAX_CONCURRENCY) { this.active++; return; }
    await new Promise<void>(res => this.queue.push(res));
    this.active++;
  }

  release(): void {
    this.active--;
    this.queue.shift()?.();
  }
}
```

## API Endpoints (consumed by client)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/upload/initiate` | Pre-check; returns `uploadId` |
| POST | `/api/upload/chunk` | Transfer one chunk |
| POST | `/api/upload/finalize/{uploadId}` | Trigger reassembly |
| GET | `/api/upload/status/{uploadId}` | Poll chunk status |

See `references/api-contract.md` for full request/response shapes.

## Progress Calculation

```ts
const fileProgress = (completedChunks.length / totalChunks) * 100;
const overallProgress =
  files.reduce((sum, f) => sum + f.progress * f.fileSize, 0) /
  files.reduce((sum, f) => sum + f.fileSize, 0);
```

## Drag-and-Drop (Web)

```tsx
function useDropZone(onFiles: (files: File[]) => void) {
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).slice(0, MAX_FILES);
    onFiles(files);
  };
  return { onDragOver: (e: React.DragEvent) => e.preventDefault(), onDrop };
}
```

## Local Storage (Upload History)

Persist to `media-upload:history` key. Prune entries older than 30 days on load.
Store only metadata (no binary data): `{ uploadId, fileName, fileSize, status, completedAt }`.

## React Component Structure

```
<UploadProvider>           ← context: queue state, dispatch
  <DropZone />             ← drag-and-drop + file picker
  <FileList>
    <FileRow>
      <Thumbnail />
      <ProgressBar />       ← individual progress
      <StatusBadge />
      <PauseResumeButton />
      <CancelButton />
    </FileRow>
  </FileList>
  <OverallProgress />       ← aggregate progress bar
  <UploadHistory />         ← localStorage-backed list
</UploadProvider>
```

## Error Message Categories

| Category | Trigger | User message |
|----------|---------|-------------|
| `FILE_TOO_LARGE` | `file.size > MAX_FILE_SIZE` | "File exceeds 2 GB limit" |
| `INVALID_TYPE` | type mismatch | "Only images and videos are supported" |
| `TOO_MANY_FILES` | count > 10 | "Select up to 10 files at a time" |
| `NETWORK_ERROR` | fetch failure after retries | "Upload failed — check your connection" |
| `SERVER_ERROR` | 4xx/5xx | "Server error — please try again" |

## References

- `references/api-contract.md` — Full API request/response schemas
- `references/upload-state-machine.md` — Full state transition diagram
- `scripts/chunk-splitter.ts` — Reusable chunk splitting utility
