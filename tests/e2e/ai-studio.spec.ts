import { expect, test } from '@playwright/test';

test('AI Creative Studio creates an editable production storyboard', async ({ page }) => {
  await page.goto('/ai-studio/');
  await expect(page.getByRole('heading', { name: /Every project/i })).toBeVisible();

  await page.getByRole('button', { name: /Create project brief/i }).click();
  await page.locator('#projectName').fill('MAP132 QA sample');
  await page.locator('#objective').fill('Create a short cinematic client highlight.');
  await page.locator('#briefNext').click();

  await expect(page.locator('#scriptText')).toBeVisible();
  await page.locator('#scriptTitle').fill('QA sample film');
  await page.locator('#scriptText').fill('A moment becomes a memory. A story deserves its own frame.');
  await page.locator('#saveScript').click();

  await expect(page.locator('#scenes .scene')).toHaveCount(8);
  await page.locator('#addScene').click();
  await expect(page.locator('#scenes .scene')).toHaveCount(9);
  await page.locator('#scenes .scene').first().locator('[data-field="title"]').fill('Opening frame revised');
  await page.locator('#saveScenes').click();

  await expect(page.locator('#timeline .clip')).toHaveCount(9);
  await expect(page.getByText('Voice-over file', { exact: false })).toBeVisible();
});
