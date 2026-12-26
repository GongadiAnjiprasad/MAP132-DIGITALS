import { test, expect } from '@playwright/test';

/* The featured reel streams inline only for visitors who allow motion, and it must never
   break the single-player rule: the poster stays mounted underneath, and a tap still opens
   the one modal player. /api/portfolio is mocked so the reel resolves without real Drive
   access, and /api/portfolio/video is held pending so no frames ever arrive in CI. */

const publishedDriveVideo = {
  content: {
    items: [
      {
        id: 'inline-reel-test',
        title: 'Inline reel fixture',
        category: 'Cinematic Films',
        kind: 'video',
        source: 'drive',
        driveFileId: 'drive-inline-reel-test',
      },
    ],
  },
};

async function mockPortfolio(page, onVideoRequest) {
  await page.route('**/api/portfolio', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(publishedDriveVideo) })
  );
  await page.route('**/api/portfolio/video/**', route => (onVideoRequest ? onVideoRequest(route) : undefined));
  await page.goto('/');
}

test('motion-safe visitors get a muted inline loop under the poster', async ({ page }) => {
  test.setTimeout(30000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockPortfolio(page, () => { /* hold the stream open: the element must not error out */ });

  const stage = page.locator('.ms-showreel-stage');
  await expect(stage).toBeVisible();
  // The poster is the first thing painted; the video element only appears after idle arming.
  await expect(stage.locator('img.ms-showreel-media')).toBeVisible();
  await expect(stage.locator('video.ms-showreel-video')).toHaveCount(1);

  const video = stage.locator('video.ms-showreel-video');
  const attrs = await video.evaluate(element => {
    const media = element as HTMLVideoElement;
    return {
      muted: media.muted,
      loop: media.loop,
      playsInline: media.playsInline,
      hasControls: media.hasAttribute('controls'),
      preload: media.getAttribute('preload'),
      src: media.currentSrc || media.getAttribute('src') || '',
    };
  });
  expect(attrs.muted).toBe(true);
  expect(attrs.loop).toBe(true);
  expect(attrs.playsInline).toBe(true);
  expect(attrs.hasControls).toBe(false);
  expect(attrs.preload).toBe('metadata');
  expect(attrs.src).toContain('/api/portfolio/video/drive-inline-reel-test');

  // No frames arrived, so the stage must still be showing the poster (opacity 0 video).
  await expect(stage).toHaveAttribute('data-reel-inline', 'loading');
  expect(await video.evaluate(element => Number(getComputedStyle(element).opacity))).toBe(0);

  // The inline loop is decoration: clicking still opens the single modal player.
  await stage.click();
  await expect(page.locator('.ms-preview-modal video.ms-preview-player')).toHaveCount(1);
});

test('reduced-motion visitors never load a byte of reel video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  const videoRequests: string[] = [];
  await page.route('**/api/portfolio/video/**', route => {
    videoRequests.push(route.request().url());
    return route.abort();
  });
  await page.route('**/api/portfolio', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(publishedDriveVideo) })
  );
  await page.goto('/');

  const stage = page.locator('.ms-showreel-stage');
  await expect(stage).toBeVisible();
  await expect(stage).toHaveAttribute('data-reel-inline', 'poster');
  await expect(stage.locator('video.ms-showreel-video')).toHaveCount(0);
  await expect(stage.locator('img.ms-showreel-media')).toHaveCount(1);
  expect(videoRequests).toEqual([]);
});

test('mobile viewports stay poster-only and never request reel video', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 823 });
  const videoRequests: string[] = [];
  await page.route('**/api/portfolio/video/**', route => {
    videoRequests.push(route.request().url());
    return route.abort();
  });
  await page.route('**/api/portfolio', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(publishedDriveVideo) })
  );
  await page.goto('/');

  const stage = page.locator('.ms-showreel-stage');
  await expect(stage).toBeVisible();
  await expect(stage).toHaveAttribute('data-reel-inline', 'poster');
  await expect(stage.locator('video.ms-showreel-video')).toHaveCount(0);
  await expect(stage.locator('img.ms-showreel-media')).toHaveCount(1);
  expect(videoRequests).toEqual([]);
});

test('a failed stream falls back to the poster without leaving an empty stage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockPortfolio(page, route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' }));

  const stage = page.locator('.ms-showreel-stage');
  await expect(stage).toBeVisible();
  await expect
    .poll(() => stage.getAttribute('data-reel-inline'), { timeout: 10000 })
    .toBe('poster');
  await expect(stage.locator('video.ms-showreel-video')).toHaveCount(0);
  await expect(stage.locator('img.ms-showreel-media')).toHaveCount(1);
});
