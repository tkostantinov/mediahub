export const CHUNK_SIZE_BYTES = 1 * 1024 * 1024;
export const MAX_PARALLEL_UPLOADS = 3;
export const MAX_UPLOAD_RETRIES = 3;
export const MAX_FILES_PER_BATCH = 10;
export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024 * 1024;

export type UploadStatus =
  | 'pending'
  | 'uploading'
  | 'paused'
  | 'failed'
  | 'cancelled'
  | 'complete';

export interface InitiateUploadRequest {
  fileName: string;
  fileSize: number;
  mimeType: string;
  md5: string;
  totalChunks: number;
}

export interface InitiateUploadResponse {
  uploadId: string;
  chunkSize: number;
  duplicate?: boolean;
  filePath?: string;
}

export interface UploadStatusResponse {
  uploadId: string;
  status: UploadStatus;
  totalChunks: number;
  receivedChunks: number[];
  missingChunks: number[];
  expiresAt?: string;
}

export interface UploadChunkResponse {
  chunkIndex: number;
  received: boolean;
  receivedChunks?: number[];
}

export interface FinalizeUploadResponse {
  uploadId: string;
  status: UploadStatus;
  filePath: string;
  md5: string;
}
