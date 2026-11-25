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
