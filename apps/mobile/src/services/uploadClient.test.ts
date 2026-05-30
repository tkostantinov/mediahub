import {
  finalizeUpload,
  getUploadStatus,
  initiateUpload,
  uploadChunk,
} from './uploadClient';

class MockFormData {
  public fields: Array<[string, unknown]> = [];

  append(name: string, value: unknown): void {
    this.fields.push([name, value]);
  }
}

describe('uploadClient', () => {
  const originalFetch = global.fetch;
  const originalFormData = global.FormData;

  beforeAll(() => {
    (global as typeof global & { FormData: typeof MockFormData }).FormData =
      MockFormData as unknown as typeof FormData;
  });

  afterAll(() => {
    global.fetch = originalFetch;
    global.FormData = originalFormData;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('calls initiate endpoint with JSON payload', async () => {
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ uploadId: 'm1', chunkSize: 1048576 }),
    } as Response);
    global.fetch = fetchSpy as unknown as typeof fetch;

    const payload = {
      fileName: 'clip.mp4',
      fileSize: 100,
      mimeType: 'video/mp4',
      md5: 'deadbeef',
      totalChunks: 2,
    };

    const result = await initiateUpload(payload);

    expect(result.uploadId).toBe('m1');
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:8000/api/upload/initiate',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
  });

  it('builds multipart request for chunk upload', async () => {
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ chunkIndex: 1, received: true }),
    } as Response);
    global.fetch = fetchSpy as unknown as typeof fetch;

    await uploadChunk('m1', 1, 'file:///tmp/chunk.bin');

    const [url, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/upload/chunk');
    expect(options.method).toBe('POST');

    const body = options.body as unknown as MockFormData;
    expect(body.fields).toEqual(
      expect.arrayContaining([
        ['uploadId', 'm1'],
        ['chunkIndex', '1'],
        [
          'chunk',
          expect.objectContaining({
            uri: 'file:///tmp/chunk.bin',
            type: 'application/octet-stream',
            name: '1.chunk',
          }),
        ],
      ])
    );
  });

  it('throws clear error for non-OK status responses', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    } as Response) as unknown as typeof fetch;

    await expect(getUploadStatus('missing')).rejects.toThrow(
      'status failed: 404'
    );
  });

  it('finalizes upload with expected endpoint', async () => {
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        uploadId: 'm1',
        status: 'complete',
        filePath: '/files/2026/05/deadbeef.mp4',
        md5: 'deadbeef',
      }),
    } as Response);
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await finalizeUpload('m1');

    expect(result.status).toBe('complete');
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:8000/api/upload/finalize/m1',
      { method: 'POST' }
    );
  });
});
