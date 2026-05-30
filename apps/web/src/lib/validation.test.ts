import { describe, expect, it } from 'vitest';
import { validateIncomingFiles } from './validation';

function makeFile(name: string, type: string, size: number): File {
  const blob = new Blob(['x'.repeat(Math.min(size, 1024))], { type });
  return new File([blob], name, { type });
}

describe('validateIncomingFiles', () => {
  it('accepts image/video files in range', () => {
    const image = makeFile('a.jpg', 'image/jpeg', 1024);
    const video = makeFile('b.mp4', 'video/mp4', 1024);

    const result = validateIncomingFiles([image, video], 0);
    expect(result.accepted).toHaveLength(2);
    expect(result.messages).toHaveLength(0);
  });

  it('rejects invalid mime types', () => {
    const pdf = makeFile('c.pdf', 'application/pdf', 512);

    const result = validateIncomingFiles([pdf], 0);
    expect(result.accepted).toHaveLength(0);
    expect(result.messages[0]).toContain('invalid type');
  });

  it('enforces batch slots based on existing files', () => {
    const files = Array.from({ length: 4 }, (_, idx) =>
      makeFile(`f${idx}.jpg`, 'image/jpeg', 512)
    );

    const result = validateIncomingFiles(files, 8);
    expect(result.accepted).toHaveLength(2);
    expect(result.messages[0]).toContain('Only 2 more file(s)');
  });
});
