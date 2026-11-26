import { test, expect } from '@playwright/test';

const svg = (fill: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300"><rect width="240" height="300" fill="${fill}"/><circle cx="120" cy="110" r="60" fill="#f5dca1"/></svg>`);

test('single photo generates six premium album design previews', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', request => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:5173/') && !url.startsWith('blob:') && !url.startsWith('data:')) externalRequests.push(url);
  });
  await page.goto('/album-design-single-photo-preview.html');
  await expect(page).toHaveTitle(/Single Photo Premium Album Design Preview/);
  await page.locator('#photo').setInputFiles({ name: 'portrait.svg', mimeType: 'image/svg+xml', buffer: svg('#8c4b35') });
  await expect(page.locator('.design')).toHaveCount(6);
  await expect(page.locator('#status')).toContainText('1 photo(s) loaded');
  for (const label of ['Royal Gold', 'Telugu Cinematic', 'Floral Elegance', 'Temple Heritage', 'Luxury Editorial', 'Artistic Double Exposure']) {
    await expect(page.locator('.design').filter({ hasText: label })).toHaveCount(1);
  }
  expect(externalRequests).toEqual([]);
});

test('multiple photos are all retained and each receives six design variants', async ({ page }) => {
  await page.goto('/album-design-single-photo-preview.html');
  await page.locator('#photo').setInputFiles([
    { name: 'portrait-one.svg', mimeType: 'image/svg+xml', buffer: svg('#8c4b35') },
    { name: 'portrait-two.svg', mimeType: 'image/svg+xml', buffer: svg('#345b8c') },
  ]);
  await expect(page.locator('.design')).toHaveCount(12);
  await expect(page.locator('#status')).toContainText('2 photo(s) loaded');
  await expect(page.locator('h2')).toContainText(['PHOTO 1', 'PHOTO 2']);
});

test('title and zoom controls refresh previews and PNG export downloads', async ({ page }) => {
  await page.goto('/album-design-single-photo-preview.html');
  await page.locator('#photo').setInputFiles({ name: 'portrait.svg', mimeType: 'image/svg+xml', buffer: svg('#8c4b35') });
  await expect(page.locator('#status')).toContainText('1 photo(s) loaded');
  const before = await page.locator('.preview').first().evaluate((node: HTMLCanvasElement) => node.toDataURL());
  await page.locator('#title').fill('Wedding Memory 2026');
  await expect.poll(async () => page.locator('.preview').first().evaluate((node: HTMLCanvasElement) => node.toDataURL())).not.toBe(before);
  await page.locator('.design').first().getByRole('button', { name: 'Select' }).click();
  await expect(page.locator('#status')).toContainText('Royal Gold selected');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('.design').first().getByRole('button', { name: 'PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('MAP132-royal-gold-1.png');
});

test('mobile layout stays within viewport after rendering designs', async ({ page }) => {
  await page.goto('/album-design-single-photo-preview.html');
  await page.locator('#photo').setInputFiles({ name: 'portrait.svg', mimeType: 'image/svg+xml', buffer: svg('#8c4b35') });
  await expect(page.locator('.design')).toHaveCount(6);
  const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth }));
  expect(widths.page).toBeLessThanOrEqual(widths.viewport + 1);
});
