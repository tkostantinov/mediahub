import { test, expect } from '@playwright/test';

test('uploads file with chunk + finalize flow', async ({ page }) => {
  let chunkCalls = 0;

  await page.route('**/api/upload/initiate', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        uploadId: 'test-upload-1',
        chunkSize: 1048576,
        duplicate: false,
      }),
    });
  });

  await page.route('**/api/upload/chunk', async (route) => {
    chunkCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        chunkIndex: chunkCalls - 1,
        received: true,
      }),
    });
  });

  await page.route('**/api/upload/finalize/*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        uploadId: 'test-upload-1',
        status: 'complete',
        filePath: '/var/uploads/files/2026/05/test-upload-1.jpg',
        md5: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'MediaHub Upload Manager' })).toBeVisible();

  const fileSize = 1_200_000;
  const fileBuffer = Buffer.alloc(fileSize, 1);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'sample.jpg',
    mimeType: 'image/jpeg',
    buffer: fileBuffer,
  });

  await expect(page.getByText('Status: complete')).toBeVisible();
  await expect(page.getByText('Progress: 100%', { exact: true })).toBeVisible();
  await expect.poll(() => chunkCalls).toBe(2);
});

test('shows validation error for unsupported file type', async ({ page }) => {
  let initiateCalls = 0;

  await page.route('**/api/upload/initiate', async (route) => {
    initiateCalls += 1;
    await route.abort();
  });

  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'doc.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('pdf'),
  });

  await expect(page.getByText('doc.pdf: invalid type')).toBeVisible();
  await expect.poll(() => initiateCalls).toBe(0);
});
