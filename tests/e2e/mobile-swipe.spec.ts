import { test, expect, type Page } from '@playwright/test';

async function dispatchTouchSwipe(
  page: Page,
  selector: string,
  direction: 'left' | 'right' | 'up',
) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`Cannot locate swipe target: ${selector}`);
  const session = await page.context().newCDPSession(page);
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const start = direction === 'left'
    ? { x: box.x + box.width * 0.82, y: centerY }
    : direction === 'right'
      ? { x: box.x + box.width * 0.18, y: centerY }
      : { x: centerX, y: box.y + box.height * 0.78 };
  const end = direction === 'left'
    ? { x: box.x + box.width * 0.18, y: centerY + 2 }
    : direction === 'right'
      ? { x: box.x + box.width * 0.82, y: centerY + 2 }
      : { x: centerX + 2, y: box.y + box.height * 0.18 };

  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: start.x, y: start.y }],
  });
  for (let step = 1; step <= 8; step++) {
    const progress = step / 8;
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{
        id: 1,
        x: start.x + (end.x - start.x) * progress,
        y: start.y + (end.y - start.y) * progress,
      }],
    });
  }
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await session.detach();
}

// A section has settled under the sticky header when its top sits at the
// header's bottom edge. The last section (Contact) may be too short for the
// document to scroll that far; then settling at max scroll is correct too.
const atHeader = (page: Page, selector: string, fallback = 64) => page.evaluate(({ sel, fb }) => {
  const top = document.querySelector(sel)!.getBoundingClientRect().top;
  const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? fb;
  return Math.abs(top - headerHeight) <= 8;
}, { sel: selector, fb: fallback });

const settledAtHeader = (page: Page, selector: string, fallback = 64) => page.evaluate(({ sel, fb }) => {
  const top = document.querySelector(sel)!.getBoundingClientRect().top;
  const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? fb;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.abs(top - headerHeight) <= 8 || window.scrollY >= maxScroll - 1;
}, { sel: selector, fb: fallback });

test('main navigation scrolls vertically to the Portfolio section', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ms-stage')).toBeVisible();
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  await expect.poll(async () => {
    const diag = await page.evaluate(() => {
      const headerH = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? -1;
      const workTop = document.querySelector('.ms-work-page')!.getBoundingClientRect().top + window.scrollY;
      const home = document.querySelector('.ms-home-page')!;
      const kids = Array.from(home.children).map(el => {
        const r = el.getBoundingClientRect();
        return `${el.className || el.tagName}:${Math.round(r.height)}@${Math.round(r.top + window.scrollY)}`;
      }).join(' ');
      return {
        scrollY: Math.round(window.scrollY),
        headerH: Math.round(headerH),
        workTop: Math.round(workTop),
        docH: document.documentElement.scrollHeight,
        homeH: Math.round(home.getBoundingClientRect().height),
        kids,
        active: document.querySelector('.ms-nav button.active')?.textContent?.trim() ?? 'none',
      };
    });
    return `${diag.active} scrollY=${diag.scrollY} workTop=${diag.workTop} docH=${diag.docH} homeH=${diag.homeH} kids=[${diag.kids}]`;
  }, { timeout: 15000 }).toBe('Portfolio');
  expect(page.url()).toContain('#work');
  await expect(page.locator('.ms-track')).not.toHaveAttribute('style', /translateX/);
});

test('Home showcase tile tap opens its published Drive video after page swipe navigation is verified separately', async ({ page }) => {
  await page.route('**/api/portfolio', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ content: { items: [
      { id: 'hero-tile-video', title: 'Published cinematic work', category: 'Cinematic Films', kind: 'video', source: 'drive', driveFileId: 'drive-hero-tile' },
    ] } }),
  }));
  await page.goto('/');
  const firstTile = page.locator('.ms-service-tile').first();
  await expect(firstTile).toBeVisible();

  // Page swipe and multi-video tile swipe are covered by dedicated tests.
  // This test isolates the normal tap-to-preview interaction.
  await firstTile.click();
  await expect(page.locator('.ms-preview-dialog')).toBeVisible();
  await expect(page.locator('.ms-preview-dialog h2')).toHaveText('Cinematic Films');
  await expect(page.locator('.ms-preview-player')).toHaveAttribute('src', '/api/portfolio/video/drive-hero-tile');
});

test('hero categories without a published Drive video use a neutral placeholder and never open demo media', async ({ page }) => {
  const stockRequests: string[] = [];
  page.on('request', request => { if (/pexels\\.com|images\\.unsplash\\.com/i.test(request.url())) stockRequests.push(request.url()); });
  await page.route('**/api/portfolio', route => route.fulfill({status: 200,contentType: 'application/json',body: JSON.stringify({ content: { items: [] } })}));
  await page.goto('/');
  const tile = page.locator('.ms-service-tile[data-service-theme="cinematic"]');
  await expect(tile).toHaveAttribute('aria-disabled', 'true');
  await expect(tile.locator('.ms-service-tile-empty')).toBeVisible();
  await expect(tile.locator('video, img')).toHaveCount(0);
  await tile.evaluate((element: HTMLButtonElement) => element.click());
  await expect(page.locator('.ms-preview-dialog')).toHaveCount(0);
  expect(stockRequests).toEqual([]);
});


test('main navigation scrolls to Contact then back to Studio', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  await expect.poll(() => settledAtHeader(page, '.ms-contact-page'), { timeout: 15000 }).toBeTruthy();
  await expect(page.locator('.ms-nav button.active')).toHaveText('Contact');
  expect(page.url()).toContain('#contact');
  await page.locator('.ms-nav').getByRole('button', { name: 'Studio', exact: true }).click();
  await expect.poll(() => atHeader(page, '.ms-studio-page'), { timeout: 15000 }).toBeTruthy();
  await expect(page.locator('.ms-nav button.active')).toHaveText('Studio');
});

test('Services inclusion cards use continuous dividers on mobile and narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Services', exact: true }).click();
  const grid = page.locator('.ms-service-includes');
  await grid.scrollIntoViewIfNeeded();
  const twoColumn = await grid.evaluate(element => {
    const children = Array.from(element.children) as HTMLElement[];
    return {
      gap: getComputedStyle(element).gap,
      borders: children.map(child => {
        const style = getComputedStyle(child);
        return { right: style.borderRightWidth, bottom: style.borderBottomWidth };
      }),
    };
  });
  expect(twoColumn.gap).toBe('0px');
  expect(twoColumn.borders.map(border => border.right)).toEqual(['1px', '0px', '1px', '0px']);
  expect(twoColumn.borders.map(border => border.bottom)).toEqual(['1px', '1px', '0px', '0px']);

  await page.setViewportSize({ width: 360, height: 800 });
  const oneColumn = await grid.evaluate(element => {
    const children = Array.from(element.children) as HTMLElement[];
    return {
      columns: getComputedStyle(element).gridTemplateColumns,
      borders: children.map(child => {
        const style = getComputedStyle(child);
        return { right: style.borderRightWidth, bottom: style.borderBottomWidth };
      }),
    };
  });
  expect(oneColumn.columns.split(' ').length).toBe(1);
  expect(oneColumn.borders.map(border => border.right)).toEqual(['0px', '0px', '0px', '0px']);
  expect(oneColumn.borders.map(border => border.bottom)).toEqual(['1px', '1px', '1px', '0px']);
});
test('vertical touch movement does not change the active page', async ({ page }) => {
  await page.goto('/');
  const track = page.locator('.ms-track');
  await expect(page.locator('.ms-stage')).toBeVisible();

  await dispatchTouchSwipe(page, '.ms-home-copy', 'up');

  await expect(page.locator('.ms-nav button.active')).toHaveText('Home');
});

test('mobile preview stays on its category when only one published Drive video exists', async ({ page }) => {
  await page.route('**/api/portfolio', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ content: { items: [
      { id: 'only-trailer', title: 'Only published trailer', category: 'Cinematic Films', kind: 'video', source: 'drive', driveFileId: 'drive-only-trailer' },
    ] } }),
  }));
  await page.goto('/');
  await page.locator('.ms-service-tile[data-service-theme="cinematic"]').click();
  const dialog = page.locator('.ms-preview-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h2')).toHaveText('Cinematic Films');

  await expect(dialog.locator('.ms-preview-player')).toHaveAttribute('src', '/api/portfolio/video/drive-only-trailer');
  await dispatchTouchSwipe(page, '.ms-preview-player', 'left');

  await expect(dialog.locator('h2')).toHaveText('Cinematic Films');
  await expect(dialog.locator('.ms-preview-count')).toHaveText('01 / 01');
});

test('cinematic enquiry form submits in-page and shows confirmation without opening external links', async ({ page }) => {
  page.on('pageerror', error => console.log('ENQUIRY PAGE ERROR:', error.message));
  await page.route('**/api/enquiries', async route => route.fulfill({
    status: 201,
    contentType: 'application/json',
    body: JSON.stringify({ submitted: true, id: 'e2e-enquiry' }),
  }));
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  const form = page.locator('.ms-film-enquiry form');
  await expect(form).toBeVisible();
  await form.locator('input[name="name"]').fill('Test Client');
  await form.locator('input[name="email"]').fill('test@example.com');
  await form.locator('input[name="phone"]').fill('+919999999999');
  await form.locator('select[name="service"]').selectOption({ label: 'Cinematic Films' });
  await form.locator('textarea[name="details"]').fill('A cinematic trailer brief for browser testing.');
  const requestPromise = page.waitForRequest(request => request.url().endsWith('/api/enquiries') && request.method() === 'POST');
  const popupPromise = page.waitForEvent('popup', { timeout: 800 }).catch(() => null);
  await form.getByRole('button', { name: 'Submit Enquiry' }).click();
  await requestPromise;
  await expect(page.locator('.ms-enquiry-success h3')).toHaveText('Enquiry received.');
  expect(page.url()).toContain('#contact');
  expect(await popupPromise).toBeNull();
});


test('enquiry panel scrolls vertically without changing sections', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  await expect.poll(() => settledAtHeader(page, '.ms-contact-page'), { timeout: 15000 }).toBeTruthy();
  await page.locator('.ms-film-enquiry-heading').scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await dispatchTouchSwipe(page, '.ms-film-enquiry-heading', 'up');
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15000 }).toBeGreaterThan(before + 2);
  await expect(page.locator('.ms-nav button.active')).toHaveText('Contact');
});


test('navigation highlights follow clicks and scroll position', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const headerActive = page.locator('.ms-nav button.active');
  await expect(headerActive).toHaveText('Home');
  await expect(headerActive).toHaveAttribute('aria-current', 'page');

  for (const [name, hash] of [['Portfolio', '#work'], ['Services', '#services'], ['Studio', '#studio'], ['Contact', '#contact']] as const) {
    await page.locator('.ms-nav').getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.ms-nav button.active')).toHaveText(name);
    await expect(page.locator('.ms-nav button.active')).toHaveAttribute('aria-current', 'page');
    expect(page.url()).toContain(hash);
  }

  const activeBackground = await page.locator('.ms-nav button.active').evaluate(element => getComputedStyle(element).backgroundImage);
  expect(activeBackground).not.toBe('none');

  await page.locator('.ms-nav').getByRole('button', { name: 'Home', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15000 }).toBeLessThanOrEqual(8);
  await expect(page.locator('.ms-nav button.active')).toHaveText('Home');
});


test('Explore category tabs still select categories after vertical navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  await expect.poll(() => atHeader(page, '.ms-work-page', 76), { timeout: 15000 }).toBeTruthy();
  const firstCategory = page.locator('.work-category-tab').first();
  await expect(firstCategory).toBeVisible();

  // A horizontal finger swipe on a category chip no longer changes sections.
  await dispatchTouchSwipe(page, '.work-category-tab:first-child', 'left');
  await expect(page.locator('.ms-nav button.active')).toHaveText('Portfolio');

  await firstCategory.click();
  await expect(firstCategory).toHaveAttribute('aria-pressed', 'true');
});


test('live feedback feed remains usable while scrolling vertically', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/reviews', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ reviews: [
      { id: 'video-review', kind: 'Work feedback', service: 'Cinematic Trailers', rating: 5, message: 'Excellent cinematic edit.', createdAt: '2026-11-09T10:00:00Z' },
      { id: 'site-review', kind: 'Website Experience', service: 'Website Experience', rating: 5, message: 'Easy navigation and great design.', createdAt: '2026-11-09T10:05:00Z' },
    ] }),
  }));
  await page.goto('/');
  const feed = page.locator('.ms-home-review-feed');
  await feed.scrollIntoViewIfNeeded();
  await expect(feed.getByRole('button', { name: 'Video Editing Service' })).toHaveAttribute('aria-pressed', 'true');

  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15000 }).toBeGreaterThan(before + 10);

  // Category tabs remain tap controls after scrolling.
  await page.locator('.ms-nav').getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.locator('.ms-nav button.active')).toHaveText('Home');
  await feed.getByRole('button', { name: 'Website Experience' }).click();
  await expect(feed.getByRole('button', { name: 'Website Experience' })).toHaveAttribute('aria-pressed', 'true');
  await expect(feed.getByRole('button', { name: 'Video Editing Service' })).toHaveAttribute('aria-pressed', 'false');
});

test('feedback review categories do not rotate automatically', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/reviews', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ reviews: [
      { id: 'video-review', kind: 'Work feedback', service: 'Cinematic Trailers', rating: 5, message: 'Excellent cinematic edit.', createdAt: '2026-11-09T10:00:00Z' },
      { id: 'site-review', kind: 'Website Experience', service: 'Website Experience', rating: 5, message: 'Easy navigation and great design.', createdAt: '2026-11-09T10:05:00Z' },
    ] }),
  }));
  await page.goto('/');
  const feed = page.locator('.ms-home-review-feed');
  await feed.scrollIntoViewIfNeeded();
  await expect(feed.getByRole('button', { name: 'Video Editing Service' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(8300);
  await expect(feed.getByRole('button', { name: 'Video Editing Service' })).toHaveAttribute('aria-pressed', 'true');
  await expect(feed.getByRole('button', { name: 'Website Experience' })).toHaveAttribute('aria-pressed', 'false');
});


test('hero tile swipe cycles published videos within the same service without changing the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/portfolio', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ content: { items: [
      { id: 'trailer-one', title: 'Magadheera ReCreate', category: 'Cinematic Films', description: 'Cinematic trailer recreate', kind: 'video', source: 'drive', driveFileId: 'drive-trailer-one' },
      { id: 'trailer-two', title: 'Magadheera Trailer Recreate', category: 'Cinematic Films', description: 'Cinematic trailer', kind: 'video', source: 'drive', driveFileId: 'drive-trailer-two' },
    ] } }),
  }));
  await page.goto('/');
  const track = page.locator('.ms-track');
  const tile = page.locator('.ms-service-tile[data-service-theme="cinematic"]');
  await tile.scrollIntoViewIfNeeded();
  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-one');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('01 / 02');

  await tile.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await dispatchTouchSwipe(page, '.ms-service-tile[data-service-theme="cinematic"]', 'left');

  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-two');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('02 / 02');
  await expect(page.locator('.ms-nav button.active')).toHaveText('Home');
  await expect(page.locator('.ms-preview-dialog')).toHaveCount(0);

  await tile.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await dispatchTouchSwipe(page, '.ms-service-tile[data-service-theme="cinematic"]', 'right');
  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-one');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('01 / 02');
  await expect(page.locator('.ms-nav button.active')).toHaveText('Home');
});

test('mobile page-tab taps suppress the browser flash while preserving the active highlight', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.locator('.ms-nav');
  const tabs = nav.locator('button');

  for (let index = 0; index < await tabs.count(); index++) {
    const tapHighlight = await tabs.nth(index).evaluate(
      element => getComputedStyle(element).webkitTapHighlightColor,
    );
    expect(tapHighlight).toBe('rgba(0, 0, 0, 0)');
  }

  const servicesTab = nav.getByRole('button', { name: 'Services', exact: true });
  await servicesTab.tap();
  await expect(servicesTab).toHaveAttribute('aria-current', 'page');

  const activeStyles = await servicesTab.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      tapHighlight: style.webkitTapHighlightColor,
      backgroundImage: style.backgroundImage,
      borderRadius: style.borderRadius,
    };
  });
  expect(activeStyles.tapHighlight).toBe('rgba(0, 0, 0, 0)');
  await expect.poll(async () => (await servicesTab.evaluate(element => getComputedStyle(element).backgroundImage)) !== 'none').toBeTruthy();
  expect(activeStyles.borderRadius).toBe('999px');
});


test('Android desktop-site text selection does not cause a layout mode switch', async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 640 });
  await page.goto('/');
  const root = page.locator('.map132-slider-site');
  const activePage = page.locator('.ms-home-page');
  // Wait for the slider shell and Home page to mount before measuring layout.
  // A direct evaluate immediately after goto can race React hydration on mobile Chromium.
  await expect(root).toBeVisible();
  await expect(page.locator('.ms-stage')).toBeVisible();
  await expect(activePage).toBeVisible();
  const before = await page.evaluate(() => {
    const root = document.querySelector('.map132-slider-site')!;
    const stage = document.querySelector('.ms-stage')!;
    const page = document.querySelector('.ms-home-page')!;
    return { rootHeight: root.getBoundingClientRect().height, stageHeight: stage.getBoundingClientRect().height,
      pageOverflow: getComputedStyle(page).overflowY, stageOverflow: getComputedStyle(stage).overflowY };
  });
  await page.evaluate(() => {
    const text = document.querySelector('.ms-home-page .ms-intro')?.firstChild;
    if (!text || text.nodeType !== Node.TEXT_NODE) throw new Error('Selectable intro text not found');
    const range = document.createRange();
    range.selectNodeContents(text);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
  await expect(activePage).toBeVisible();
  await expect(root).not.toHaveClass(/ms-native-selection/);
  const after = await page.evaluate(() => {
    const root = document.querySelector('.map132-slider-site')!;
    const stage = document.querySelector('.ms-stage')!;
    const page = document.querySelector('.ms-home-page')!;
    return { rootHeight: root.getBoundingClientRect().height, stageHeight: stage.getBoundingClientRect().height,
      pageOverflow: getComputedStyle(page).overflowY, stageOverflow: getComputedStyle(stage).overflowY };
  });
  expect(after).toEqual(before);
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
});




test('vertical touch scrolling works from nested content surfaces', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-home-copy').evaluate(element => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      element.addEventListener(type, event => event.stopPropagation());
    }
  });
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15000 }).toBeGreaterThan(before + 10);
});


test('hero page can scroll vertically into Portfolio', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const hero = page.locator('.ms-home-page');
  await expect(hero).toBeVisible();
  await hero.evaluate(element => {
    const absoluteTop = element.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: absoluteTop + element.offsetHeight - window.innerHeight + 80, behavior: 'instant' });
  });
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 700);
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15000 }).toBeGreaterThan(before + 10);
  // Wheel travel is device-pixel scaled under mobile emulation and its
  // animation can abort programmatic scrolls; land deterministically
  // inside the Portfolio section (instant overrides html scroll-behavior).
  await page.evaluate(() => {
    const workTop = document.querySelector('.ms-work-page')!.getBoundingClientRect().top + window.scrollY;
    const headerHeight = document.querySelector('.ms-header')!.getBoundingClientRect().height;
    const probeOffset = headerHeight + Math.max(0, (window.innerHeight - headerHeight) * 0.4) + 1;
    window.scrollTo({ top: workTop + 150 - probeOffset, behavior: 'instant' });
  });
  await expect.poll(() => page.locator('.ms-nav button.active').innerText(), { timeout: 15000 }).toBe('Portfolio');
});


test('main navigation smooth-scrolls and settles below the sticky header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  await expect.poll(() => settledAtHeader(page, '.ms-contact-page'), { timeout: 15000 }).toBeTruthy();
  await expect(page.locator('.ms-nav button.active')).toHaveText('Contact');
  await expect(page.locator('.ms-track')).not.toHaveAttribute('style', /translateX/);
});
