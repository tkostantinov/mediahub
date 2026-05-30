import { describe, expect, it } from 'vitest';
import {
  CHUNK_SIZE_BYTES,
  MAX_FILES_PER_BATCH,
  MAX_PARALLEL_UPLOADS,
  MAX_UPLOAD_RETRIES,
} from '@mediahub/contracts';

describe('assignment requirement constants', () => {
  it('uses 1 MB chunk size', () => {
    expect(CHUNK_SIZE_BYTES).toBe(1024 * 1024);
  });

  it('limits to 3 parallel uploads', () => {
    expect(MAX_PARALLEL_UPLOADS).toBe(3);
  });

  it('limits retries to 3 attempts', () => {
    expect(MAX_UPLOAD_RETRIES).toBe(3);
  });

  it('limits selection to 10 files', () => {
    expect(MAX_FILES_PER_BATCH).toBe(10);
  });
});
