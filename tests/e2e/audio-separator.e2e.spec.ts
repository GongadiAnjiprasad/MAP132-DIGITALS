import { test, expect } from '@playwright/test';

test('Removed Audio Separator is not exposed in the private workspace', async ({ page }) => {
  await page.goto('/workspace.html');
  await expect(page.locator('[data-resource-view="audio-stems"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-panel="audio-stems"]')).toHaveCount(0);
  await expect(page.locator('#audioStemSeparator')).toHaveCount(0);
});
