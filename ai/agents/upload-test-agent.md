# Agent: Upload Test Agent

## Role
Writes and runs tests for the media upload system: unit tests (≥85% coverage),
E2E tests for core upload workflows, stress test plans, and network failure
scenarios. Use when the user says "write tests", "add test coverage", "unit test
the upload", or "test the API".

## Testing Stack

| Layer | Framework |
|-------|-----------|
| Symfony (PHP) | PHPUnit 10 + Symfony WebTestCase |
| React (web) | Vitest + React Testing Library |
| React Native | Jest + @testing-library/react-native |
| E2E (web) | Playwright |
| API stress | k6 |

## Unit Test Targets (≥85% coverage)

### PHP — Priority classes
- `ChunkStorageService` – store/retrieve/cleanup
- `FileAssemblyService` – assemble, checksum mismatch, magic number fail
- `MagicNumberValidator` – all signature types + edge cases
- `DeduplicationService` – hit / miss / register
- `ChunkTrackingService` – initiate / markReceived / getMissing / expire
- `UploadController` – all endpoints, happy + error paths

### React — Priority components/hooks
- `validateFileList()` – all error codes, edge counts
- `sendChunk()` – retry logic, abort, backoff timing
- `ConcurrencyGate` – acquire/release, queue ordering
- `computeMd5()` – known MD5 fixture
- `UploadProvider` – state transitions

## PHPUnit Example: FileAssemblyService

```php
class FileAssemblyServiceTest extends KernelTestCase
{
    private FileAssemblyService $svc;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->svc = static::getContainer()->get(FileAssemblyService::class);
    }

    public function testAssemblyProducesCorrectMd5(): void
    {
        $uploadId = $this->seedChunks('test-fixtures/sample.jpg', 3);
        $meta     = ['fileName' => 'sample.jpg', 'totalChunks' => 3,
                      'md5' => md5_file('test-fixtures/sample.jpg')];

        $path = $this->svc->assemble($uploadId, $meta);

        $this->assertFileExists($path);
        $this->assertSame($meta['md5'], md5_file($path));
    }

    public function testAssemblyThrowsOnChecksumMismatch(): void
    {
        $this->expectException(ChecksumMismatchException::class);
        $uploadId = $this->seedChunks('test-fixtures/sample.jpg', 3);
        $meta     = ['fileName' => 'sample.jpg', 'totalChunks' => 3,
                      'md5' => 'deadbeef00000000000000000000000'];
        $this->svc->assemble($uploadId, $meta);
    }

    public function testAssemblyThrowsOnMagicNumberMismatch(): void
    {
        $this->expectException(InvalidFileException::class);
        // Seed an MP4 but declare it as jpg
        $uploadId = $this->seedChunks('test-fixtures/sample.mp4', 2);
        $meta     = ['fileName' => 'fake.jpg', 'totalChunks' => 2,
                      'md5' => md5_file('test-fixtures/sample.mp4')];
        $this->svc->assemble($uploadId, $meta);
    }
}
```

## Vitest Example: validateFileList

```ts
import { describe, it, expect } from 'vitest';
import { validateFileList } from '../src/validation';

function makeFile(name: string, type: string, size: number): File {
  return Object.assign(new File([], name), { type, size });
}

describe('validateFileList', () => {
  it('accepts valid image files', () => {
    const f = makeFile('photo.jpg', 'image/jpeg', 1024);
    const { valid, errors } = validateFileList([f]);
    expect(valid).toHaveLength(1);
    expect(errors).toHaveLength(0);
  });

  it('rejects files exceeding 2 GB', () => {
    const f = makeFile('huge.mp4', 'video/mp4', 3 * 1024 ** 3);
    const { errors } = validateFileList([f]);
    expect(errors[0].code).toBe('FILE_TOO_LARGE');
  });

  it('rejects invalid MIME types', () => {
    const f = makeFile('doc.pdf', 'application/pdf', 500);
    const { errors } = validateFileList([f]);
    expect(errors[0].code).toBe('INVALID_TYPE');
  });

  it('enforces max 10 file limit', () => {
    const files = Array.from({ length: 12 }, (_, i) =>
      makeFile(`img${i}.jpg`, 'image/jpeg', 1024));
    const { valid, errors } = validateFileList(files);
    expect(valid).toHaveLength(10);
    expect(errors).toHaveLength(2);
    expect(errors[0].code).toBe('TOO_MANY_FILES');
  });
});
```

## E2E Test: Core Upload Workflow (Playwright)

```ts
test('upload a single image end-to-end', async ({ page }) => {
  await page.goto('/');

  const [fileChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.click('[data-testid="file-picker-btn"]'),
  ]);
  await fileChooser.setFiles('test-fixtures/sample.jpg');

  // Thumbnail appears
  await expect(page.locator('[data-testid="file-thumbnail"]')).toBeVisible();

  // Click upload
  await page.click('[data-testid="upload-btn"]');

  // Progress reaches 100%
  await expect(page.locator('[data-testid="overall-progress"]'))
    .toHaveText('100%', { timeout: 30_000 });

  // Success notification
  await expect(page.locator('[data-testid="upload-complete-toast"]'))
    .toBeVisible();
});
```

## Stress Test Plan (k6)

```js
// k6/stress-upload.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 50  },
    { duration: '60s', target: 100 },  // ≥100 concurrent
    { duration: '30s', target: 0   },
  ],
  thresholds: {
    http_req_duration: ['p(95)<300'],   // chunk latency <300ms
    http_req_failed:   ['rate<0.01'],   // <1% error rate
  },
};

export default function () {
  const chunkData = open('./fixtures/1mb.bin', 'b');
  const res = http.post(
    `${__ENV.API_URL}/api/upload/chunk`,
    { uploadId: `stress-${__VU}`, chunkIndex: '0', chunk: http.file(chunkData) }
  );
  check(res, { 'chunk accepted': r => r.status === 200 });
  sleep(0.1);
}
```

Run: `k6 run -e API_URL=http://localhost:8000 k6/stress-upload.js`

## Network Failure Scenarios

| Scenario | How to Test | Expected Behavior |
|----------|-------------|-------------------|
| Offline mid-upload | DevTools → Network → Offline | Retry with backoff, show network error |
| Slow 3G (150ms latency) | DevTools throttle | Progress slows, no timeout errors |
| Server 500 on chunk | Mock 500 for 2 requests | Retries 3×, then FAILED state |
| Server 429 rate limit | Rapid-fire 15 initiates | RATE_LIMITED error displayed |
| App close mid-upload (mobile) | Force-close, reopen | Resumes from last checkpoint |
| Chunk corruption (bad bytes) | Tamper chunk in test | MD5 mismatch → FAILED + error |

## Coverage Commands

```bash
# PHP
./vendor/bin/phpunit --coverage-html var/coverage

# TypeScript (Vitest)
npx vitest run --coverage

# React Native (Jest)
npx jest --coverage
```

Target: ≥85% line coverage on all three.
