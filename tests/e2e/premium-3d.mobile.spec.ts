import { test, expect } from '@playwright/test';

/* Phones run the same visual language at a fraction of the GPU cost: no blended key light,
   no hover tilt, no pointer listeners, and the compact nav keeps its shipped geometry.
   This spec runs in the mobile-chromium project (iPhone 13, coarse pointer). */

test('coarse pointers get no tilt and no animated key light', async ({ page }) => {
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  await expect(site).toHaveClass(/p3d-ready/, 'reveals still run on phones');

  const state = await site.evaluate(element => {
    const clip = element.querySelector<HTMLElement>('.p3d-light-clip');
    return {
      tiltCount: element.querySelectorAll('.p3d-tilt').length,
      clipCount: clip ? 1 : 0,
      clipDisplay: clip ? getComputedStyle(clip).display : 'none',
      willChange: [...element.querySelectorAll<HTMLElement>('.p3d-tilt')].map(node => getComputedStyle(node).willChange),
    };
  });
  expect(state.tiltCount).toBe(0);
  expect(state.clipCount).toBe(0);
});

test('blended overlays and frosted glass are dropped on phones', async ({ page }) => {
  await page.goto('/');
  const painted = await page.evaluate(() => {
    const site = document.querySelector('.map132-slider-site')!;
    const above = getComputedStyle(site, '::after');
    const filter = (selector: string) => {
      const element = document.querySelector(selector)!;
      const style = getComputedStyle(element);
      return style.backdropFilter || (style as CSSStyleDeclaration).webkitBackdropFilter || 'none';
    };
    return {
      blend: above.mixBlendMode,
      grain: above.backgroundImage.includes('svg+xml'),
      arrow: filter('.ms-arrow'),
      toggle: filter('.ms-theme-toggle'),
      header: filter('.ms-header'),
    };
  });
  // Phones keep the vignette wash but lose the noise texture and the blend compositing.
  expect(painted.blend).toBe('normal');
  expect(painted.grain).toBe(false);
  // Small frosted controls are the expensive ones; only the header keeps a light blur.
  expect(painted.arrow).toBe('none');
  expect(painted.toggle).toBe('none');
  expect(painted.header === 'none' || painted.header.includes('blur(14px)')).toBe(true);
});

test('the desktop capsule override never reaches phones', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('.ms-nav').getByRole('button', { name: 'Home', exact: true });
  await expect(nav).toBeVisible();
  const style = await nav.evaluate(element => {
    const computed = getComputedStyle(element);
    return {
      paddingTop: computed.paddingTop,
      fontSize: computed.fontSize,
      underline: getComputedStyle(element, '::after').content,
      text: computed.textDecorationLine,
    };
  });
  // The (min-width:761px) capsule block sets padding:9px 12px !important; compact nav must
  // keep its own shipped metrics.
  expect(style.paddingTop).not.toBe('9px');
  expect(parseFloat(style.fontSize)).toBeLessThanOrEqual(11);
  expect(style.underline === 'none' || style.underline === 'normal').toBe(true);
  expect(style.text).toBe('none');
});

test('the premium layer never widens the page on phones', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ms-home-showcase')).toBeVisible();
  const metrics = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    inner: window.innerWidth,
    offenders: [...document.body.querySelectorAll<HTMLElement>('*')]
      .filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && Math.max(rect.right - window.innerWidth, -rect.left) > 1;
      })
      .map(element => element.tagName.toLowerCase() + '.' + String(element.className).trim().split(/\s+/).join('.'))
      .slice(0, 4),
  }));
  expect(metrics.document, JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.inner + 2);
  expect(metrics.body, JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.inner + 2);
});

test('home content is reachable and revealed on a touch device', async ({ page }) => {
  await page.goto('/');
  const intro = page.locator('.ms-home-page .ms-intro').first();
  await expect(intro).toBeVisible();
  await intro.scrollIntoViewIfNeeded();
  await expect(intro).toHaveClass(/p3d-reveal/, 'the reveal layer still marks home content');
  await expect(intro).toHaveClass(/p3d-in/, 'content above the fold is revealed on load');
  await expect.poll(() => intro.evaluate(element => Number(getComputedStyle(element).opacity))).toBe(1);

  await page.getByRole('button', { name: 'Portfolio', exact: true }).click();
  await expect(page.locator('.ms-work-page')).toBeVisible();
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    await new Promise(resolve => setTimeout(resolve, 150));
  });
  const hidden = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.ms-work-page .p3d-reveal')]
      .filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0
          && rect.top < window.innerHeight
          && !element.classList.contains('p3d-in');
      }).length
  );
  expect(hidden).toBe(0);
});
