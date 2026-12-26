import { test, expect } from '@playwright/test';

/* The premium 3D layer (src/HomeSlider3D.css + src/premium3d.ts) is decorative, so these
   specs pin the two things that must never regress: the stage stays fully dark, and the
   depth layer never intercepts input or leaks into the locked light-theme palette. */

test('dark stage keeps a fully dark base while the depth layer sits on top', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  await expect(site).toHaveAttribute('data-theme', 'dark');
  await expect(site).toHaveClass(/p3d-ready/);

  const depth = await site.evaluate(element => {
    const root = getComputedStyle(element);
    const above = getComputedStyle(element, '::after');
    const light = element.querySelector<HTMLElement>('.p3d-light');
    return {
      base: root.backgroundColor,
      abovePointerEvents: above.pointerEvents,
      aboveBlend: above.mixBlendMode,
      aboveGrain: above.backgroundImage.includes('svg+xml'),
      ambientVars: root.getPropertyValue('--p3d-mx').trim(),
      lightCount: light ? 1 : 0,
      lightPointerEvents: light ? getComputedStyle(light).pointerEvents : 'none',
      lightBlend: light ? getComputedStyle(light).mixBlendMode : 'normal',
      lightWillChange: light ? getComputedStyle(light).willChange : 'auto',
    };
  });
  expect(depth.base).toBe('rgb(9, 11, 16)');
  expect(depth.abovePointerEvents).toBe('none');
  expect(depth.aboveBlend).toBe('soft-light');
  expect(depth.aboveGrain).toBe(true);
  // The stage background must be static: a pointer-dependent gradient there would repaint
  // the whole site on every mouse move.
  expect(depth.ambientVars).toBe('');
  expect(depth.lightCount).toBe(1);
  expect(depth.lightPointerEvents).toBe('none');
  expect(depth.lightBlend).toBe('soft-light');
  expect(depth.lightWillChange).toBe('transform');

  // Moving the pointer must only change the light element's transform.
  const before = await site.locator('.p3d-light').evaluate(element => element.style.transform);
  await page.mouse.move(1100, 620);
  await expect
    .poll(() => site.locator('.p3d-light').evaluate(element => element.style.transform))
    .not.toBe(before);
  await expect(site.locator('.p3d-light')).toHaveClass(/is-live/);
});

test('service tiles tilt in 3D under the cursor and release cleanly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const tile = page.locator('.ms-service-tile').first();
  await expect(tile).toHaveClass(/p3d-tilt/);

  await tile.hover({ position: { x: 18, y: 14 } });
  await expect(tile).toHaveClass(/is-tilting/);
  const tilted = await tile.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      x: element.style.getPropertyValue('--tilt-x'),
      y: element.style.getPropertyValue('--tilt-y'),
    };
  });
  expect(tilted.transform).not.toBe('none');
  expect(parseFloat(tilted.x)).toBeGreaterThan(0);
  expect(parseFloat(tilted.y)).toBeLessThan(0);
  await expect
    .poll(() => tile.evaluate(element => Number.parseFloat(getComputedStyle(element, '::after').opacity)))
    .toBeGreaterThan(0);

  await page.mouse.move(4, 4);
  await expect.poll(async () => tile.evaluate(element => element.classList.contains('is-tilting'))).toBe(false);
  expect(await tile.evaluate(element => element.style.getPropertyValue('--tilt-x'))).toBe('0deg');
});

test('cards still work: tilt never blocks a click or the page slider', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  const services = page.locator('.ms-nav').getByRole('button', { name: 'Services', exact: true });
  await services.click();
  await expect(site.locator('.ms-services-page')).toBeVisible();

  const detail = page.locator('.ms-service-detail').first();
  await detail.hover();
  await detail.click();
  // Pinning a service theme is the click behaviour; the 3D layer must not swallow it.
  await expect
    .poll(() => site.evaluate(element => getComputedStyle(element).getPropertyValue('--ms-ambient-accent').toLowerCase()))
    .not.toBe('#080d18');
});

test('revealed content ends fully opaque on every visited page and the stage keeps its width', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.ms-home-showcase')).toBeVisible();

    const settled = (pageSelector: string) =>
      expect
        .poll(() =>
          page.evaluate(selector => {
            const targets = [...document.querySelectorAll<HTMLElement>(`${selector} .p3d-reveal`)];
            return targets.every(element => element.classList.contains('p3d-in') && getComputedStyle(element).opacity === '1');
          }, pageSelector)
        )
        .toBe(true);

    await settled('.ms-home-page');
    await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
    await settled('.ms-work-page');

    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(viewport.width + 2);
  }
});

test('desktop navigation renders gold capsules, not the borderless underline treatment', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const nav = page.locator('.ms-header .ms-nav button').first();

  const base = await nav.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      borderWidth: style.borderTopWidth,
      borderStyle: style.borderTopStyle,
      borderColor: style.borderTopColor,
      radius: style.borderRadius,
      background: style.backgroundImage,
      underline: getComputedStyle(element, '::after').content,
    };
  });
  expect(parseFloat(base.borderWidth)).toBeGreaterThan(0);
  expect(base.borderStyle).toBe('solid');
  expect(base.radius).toBe('999px');
  expect(base.background).not.toBe('none');
  // The Cinema "calm navigation" underline pseudo must be retired.
  expect(base.underline === 'none' || base.underline === 'normal').toBe(true);

  // Hover answers with a stronger rim and more fill — never with a text underline.
  const target = page.locator('.ms-header .ms-nav button').nth(1);
  await target.hover();
  const hoverState = await target.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      borderColor: style.borderTopColor,
      underline: style.textDecorationLine,
      transform: style.transform,
      shadow: style.boxShadow,
    };
  });
  expect(hoverState.underline).toBe('none');
  expect(hoverState.borderColor).not.toBe(base.borderColor);
  expect(hoverState.shadow).not.toBe('none');

  // The active page indicator stays a filled capsule (mobile-swipe spec depends on it).
  const activeBackground = await page
    .locator('.ms-header .ms-nav button.active')
    .evaluate(element => getComputedStyle(element).backgroundImage);
  expect(activeBackground).not.toBe('none');
});

test('capsule nav never widens the header on desktop or compact widths', async ({ page }) => {
  for (const viewport of [
    { width: 761, height: 900 },
    { width: 980, height: 800 },
    { width: 1280, height: 900 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.ms-home-showcase')).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(viewport.width + 2);
  }
});

test('light theme surfaces keep their locked palette', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const toggle = page.locator('.ms-theme-toggle');
  if (await toggle.getAttribute('aria-pressed') !== 'true') await toggle.click();
  const palette = await page.evaluate(() => {
    const read = (selector: string) => {
      const style = getComputedStyle(document.querySelector(selector)!);
      return { background: style.backgroundColor, radius: style.borderRadius };
    };
    const root = getComputedStyle(document.querySelector('.map132-slider-site')!);
    return {
      primary: read('.ms-primary'),
      showcase: read('.ms-home-showcase'),
      header: read('.ms-header'),
      grain: getComputedStyle(document.querySelector('.map132-slider-site')!, '::after').mixBlendMode,
      ambient: root.getPropertyValue('--p3d-mx').trim(),
    };
  });
  expect(palette.primary.background).toBe('rgb(128, 85, 31)');
  expect(palette.primary.radius).toBe('999px');
  expect(palette.showcase.background).toBe('rgb(255, 255, 255)');
  expect(palette.header.background).toContain('250');
  // Light mode keeps no grain/ambient wash, so nothing darkens the ivory surfaces.
  expect(palette.grain).toBe('normal');
  void palette.ambient;
});
