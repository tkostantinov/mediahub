import {
  CHUNK_SIZE_BYTES,
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_BATCH,
  MAX_PARALLEL_UPLOADS,
  MAX_UPLOAD_RETRIES,
  type UploadStatus,
} from '@mediahub/contracts';
import SparkMD5 from 'spark-md5';
import { useEffect, useMemo, useRef, useState } from 'react';
import { finalizeUpload, initiateUpload, uploadChunk } from '../lib/uploadApi';

type LocalUpload = {
  localId: string;
  file: File;
  uploadId?: string;
  status: UploadStatus;
  totalChunks: number;
  completedChunks: number;
  progress: number;
  error?: string;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function computeMd5(file: File): Promise<string> {
  const chunkSize = 2 * 1024 * 1024;
  const spark = new SparkMD5.ArrayBuffer();
  let offset = 0;

  while (offset < file.size) {
    const chunk = await file.slice(offset, offset + chunkSize).arrayBuffer();
    spark.append(chunk);
    offset += chunkSize;
  }

  return spark.end();
}

export function UploadManager() {
  const [uploads, setUploads] = useState<LocalUpload[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const controllerMapRef = useRef<Map<string, AbortController>>(new Map());
  const startedRef = useRef<Set<string>>(new Set());

  const overallProgress = useMemo(() => {
    if (uploads.length === 0) {
      return 0;
    }

    const totalBytes = uploads.reduce((sum, upload) => sum + upload.file.size, 0);
    if (totalBytes === 0) {
      return 0;
    }

    const doneBytes = uploads.reduce(
      (sum, upload) => sum + (upload.progress / 100) * upload.file.size,
      0
    );
    return Math.round((doneBytes / totalBytes) * 100);
  }, [uploads]);

  function updateUpload(localId: string, updater: (upload: LocalUpload) => LocalUpload): void {
    setUploads((prev) => prev.map((upload) => (upload.localId === localId ? updater(upload) : upload)));
  }

  function validateIncomingFiles(incoming: File[]): { accepted: File[]; messages: string[] } {
    const accepted: File[] = [];
    const messages: string[] = [];
    const remainingSlots = Math.max(0, MAX_FILES_PER_BATCH - uploads.length);

    if (incoming.length > remainingSlots) {
      messages.push(`Only ${remainingSlots} more file(s) can be added.`);
    }

    for (const file of incoming.slice(0, remainingSlots)) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        messages.push(`${file.name}: file too large`);
        continue;
      }

      if (!(file.type.startsWith('image/') || file.type.startsWith('video/'))) {
        messages.push(`${file.name}: invalid type`);
        continue;
      }

      accepted.push(file);
    }

    return { accepted, messages };
  }

  async function sendChunkWithRetry(
    uploadId: string,
    chunkIndex: number,
    chunk: Blob,
    signal: AbortSignal
  ): Promise<void> {
    for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
      try {
        await uploadChunk(uploadId, chunkIndex, chunk, signal);
        return;
      } catch (error) {
        if (signal.aborted) {
          throw error;
        }

        if (attempt === MAX_UPLOAD_RETRIES) {
          throw error;
        }

        await sleep(1000 * Math.pow(2, attempt));
      }
    }
  }

  async function runSingleUpload(localId: string): Promise<void> {
    const target = uploads.find((item) => item.localId === localId);
    if (!target) {
      startedRef.current.delete(localId);
      return;
    }

    const controller = new AbortController();
    controllerMapRef.current.set(localId, controller);

    updateUpload(localId, (upload) => ({ ...upload, status: 'uploading', error: undefined }));

    try {
      let uploadId = target.uploadId;
      if (!uploadId) {
        const md5 = await computeMd5(target.file);
        const init = await initiateUpload({
          fileName: target.file.name,
          fileSize: target.file.size,
          mimeType: target.file.type,
          md5,
          totalChunks: target.totalChunks,
        });
        uploadId = init.uploadId;
        updateUpload(localId, (upload) => ({ ...upload, uploadId }));
      }

      for (let i = target.completedChunks; i < target.totalChunks; i++) {
        if (controller.signal.aborted) {
          return;
        }

        const start = i * CHUNK_SIZE_BYTES;
        const end = Math.min(target.file.size, start + CHUNK_SIZE_BYTES);
        const chunk = target.file.slice(start, end);
        await sendChunkWithRetry(uploadId, i, chunk, controller.signal);

        updateUpload(localId, (upload) => {
          const completedChunks = upload.completedChunks + 1;
          return {
            ...upload,
            completedChunks,
            progress: Math.round((completedChunks / upload.totalChunks) * 100),
          };
        });
      }

      await finalizeUpload(uploadId);
      updateUpload(localId, (upload) => ({ ...upload, status: 'complete', progress: 100 }));
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      updateUpload(localId, (upload) => ({
        ...upload,
        status: 'failed',
        error: error instanceof Error ? error.message : 'upload failed',
      }));
    } finally {
      controllerMapRef.current.delete(localId);
      startedRef.current.delete(localId);
    }
  }

  function triggerQueue(): void {
    const active = uploads.filter((upload) => upload.status === 'uploading').length;
    const slots = Math.max(0, MAX_PARALLEL_UPLOADS - active);
    if (slots === 0) {
      return;
    }

    const pending = uploads
      .filter((upload) => upload.status === 'pending' && !startedRef.current.has(upload.localId))
      .slice(0, slots);

    pending.forEach((upload) => {
      startedRef.current.add(upload.localId);
      void runSingleUpload(upload.localId);
    });
  }

  function onPickFiles(event: React.ChangeEvent<HTMLInputElement>): void {
    const incoming = Array.from(event.target.files ?? []);
    const { accepted, messages } = validateIncomingFiles(incoming);

    if (messages.length > 0) {
      setErrors((prev) => [...messages, ...prev].slice(0, 10));
    }

    const nextUploads = accepted.map<LocalUpload>((file) => ({
      localId: crypto.randomUUID(),
      file,
      status: 'pending',
      totalChunks: Math.ceil(file.size / CHUNK_SIZE_BYTES),
      completedChunks: 0,
      progress: 0,
    }));

    setUploads((prev) => [...prev, ...nextUploads]);
    event.target.value = '';
  }

  function pauseUpload(localId: string): void {
    controllerMapRef.current.get(localId)?.abort();
    updateUpload(localId, (upload) => ({ ...upload, status: 'paused' }));
  }

  function resumeUpload(localId: string): void {
    updateUpload(localId, (upload) => ({ ...upload, status: 'pending', error: undefined }));
  }

  function cancelUpload(localId: string): void {
    controllerMapRef.current.get(localId)?.abort();
    updateUpload(localId, (upload) => ({ ...upload, status: 'cancelled' }));
  }

  useEffect(() => {
    triggerQueue();
  }, [uploads]);

  return (
    <section>
      <p>
        Chunk size: {CHUNK_SIZE_BYTES} bytes, parallel uploads: {MAX_PARALLEL_UPLOADS},
        max files per batch: {MAX_FILES_PER_BATCH}
      </p>

      <input type="file" accept="image/*,video/*" multiple onChange={onPickFiles} />

      <p>Overall progress: {overallProgress}%</p>

      {errors.length > 0 && (
        <ul>
          {errors.map((error, index) => (
            <li key={`${error}-${index}`}>{error}</li>
          ))}
        </ul>
      )}

      <ul style={{ listStyle: 'none', paddingLeft: 0 }}>
        {uploads.map((upload) => (
          <li key={upload.localId} style={{ border: '1px solid #ddd', padding: 12, marginBottom: 10 }}>
            <div><strong>{upload.file.name}</strong></div>
            <div>Status: {upload.status}</div>
            <div>Progress: {upload.progress}%</div>
            {upload.error && <div>Error: {upload.error}</div>}
            <div style={{ marginTop: 8 }}>
              {(upload.status === 'uploading' || upload.status === 'pending') && (
                <button type="button" onClick={() => pauseUpload(upload.localId)}>Pause</button>
              )}
              {(upload.status === 'paused' || upload.status === 'failed') && (
                <button type="button" onClick={() => resumeUpload(upload.localId)}>Resume</button>
              )}
              {upload.status !== 'complete' && upload.status !== 'cancelled' && (
                <button type="button" onClick={() => cancelUpload(upload.localId)} style={{ marginLeft: 8 }}>
                  Cancel
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
