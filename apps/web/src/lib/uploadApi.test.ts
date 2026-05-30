import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  finalizeUpload,
  getUploadStatus,
  initiateUpload,
  uploadChunk,
} from './uploadApi';

describe('uploadApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls initiate endpoint with expected payload', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ uploadId: 'u1', chunkSize: 1048576 }),
    } as Response);

    const payload = {
      fileName: 'photo.jpg',
      fileSize: 12,
      mimeType: 'image/jpeg',
      md5: 'abc123',
      totalChunks: 1,
    };

    const result = await initiateUpload(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/api/upload/initiate',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    expect(result.uploadId).toBe('u1');
  });

  it('sends upload chunk as multipart form data', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ chunkIndex: 0, received: true }),
    } as Response);

    const controller = new AbortController();
    await uploadChunk(
      'u1',
      0,
      new Blob(['hello'], { type: 'application/octet-stream' }),
      controller.signal
    );

    const call = fetchMock.mock.calls[0];
    expect(call?.[0]).toBe('http://localhost:8000/api/upload/chunk');

    const options = call?.[1] as RequestInit;
    expect(options.method).toBe('POST');
    expect(options.signal).toBe(controller.signal);

    const formData = options.body as FormData;
    expect(formData.get('uploadId')).toBe('u1');
    expect(formData.get('chunkIndex')).toBe('0');
    expect(formData.get('chunk')).toBeTruthy();
  });

  it('throws when finalize returns non-OK response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
    } as Response);

    await expect(finalizeUpload('u2')).rejects.toThrow('finalize failed: 500');
  });

  it('requests status and returns JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        uploadId: 'u2',
        status: 'uploading',
        totalChunks: 4,
        receivedChunks: [0, 1],
        missingChunks: [2, 3],
      }),
    } as Response);

    const result = await getUploadStatus('u2');

    expect(result.missingChunks).toEqual([2, 3]);
  });
});
