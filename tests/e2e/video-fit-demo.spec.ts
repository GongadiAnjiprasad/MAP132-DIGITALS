import { test, expect } from '@playwright/test';

test('Portfolio video-fit demo plays local landscape and portrait clips without cropping', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?video-fit-demo=1');

  const videos = page.locator('.ms-project-frame > video.ms-project-media');
  // The portfolio carousel can render additional cloned/visible cards; validate the two sample aspect ratios without assuming the full DOM contains exactly two videos.
  await expect.poll(() => videos.count()).toBeGreaterThanOrEqual(2);

  const landscape = videos.nth(0);
  const portrait = videos.nth(1);
  for (const video of [landscape, portrait]) {
    // Card media src is deferred until the first tap/click (mobile data saving:
    // no video bytes on page load). Simulate that tap, wait for the src to
    // attach, then force a metadata load to measure the intrinsic size.
    await video.evaluate((element: HTMLVideoElement) => { element.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await expect.poll(() => video.evaluate(element => element.getAttribute('src') || '')).toBeTruthy();
    await video.evaluate((element: HTMLVideoElement) => { element.preload = 'auto'; element.load(); });
    await expect.poll(() => video.evaluate(element => element.videoWidth > 0)).toBeTruthy();
  }

  await expect(landscape).toHaveJSProperty('videoWidth', 320);
  await expect(landscape).toHaveJSProperty('videoHeight', 180);
  await expect(portrait).toHaveJSProperty('videoWidth', 180);
  await expect(portrait).toHaveJSProperty('videoHeight', 320);

  for (const video of [landscape, portrait]) {
    await expect(video).toHaveCSS('object-fit', 'contain');
    const frame = video.locator('..');
    const frameBox = await frame.boundingBox();
    const videoBox = await video.boundingBox();
    expect(frameBox).not.toBeNull();
    expect(videoBox).not.toBeNull();
    expect(videoBox!.width).toBeLessThanOrEqual(frameBox!.width + 1);
    await video.evaluate(async (element: HTMLVideoElement) => {
      element.muted = true;
      await element.play();
    });
    await expect.poll(() => video.evaluate(element => !element.paused && element.currentTime > 0)).toBeTruthy();
    await video.evaluate((element: HTMLVideoElement) => element.pause());
  }

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
