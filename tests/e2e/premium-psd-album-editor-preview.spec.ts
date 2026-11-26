import { test, expect } from '@playwright/test';

test('premium PSD album editor loads real template references and multiple photo slots', async ({ page }) => {
  await page.goto('/premium-psd-album-editor-preview.html');
  await expect(page.getByText('Professional PSD references')).toBeVisible();
  await expect(page.locator('.template')).toHaveCount(3);
  await expect(page.locator('.photo-slot')).toHaveCount(5);
});

test('local photo can be placed into a selected album frame and cropped', async ({ page }) => {
  await page.goto('/premium-psd-album-editor-preview.html');
  await page.locator('#photos').setInputFiles({
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=', 'base64'),
  });
  await expect(page.locator('.photo-thumb')).toHaveCount(1);
  await page.locator('.photo-slot').first().click();
  await page.locator('.photo-thumb').first().click();
  await expect(page.locator('.photo-slot').first().locator('img')).toBeVisible();
  await expect(page.locator('#zoom')).toBeEnabled();
  await page.locator('#zoom').fill('1.5');
});

test('uploading multiple photos automatically fills available album frames', async ({ page }) => {
  await page.goto('/premium-psd-album-editor-preview.html');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=', 'base64');
  await page.locator('#photos').setInputFiles([1, 2, 3].map(n => ({
    name: `photo-${n}.png`, mimeType: 'image/png', buffer: png,
  })));
  await expect(page.locator('.photo-thumb')).toHaveCount(3);
  await expect(page.locator('.photo-slot img')).toHaveCount(3);
  await expect(page.locator('#status')).toContainText('3 photo(s) placed');
});

test('template switching updates spread and title remains editable', async ({ page }) => {
  await page.goto('/premium-psd-album-editor-preview.html');
  await page.locator('.template[data-template="royal"]').click();
  await expect(page.locator('#title')).toContainText('Royal Bride');
  await page.locator('#titleText').fill('Our Royal Wedding');
  await expect(page.locator('#spreadTitle')).toContainText('Our Royal Wedding');
});

test('mobile preview has no horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/premium-psd-album-editor-preview.html');
  const metrics = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(metrics.width).toBeLessThanOrEqual(metrics.viewport);
});
