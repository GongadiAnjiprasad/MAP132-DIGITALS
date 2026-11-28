import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`Portfolio video preserves the full frame without horizontal overflow at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => {
      const site = document.querySelector('.site') || document.body;
      const card = document.createElement('article');
      card.className = 'work-card';
      card.innerHTML = '<div class="media-frame"><div class="work-video-runtime"><video class="work-media" controls playsinline></video></div></div>';
      site.appendChild(card);
    });

    const card = page.locator('.work-card').last();
    const frame = card.locator('.media-frame');
    const video = card.locator('video.work-media');
    await expect(video).toBeVisible();
    await expect(video).toHaveCSS('object-fit', 'contain');
    await expect(video).toHaveCSS('width', '100%');
    await expect(video).toHaveCSS('max-width', '100%');
    await expect(frame).toHaveCSS('overflow', 'hidden');

    await card.hover();
    await expect(video).toHaveCSS('transform', 'none');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    const frameBox = await frame.boundingBox();
    const videoBox = await video.boundingBox();
    expect(frameBox).not.toBeNull();
    expect(videoBox).not.toBeNull();
    expect(videoBox!.width).toBeLessThanOrEqual(frameBox!.width + 1);
  });
}
