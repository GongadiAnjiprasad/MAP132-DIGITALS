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
    const clip = element.querySelector<HTMLElement>('.p3d-light-clip');
    const light = element.querySelector<HTMLElement>('.p3d-light');
    return {
      base: root.backgroundColor,
      baseToken: root.getPropertyValue('--ms-bg').trim(),
      stageGradient: root.backgroundImage,
      abovePointerEvents: above.pointerEvents,
      aboveBlend: above.mixBlendMode,
      aboveGrain: above.backgroundImage.includes('svg+xml'),
      // A pointer-dependent gradient would repaint the whole site on every mouse move.
      ambientVars: root.getPropertyValue('--p3d-mx').trim(),
      clipCount: clip ? 1 : 0,
      clipPosition: clip ? getComputedStyle(clip).position : 'static',
      clipOverflow: clip ? getComputedStyle(clip).overflow : 'visible',
      clipBlend: clip ? getComputedStyle(clip).mixBlendMode : 'normal',
      clipPointerEvents: clip ? getComputedStyle(clip).pointerEvents : 'auto',
      lightWillChange: light ? getComputedStyle(light).willChange : 'auto',
      lightParked: light ? light.style.transform || getComputedStyle(light).transform : 'none',
    };
  });
  // The site paints its dark base through the background shorthand, so backgroundColor is
  // transparent by design; the dark stops are what must never turn light.
  // Custom properties keep the author's hex casing, which differs between sheets.
  expect(depth.baseToken.toLowerCase()).toBe('#090b10');
  expect(depth.stageGradient.toLowerCase()).toContain('radial-gradient');
  expect(depth.stageGradient).toMatch(/rgb\(\s*9,\s*11,\s*16\s*\)/);
  expect(depth.abovePointerEvents).toBe('none');
  expect(depth.aboveBlend).toBe('soft-light');
  expect(depth.aboveGrain).toBe(true);
  expect(depth.ambientVars).toBe('');
  // The glow is oversized by design, so it must live in a viewport-fixed, clipped wrapper:
  // the vertical layout is overflow:visible and an unclipped child widens document.body.
  expect(depth.clipCount).toBe(1);
  expect(depth.clipPosition).toBe('fixed');
  expect(depth.clipOverflow).toBe('hidden');
  expect(depth.clipBlend).toBe('soft-light');
  expect(depth.clipPointerEvents).toBe('none');
  expect(depth.lightWillChange).toBe('transform');
  expect(depth.lightParked).not.toBe('none');

  // Moving the pointer must only change the light element's transform.
  const before = await site.locator('.p3d-light').evaluate(element => element.style.transform);
  await page.mouse.move(1100, 620);
  await expect
    .poll(() => site.locator('.p3d-light').evaluate(element => element.style.transform))
    .not.toBe(before);
  await expect(site.locator('.p3d-light')).toHaveClass(/is-live/);

  // The decoration must never become a layout problem.
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(1442);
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

test('revealed content actually appears on scroll, at every viewport', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.ms-home-showcase')).toBeVisible();

    // Regression: the merged vertical layout scrolls the document, not .ms-page. Scroll
    // listeners bound to the page never fired, so below-the-fold blocks stayed at opacity 0.
    const settled = (pageSelector: string) =>
      expect
        .poll(
          () =>
            page.evaluate(selector => {
              const targets = [...document.querySelectorAll<HTMLElement>(`${selector} .p3d-reveal`)];
              const stuck = targets.filter(element => !element.classList.contains('p3d-in'));
              return { total: targets.length, stuck: stuck.length };
            }, pageSelector),
          { message: `content hidden below the fold at ${viewport.width}px` }
        )
        .toEqual({ total: expect.any(Number), stuck: 0 });

    // Everything visible without scrolling must already be revealed on load.
    await expect.poll(() => page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.ms-home-page .p3d-reveal')]
        .filter(element => {
          const rect = element.getBoundingClientRect();
          return rect.top < window.innerHeight * 0.8 && rect.bottom > 0 && rect.width > 0;
        })
        .every(element => element.classList.contains('p3d-in') && getComputedStyle(element).opacity === '1')
    )).toBe(true);

    // Walk the whole document so every block passes through the viewport.
    await page.evaluate(async () => {
      const step = Math.round(window.innerHeight * 0.6);
      for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise(resolve => setTimeout(resolve, 120));
    });
    await settled('.ms-home-page');

    await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
    await page.evaluate(async () => {
      const step = Math.round(window.innerHeight * 0.6);
      for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      await new Promise(resolve => setTimeout(resolve, 120));
    });
    await settled('.ms-work-page');

    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(viewport.width + 2);
    await page.evaluate(() => window.scrollTo(0, 0));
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
    const site = document.querySelector('.map132-slider-site')!;
    const root = getComputedStyle(site);
    const clip = site.querySelector<HTMLElement>('.p3d-light-clip');
    return {
      primary: read('.ms-primary'),
      service: read('.ms-service-detail'),
      showcase: read('.ms-home-showcase'),
      header: read('.ms-header'),
      grain: getComputedStyle(site, '::after').mixBlendMode,
      clipShown: clip ? getComputedStyle(clip).display !== 'none' : false,
      ambient: root.getPropertyValue('--p3d-mx').trim(),
    };
  });
  expect(palette.primary.background).toBe('rgb(128, 85, 31)');
  expect(palette.primary.radius).toBe('999px');
  expect(palette.showcase.background).toBe('rgb(255, 255, 255)');
  expect(palette.header.background).toContain('250');
  // Light mode keeps no grain/ambient wash, so nothing darkens the ivory surfaces.
  expect(palette.grain).toBe('normal');
  expect(palette.clipShown).toBe(false);
  expect(palette.service.radius).toBe('17px');
  void palette.ambient;
});

test('light theme keeps every gold the layer paints readable on paper', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const toggle = page.locator('.ms-theme-toggle');
  if (await toggle.getAttribute('aria-pressed') !== 'true') await toggle.click();

  const ink = await page.evaluate(() => {
    const site = document.querySelector('.map132-slider-site')!;
    const root = getComputedStyle(site);
    const parse = (value: string): [number, number, number] =>
      ((value.match(/[\d.]+/g) || ['0', '0', '0']).slice(0, 3) as unknown) as [number, number, number];
    const luminance = (value: string) => {
      const [r, g, b] = parse(value).map(Number);
      const ch = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
      return Number(((x + 0.05) / (y + 0.05)).toFixed(2));
    };
    // resolve a raw hex token the same way the browser would for text
    const probe = document.createElement('span');
    document.body.appendChild(probe);
    const toRgb = (value: string) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const nav = document.querySelector<HTMLElement>('.ms-header .ms-nav button.active')!;
    const paper = 'rgb(245, 242, 235)';
    const card = 'rgb(255, 253, 248)';
    const out = {
      navLabel: getComputedStyle(nav).color,
      navVersusPaper: ratio(getComputedStyle(nav).color, paper),
      goldText: toRgb(root.getPropertyValue('--p3d-gold-text')),
      goldTextStrong: toRgb(root.getPropertyValue('--p3d-gold-text-strong')),
      goldHi: toRgb(root.getPropertyValue('--p3d-gold-hi')),
      tiltBlend: getComputedStyle(document.querySelector('.p3d-tilt') || site, '::after').mixBlendMode,
    };
    probe.remove();
    return { ...out, card, paper };
  });

  // Regression: the active nav label inherited #f5dca7 (1.06:1 on the ivory capsule fill).
  expect(ink.navVersusPaper).toBeGreaterThanOrEqual(4.5);
  expect(ink.goldHi).toBe('rgb(95, 63, 20)');
  expect(ink.goldText).toBe('rgb(128, 85, 31)');
  expect(ink.goldTextStrong).toBe('rgb(95, 63, 20)');
  // the locked light accent (HomeSlider.css pins nav active/hover to var(--ms-gold) = #80551f)
  expect(ink.navLabel).toBe('rgb(128, 85, 31)');
  // the tilt highlight needs a multiply tint, a white screen blend is invisible on paper
  expect(ink.tiltBlend).toBe('multiply');
});

test('dark theme keeps its bloom golds untouched by the light lock', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const tokens = await page.evaluate(() => {
    const root = getComputedStyle(document.querySelector('.map132-slider-site')!);
    return {
      gold: root.getPropertyValue('--p3d-gold').trim().toLowerCase(),
      goldHi: root.getPropertyValue('--p3d-gold-hi').trim().toLowerCase(),
      goldText: root.getPropertyValue('--p3d-gold-text').trim().toLowerCase(),
      textStrong: root.getPropertyValue('--p3d-gold-text-strong').trim().toLowerCase(),
      tiltBlend: getComputedStyle(document.querySelector('.p3d-tilt') || document.querySelector('.map132-slider-site')!, '::after').mixBlendMode,
    };
  });
  expect(tokens.gold).toBe('#e8c77a');
  expect(tokens.goldHi).toBe('#f5dca7');
  expect(tokens.goldText).toBe('#e8c77a');
  expect(tokens.textStrong).toBe('#f5dca7');
  // dark keeps the white screen-blend specular
  expect(tokens.tiltBlend).toBe('screen');
});
