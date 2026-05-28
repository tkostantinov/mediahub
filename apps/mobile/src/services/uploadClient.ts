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

export async function getUploadStatus(
  uploadId: string
): Promise<UploadStatusResponse> {
  const response = await fetch(`${API_BASE}/api/upload/status/${uploadId}`);

  if (!response.ok) {
    throw new Error(`status failed: ${response.status}`);
  }

  return response.json();
}

export async function uploadChunk(
  uploadId: string,
  chunkIndex: number,
  fileUri: string
): Promise<UploadChunkResponse> {
  const body = new FormData();
  body.append('uploadId', uploadId);
  body.append('chunkIndex', String(chunkIndex));
  body.append('chunk', {
    uri: fileUri,
    type: 'application/octet-stream',
    name: `${chunkIndex}.chunk`,
  } as never);

  const response = await fetch(`${API_BASE}/api/upload/chunk`, {
    method: 'POST',
    body,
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
