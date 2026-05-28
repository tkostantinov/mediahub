import type {
  FinalizeUploadResponse,
  InitiateUploadRequest,
  InitiateUploadResponse,
  UploadChunkResponse,
  UploadStatusResponse,
} from '@mediahub/contracts';

const API_BASE = 'http://localhost:8000';

export async function initiateUpload(
  payload: InitiateUploadRequest
): Promise<InitiateUploadResponse> {
  const response = await fetch(`${API_BASE}/api/upload/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`initiate failed: ${response.status}`);
  }

  return response.json();
}

export async function uploadChunk(
  uploadId: string,
  chunkIndex: number,
  chunk: Blob,
  signal?: AbortSignal
): Promise<UploadChunkResponse> {
  const formData = new FormData();
  formData.append('uploadId', uploadId);
  formData.append('chunkIndex', String(chunkIndex));
  formData.append('chunk', chunk, `${chunkIndex}.chunk`);

  const response = await fetch(`${API_BASE}/api/upload/chunk`, {
    method: 'POST',
    body: formData,
    signal,
  });

  if (!response.ok) {
    throw new Error(`chunk failed: ${response.status}`);
  }

  return response.json();
}

export async function finalizeUpload(
  uploadId: string
): Promise<FinalizeUploadResponse> {
  const response = await fetch(`${API_BASE}/api/upload/finalize/${uploadId}`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(`finalize failed: ${response.status}`);
  }

  return response.json();
}

export async function getUploadStatus(
  uploadId: string
): Promise<UploadStatusResponse> {
  const response = await fetch(`${API_BASE}/api/upload/status/${uploadId}`);

  if (!response.ok) {
    throw new Error(`status failed: ${response.status}`);
  }

  return response.json();
}
