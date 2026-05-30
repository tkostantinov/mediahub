import http from 'k6/http';
import { check, sleep } from 'k6';
import crypto from 'k6/crypto';

const shortRun = __ENV.K6_SHORT === '1';

export const options = {
  ...(shortRun
    ? {
        vus: 1,
        iterations: 1,
      }
    : {
        stages: [
          { duration: '30s', target: 50 },
          { duration: '60s', target: 100 },
          { duration: '30s', target: 0 },
        ],
      }),
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1200'],
  },
};

const API_URL = __ENV.API_URL || 'http://127.0.0.1:8000';
const CHUNK_SIZE = 256 * 1024;

function makeJpegBytes(size, seed) {
  const bytes = new Uint8Array(size);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;

  for (let i = 3; i < size; i += 1) {
    bytes[i] = (i + seed) % 251;
  }

  return bytes;
}

export default function () {
  const seed = (__VU * 100000) + __ITER;
  const fileBytes = makeJpegBytes(CHUNK_SIZE * 2 + 4096, seed);
  const md5 = crypto.md5(fileBytes.buffer, 'hex');
  const fileName = `stress-${__VU}-${__ITER}.jpg`;
  const totalChunks = Math.ceil(fileBytes.length / CHUNK_SIZE);

  const initPayload = JSON.stringify({
    fileName,
    fileSize: fileBytes.length,
    mimeType: 'image/jpeg',
    md5,
    totalChunks,
  });

  const initRes = http.post(`${API_URL}/api/upload/initiate`, initPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(initRes, {
    'initiate status 200': (r) => r.status === 200,
    'initiate has uploadId': (r) => !!r.json('uploadId'),
  });

  const uploadId = initRes.json('uploadId');
  if (!uploadId) {
    sleep(0.2);
    return;
  }

  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(fileBytes.length, start + CHUNK_SIZE);
    const chunkBytes = fileBytes.slice(start, end);

    const chunkRes = http.post(
      `${API_URL}/api/upload/chunk`,
      {
        uploadId,
        chunkIndex: String(i),
        chunk: http.file(chunkBytes.buffer, `${i}.chunk`, 'application/octet-stream'),
      }
    );

    check(chunkRes, {
      'chunk status 200': (r) => r.status === 200,
      'chunk marked received': (r) => r.json('received') === true,
    });
  }

  const statusRes = http.get(`${API_URL}/api/upload/status/${uploadId}`);
  check(statusRes, {
    'status endpoint 200': (r) => r.status === 200,
    'status missing chunks empty': (r) => Array.isArray(r.json('missingChunks')) && r.json('missingChunks').length === 0,
  });

  const finalizeRes = http.post(`${API_URL}/api/upload/finalize/${uploadId}`, null);
  check(finalizeRes, {
    'finalize status 200': (r) => r.status === 200,
    'finalize complete': (r) => r.json('status') === 'complete',
  });

  sleep(0.2);
}
