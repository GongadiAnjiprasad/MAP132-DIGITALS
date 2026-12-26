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
              const targets = [...document.querySelectorAll<HTMLElement>(`${selector} .p3d-reveal`)]
                .filter(element => {
                  const rect = element.getBoundingClientRect();
                  // A display:none block never intersects and never needs to: it is not shown.
                  return rect.width > 0 && rect.height > 0;
                });
              // Anything at or above the current scroll position must already be visible. Blocks
              // still below the fold (e.g. content that mounted after the walk) reveal on arrival.
              const stuck = targets.filter(element => !element.classList.contains('p3d-in')
                && element.getBoundingClientRect().top < window.innerHeight);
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
  const site = page.locator('.map132-slider-site');
  // Key off the attribute the CSS uses, and wait for it: a pre-hydration click dispatches
  // without a handler attached, which silently leaves the previous palette in place.
  if (await site.getAttribute('data-theme') !== 'light') await site.locator('.ms-theme-toggle').click();
  await expect(site).toHaveAttribute('data-theme', 'light');
  const palette = await site.evaluate(element => {
    const read = (selector: string) => {
      const style = getComputedStyle(document.querySelector(selector)!);
      return { background: style.backgroundColor, radius: style.borderRadius };
    };
    const root = getComputedStyle(element);
    const clip = element.querySelector<HTMLElement>('.p3d-light-clip');
    return {
      primary: read('.ms-primary'),
      service: read('.ms-service-detail'),
      showcase: read('.ms-home-showcase'),
      header: read('.ms-header'),
      grain: getComputedStyle(element, '::after').mixBlendMode,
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
  const site = page.locator('.map132-slider-site');
  // Drive the theme from the attribute the CSS actually keys on, then wait for it. Reading
  // aria-pressed and evaluating straight away can measure the previous palette.
  if (await site.getAttribute('data-theme') !== 'light') await site.locator('.ms-theme-toggle').click();
  await expect(site).toHaveAttribute('data-theme', 'light');
  // The nav rules animate colour (.2s ease). getComputedStyle right after the attribute flips
  // returns the *pre-transition* value, which reads like a cascade failure but is not one.
  const activeNav = site.locator('.ms-header .ms-nav button.active').first();
  await expect(activeNav).toHaveCSS('color', 'rgb(112, 71, 25)');

  const ink = await site.evaluate(element => {
    const root = getComputedStyle(element);
    const parse = (value: string) => ((value.match(/[\d.]+/g) || ['0', '0', '0']).slice(0, 3) as unknown as number[]).map(Number);
    const luminance = (value: string) => {
      const [r, g, b] = parse(value);
      const ch = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
      return Number(((x + 0.05) / (y + 0.05)).toFixed(2));
    };
    // resolve tokens through the browser so the assertion cannot drift from the sheet
    const probe = document.createElement('span');
    element.appendChild(probe);
    const toRgb = (value: string) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const panel = toRgb(root.getPropertyValue('--ms-panel'));
    const paper = toRgb(root.getPropertyValue('--ms-bg'));
    const nav = element.querySelector<HTMLElement>('.ms-header .ms-nav button.active')!;
    const navLabel = getComputedStyle(nav).color;
    // Ask the CSSOM which declarations could paint this element's colour, so a losing
    // cascade race cannot be mistaken for a missing rule.
    const matches: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList | null = null;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      const walk = (list: CSSRuleList, media: string) => {
        for (const rule of Array.from(list)) {
          const styleRule = rule as CSSStyleRule;
          // CSSStyleRule.cssRules exists (nesting), so it must not be treated as grouping.
          if (!styleRule.selectorText) {
            const grouped = rule as CSSMediaRule;
            if (grouped.cssRules) walk(grouped.cssRules, media + (grouped.conditionText || ''));
            continue;
          }
          if (!styleRule.style) continue;
          const value = styleRule.style.getPropertyValue('color');
          if (!value) continue;
          const parts = styleRule.selectorText.split(',');
          for (const part of parts) {
            try {
              if (!nav.matches(part.trim())) continue;
            } catch {
              continue;
            }
            matches.push(`${(sheet.href || 'inline').split('/').pop()} ${media ? media + ' ' : ''}${part.trim()} { color: ${value}${styleRule.style.getPropertyPriority('color') ? ' !important' : ''} }`);
          }
        }
      };
      walk(rules, '');
    }
    const path: string[] = [];
    for (let node: HTMLElement | null = nav; node && path.length < 5; node = node.parentElement) {
      path.push(node.tagName.toLowerCase() + (typeof node.className === 'string' && node.className.trim() ? '.' + node.className.trim().split(/\s+/).join('.') : ''));
    }
    const out = {
      navToken: getComputedStyle(nav).getPropertyValue('--p3d-gold-text').trim(),
      navMsGold: getComputedStyle(nav).getPropertyValue('--ms-gold').trim(),
      navPath: path,
      navMatches: matches,
      theme: element.getAttribute('data-theme'),
      navLabel,
      navVersusPaper: ratio(navLabel, paper),
      goldText: toRgb(root.getPropertyValue('--p3d-gold-text')),
      goldTextOnPanel: ratio(toRgb(root.getPropertyValue('--p3d-gold-text')), panel),
      goldTextStrong: toRgb(root.getPropertyValue('--p3d-gold-text-strong')),
      goldTextStrongOnPanel: ratio(toRgb(root.getPropertyValue('--p3d-gold-text-strong')), panel),
      goldHi: toRgb(root.getPropertyValue('--p3d-gold-hi')),
      goldHiOnPaper: ratio(toRgb(root.getPropertyValue('--p3d-gold-hi')), paper),
      tiltBlend: getComputedStyle(element.querySelector<HTMLElement>('.p3d-tilt') || element, '::after').mixBlendMode,
      panel,
      paper,
    };
    probe.remove();
    return out;
  });

  // One message carries every diagnostic, so a failure is self-explanatory.
  const diag = JSON.stringify({
    theme: ink.theme, navLabel: ink.navLabel, navToken: ink.navToken, navMsGold: ink.navMsGold,
    navPath: ink.navPath, tiltBlend: ink.tiltBlend, matches: ink.navMatches,
  });
  // Regression: the active nav label inherited #f5dca7, 1.06:1 on the ivory capsule fill.
  expect(ink.theme, diag).toBe('light');
  expect(ink.navMatches.length, `no colour declaration matched the nav label: ${diag}`).toBeGreaterThan(0);
  expect(ink.navMatches, diag).toContainEqual(expect.stringContaining('color: rgb(112, 71, 25) !important'));
  expect(ink).toEqual(expect.objectContaining({
    navLabel: 'rgb(112, 71, 25)',  // #704719, the locked light accent
    goldText: 'rgb(128, 85, 31)',
    goldTextStrong: 'rgb(95, 63, 20)',
    goldHi: 'rgb(95, 63, 20)',
  }));
  expect(ink.navVersusPaper).toBeGreaterThanOrEqual(4.5);
  expect(ink.goldTextOnPanel).toBeGreaterThanOrEqual(4.5);
  expect(ink.goldTextStrongOnPanel).toBeGreaterThanOrEqual(4.5);
  expect(ink.goldHiOnPaper).toBeGreaterThanOrEqual(4.5);
  // a white screen blend is a no-op on ivory, so the tilt highlight must tint instead
  expect(ink.tiltBlend).toBe('multiply');
});

test('dark theme keeps its bloom golds untouched by the light lock', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  if (await site.getAttribute('data-theme') !== 'dark') await site.locator('.ms-theme-toggle').click();
  await expect(site).toHaveAttribute('data-theme', 'dark');
  const tokens = await site.evaluate(element => {
    const root = getComputedStyle(element);
    return {
      gold: root.getPropertyValue('--p3d-gold').trim().toLowerCase(),
      goldHi: root.getPropertyValue('--p3d-gold-hi').trim().toLowerCase(),
      goldText: root.getPropertyValue('--p3d-gold-text').trim().toLowerCase(),
      textStrong: root.getPropertyValue('--p3d-gold-text-strong').trim().toLowerCase(),
      tiltBlend: getComputedStyle(element.querySelector('.p3d-tilt') || element, '::after').mixBlendMode,
    };
  });
  expect(tokens.gold).toBe('#e8c77a');
  expect(tokens.goldHi).toBe('#f5dca7');
  expect(tokens.goldText).toBe('#e8c77a');
  expect(tokens.textStrong).toBe('#f5dca7');
  // dark keeps the white screen-blend specular
  expect(tokens.tiltBlend).toBe('screen');
});

const alphaOf = (color: string) => {
  const parts = (color.match(/[\d.]+/g) || []).map(Number);
  return parts.length >= 4 ? parts[3] : 1; // rgb() with no alpha is fully opaque
};

test('light theme keeps the motion pack decorations off the paper palette', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  if (await site.getAttribute('data-theme') !== 'light') await site.locator('.ms-theme-toggle').click();
  await expect(site).toHaveAttribute('data-theme', 'light');
  const ink = await site.evaluate(element => {
    const ghost = element.querySelector<HTMLElement>('.ms-ghost')!;
    const dust = element.querySelector<HTMLElement>('.ms-gold-dust')!;
    const ghostStyle = getComputedStyle(ghost);
    return {
      ghosts: element.querySelectorAll('.ms-ghost').length,
      ghostColor: ghostStyle.color,
      ghostAlpha: (ghostStyle.color.match(/[\d.]+/g) || []).map(Number).slice(-1)[0],
      dustDisplay: getComputedStyle(dust).display,
      marqueeText: getComputedStyle(element.querySelector<HTMLElement>('.ms-marquee-item')!).color,
    };
  });
  expect(ink.ghosts).toBe(5);
  // HomeSliderLightPremium.css forces #303741 !important on every text element inside .ms-page;
  // the numerals must be exempt or 300px charcoal digits sit behind every light section.
  expect(ink.ghostColor, JSON.stringify(ink)).not.toBe('rgb(48, 55, 65)');
  expect(alphaOf(ink.ghostColor)).toBeLessThan(0.2);
  expect(ink.dustDisplay).toBe('none');
  expect(ink.marqueeText).toBe('rgb(95, 102, 114)');
});

test('dark theme keeps the ghost whisper, the dust loop and a page the pack cannot widen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const site = page.locator('.map132-slider-site');
  if (await site.getAttribute('data-theme') !== 'dark') await site.locator('.ms-theme-toggle').click();
  await expect(site).toHaveAttribute('data-theme', 'dark');
  const stage = await site.evaluate(element => {
    const ghost = element.querySelector<HTMLElement>('.ms-ghost')!;
    const dust = element.querySelector<HTMLCanvasElement>('.ms-gold-dust')!;
    const strips = Array.from(element.querySelectorAll<HTMLElement>('.ms-marquee'));
    const ghostRect = ghost.getBoundingClientRect();
    const hostRect = ghost.closest<HTMLElement>('.ms-page')!.getBoundingClientRect();
    return {
      ghostAlpha: (getComputedStyle(ghost).color.match(/[\d.]+/g) || []).map(Number).slice(-1)[0],
      ghostPointerEvents: getComputedStyle(ghost).pointerEvents,
      ghostInside: ghostRect.left >= hostRect.left - 1 && ghostRect.right <= hostRect.right + 1,
      dust: { display: getComputedStyle(dust).display, pointerEvents: getComputedStyle(dust).pointerEvents },
      strips: strips.length,
      stripsContained: strips.every(node => node.getBoundingClientRect().right <= document.documentElement.clientWidth + 1),
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });
  expect(stage.strips).toBe(2);
  expect(stage.stripsContained).toBe(true);
  expect(stage.ghostInside).toBe(true);
  expect(stage.ghostPointerEvents).toBe('none');
  expect(stage.ghostAlpha).toBeGreaterThan(0.02);
  expect(stage.ghostAlpha).toBeLessThan(0.12);
  // the UA sheet renders <canvas> inline; the point is that it is painted, not hidden
  expect(stage.dust.pointerEvents).toBe('none');
  expect(stage.dust.display).not.toBe('none');
  expect(stage.scrollWidth).toBeLessThanOrEqual(stage.viewportWidth + 2);
});
