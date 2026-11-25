import { test, expect } from '@playwright/test';

test('Photo Studio supports category selection and editable live canvas', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await expect(page.getByRole('heading', { name: 'Photo & Poster Studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Birthday', exact: true }).click();
  const birthdayTemplate = page.getByRole('button', { name: 'Birthday Celebration' });
  await expect(birthdayTemplate).toBeVisible();
  await birthdayTemplate.click();
  await page.getByLabel('MAIN TEXT · TELUGU / ENGLISH').fill('శుభాకాంక్షలు MAP132');
  await expect(page.locator('#art')).toHaveAttribute('width', '1600');
  await expect(page.locator('#templateName')).toContainText('Birthday Celebration');
});

test('Photo Studio switches to passport sheet setup and reports missing photo', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await page.getByRole('button', { name: 'Passport Photo & Print Sheet' }).click();
  await expect(page.getByRole('heading', { name: 'Passport photo setup' })).toBeVisible();
  await page.getByRole('button', { name: 'Prepare print sheet' }).click();
  await expect(page.locator('#passportStatus')).toContainText('Upload a photo first');
});


test('Photo Studio loads multiple local photos for heart collage and memory mosaic templates', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await page.getByRole('button', { name: 'Birthday', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Heart Photo Collage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Memory Mosaic' })).toBeVisible();
  await page.getByRole('button', { name: 'Heart Photo Collage' }).click();
  await page.locator('#photoSet').setInputFiles([
    { name: 'one.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#d36"/></svg>') },
    { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#36d"/></svg>') },
    { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#3a6"/></svg>') }
  ]);
  await expect(page.locator('#photoCount')).toContainText('3 photos ready');
  await expect(page.locator('#designStatus')).toContainText('3 photos added locally');
  await page.getByRole('button', { name: 'Memory Mosaic' }).click();
  await expect(page.locator('#templateName')).toContainText('Memory Mosaic');
});

test('Photo Studio offers layered Photoshop PSD export alongside PNG', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await expect(page.getByRole('button', { name: 'Download layered PSD' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export PNG' })).toBeVisible();
});
