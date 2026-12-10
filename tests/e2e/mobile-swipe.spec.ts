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
test('mobile horizontal swipe advances the main portfolio page', async ({ page }) => {
  await page.goto('/');
  const track = page.locator('.ms-track');
  await expect(page.locator('.ms-stage')).toBeVisible();

  await dispatchTouchSwipe(page, '.ms-home-copy', 'left');

  await expect(page.locator('.ms-track')).toHaveAttribute('style', /translateX\(-100%\)/);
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

test('Contact-to-Studio thumb swipe follows the finger and settles smoothly on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const track = page.locator('.ms-track');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(-400%\)/);
  await page.waitForTimeout(500);

  await dispatchTouchSwipe(page, '.ms-contact-copy h2', 'right');

  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(-300%\)/);
  await expect(page.locator('.ms-nav button.active')).toHaveText('Studio');
  await expect.poll(() => track.evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0.42s');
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
  const currentUrl = page.url();
  const requestPromise = page.waitForRequest(request => request.url().endsWith('/api/enquiries') && request.method() === 'POST');
  const popupPromise = page.waitForEvent('popup', { timeout: 800 }).catch(() => null);
  await form.getByRole('button', { name: 'Submit Enquiry' }).click();
  await requestPromise;
  await expect(page.locator('.ms-enquiry-success h3')).toHaveText('Enquiry received.');
  expect(page.url()).toBe(currentUrl);
  expect(await popupPromise).toBeNull();
});

test('page 5 enquiry panel scrolls vertically with a finger without changing pages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  const contactPage = page.locator('.ms-page').nth(4);
  const enquiry = page.locator('.ms-film-enquiry');
  await enquiry.scrollIntoViewIfNeeded();
  const metrics = await contactPage.evaluate(el => ({
    scrollTop: el.scrollTop,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
    panelHeight: el.querySelector('.ms-film-enquiry')?.getBoundingClientRect().height,
    panelTop: el.querySelector('.ms-film-enquiry')?.getBoundingClientRect().top,
  }));
  console.log('PAGE5_ENQUIRY_SCROLL_METRICS', JSON.stringify(metrics));
  const before = metrics.scrollTop;
  // Start inside the visible enquiry heading; the full panel extends below the viewport.
  await dispatchTouchSwipe(page, '.ms-film-enquiry-heading', 'up');
  await expect.poll(() => contactPage.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 10);
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /transform:\s*translateX\(-400%\)/);
});


test('swiping updates a clearly selected page in both navigation indicators', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const headerActive = page.locator('.ms-nav button.active');
  const pagerActive = page.locator('.ms-pagination button.active');

  await expect(headerActive).toHaveText('Home');
  await expect(headerActive).toHaveAttribute('aria-current', 'page');
  await expect(pagerActive).toContainText('1');

  await dispatchTouchSwipe(page, '.ms-home-copy', 'left');

  await expect(page.locator('.ms-nav button.active')).toHaveText('Portfolio');
  await expect(page.locator('.ms-nav button.active')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.ms-pagination button.active')).toContainText('2');
  await page.waitForTimeout(750);

  // Advancing to the final page must bring its selected header label into view
  // by scrolling only the horizontal navigation container, not the page itself.
  const contactButton = page.locator('.ms-nav button.active');
  await dispatchTouchSwipe(page, '.ms-work-page .ms-page-heading', 'left');
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /transform:\s*translateX\(-200%\)/);
  await page.waitForTimeout(750);
  await dispatchTouchSwipe(page, '.ms-services-page .ms-page-heading', 'left');
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /transform:\s*translateX\(-300%\)/);
  await page.waitForTimeout(750);
  await dispatchTouchSwipe(page, '.ms-studio-page .ms-page-heading', 'left');
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /transform:\s*translateX\(-400%\)/);
  await expect(contactButton).toHaveText('Contact');
  await expect.poll(() => page.locator('.ms-nav').evaluate(nav => {
    const button = nav.querySelector<HTMLElement>('button.active');
    if (!button) return false;
    const navRect = nav.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const fullyVisible = buttonRect.left >= navRect.left && buttonRect.right <= navRect.right;
    const navCenter = navRect.left + navRect.width / 2;
    const buttonCenter = buttonRect.left + buttonRect.width / 2;
    return fullyVisible && Math.abs(buttonCenter - navCenter) <= 24;
  })).toBe(true);

  const styles = await page.evaluate(() => {
    const header = document.querySelector<HTMLElement>('.ms-nav button.active');
    const pager = document.querySelector<HTMLElement>('.ms-pagination button.active');
    if (!header || !pager) throw new Error('Active page indicators are missing');
    return {
      headerBackground: getComputedStyle(header).backgroundImage,
      headerBorder: getComputedStyle(header).borderTopColor,
      pagerBackground: getComputedStyle(pager).backgroundImage,
    };
  });
  expect(styles.headerBackground).not.toBe('none');
  expect(styles.pagerBackground).not.toBe('none');
  // The active pager animates its text colour; wait for the transition to finish.
  await expect.poll(() => page.locator('.ms-pagination button.active').evaluate(
    element => getComputedStyle(element).color,
  )).toBe('rgb(23, 19, 13)');
});

test('Explore category tabs allow horizontal page swipe while category taps still work', async ({ page }) => {
  await page.goto('/');
  const track = page.locator('.ms-track');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  // Wait for the page-track transition to settle before measuring and dispatching touch coordinates.
  await page.waitForTimeout(750);
  const firstCategory = page.locator('.work-category-tab').first();
  await expect(firstCategory).toBeVisible();

  // A finger swipe that begins directly on an Explore category chip must still navigate pages.
  await dispatchTouchSwipe(page, '.work-category-tab:first-child', 'left');
  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(-200%\)/);

  // Returning and tapping the same chip must continue to select the category normally.
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  // Wait until the slider has returned to Portfolio before tapping a control
  // inside the transitioning page; otherwise the click can land mid-transition.
  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(-100%\)/);
  await page.waitForTimeout(750);
  await firstCategory.click();
  await expect(firstCategory).toHaveAttribute('aria-pressed', 'true');
});


test('page swipe navigates from anywhere inside the live feedback feed', async ({ page }) => {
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
  const track = page.locator('.ms-track');
  await feed.scrollIntoViewIfNeeded();
  await expect(feed.getByRole('button', { name: 'Video Editing Service' })).toHaveAttribute('aria-pressed', 'true');

  // The feedback feed is a normal page surface; a horizontal drag here navigates pages.
  await dispatchTouchSwipe(page, '.ms-home-review-feed', 'left');
  await expect(page.locator('.ms-nav button.active')).toHaveText('Portfolio');

  // Category tabs remain tap controls and do not hijack the page swipe.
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
  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-one');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('01 / 02');

  await dispatchTouchSwipe(page, '.ms-service-tile[data-service-theme="cinematic"]', 'left');
  console.log('HERO_TILE_SWIPE_DEBUG', await tile.getAttribute('data-hero-swipe-debug'), await tile.evaluate(el => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) as HTMLElement | null; return { tag: hit?.tagName, className: hit?.className, insideTile: !!hit?.closest('.ms-service-tile'), tileRect: {x:r.x,y:r.y,width:r.width,height:r.height} }; }));

  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-two');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('02 / 02');
  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(0%\)/);
  await expect(page.locator('.ms-preview-dialog')).toHaveCount(0);

  await dispatchTouchSwipe(page, '.ms-service-tile[data-service-theme="cinematic"]', 'right');
  await expect(tile.locator('img')).toHaveAttribute('src', '/api/portfolio/poster/drive-trailer-one');
  await expect(tile.locator('.ms-service-tile-count')).toHaveText('01 / 02');
  await expect(track).toHaveAttribute('style', /transform:\s*translateX\(0%\)/);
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
  expect(activeStyles.backgroundImage).not.toBe('none');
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



test('page swipe is detected anywhere even when nested content stops pointer bubbling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const track = page.locator('.ms-track');
  await page.locator('.ms-home-copy').evaluate(element => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      element.addEventListener(type, event => event.stopPropagation());
    }
  });

  await dispatchTouchSwipe(page, '.ms-home-copy', 'left');

  await expect(track).toHaveAttribute('style', /translateX\(-100%\)/);
  await expect(page.locator('.ms-nav button.active')).toHaveText('Portfolio');
});


test('hero page can swipe to Portfolio after scrolling to the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const hero = page.locator('.ms-home-page');
  await expect(hero).toBeVisible();
  const scroll = await hero.evaluate(element => {
    element.scrollTop = element.scrollHeight;
    return { top: element.scrollTop, max: element.scrollHeight - element.clientHeight };
  });
  expect(scroll.max).toBeGreaterThan(0);
  expect(scroll.top).toBeGreaterThan(0);

  // Start the horizontal gesture on the scrolled hero page surface, not at its top.
  await dispatchTouchSwipe(page, '.ms-home-page', 'left');
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /translateX\(-100%\)/);
  await expect(page.locator('.ms-nav button.active')).toHaveText('Portfolio');
});

test('page track follows the finger before release, then settles on the next page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const target = page.locator('.ms-home-copy');
  const box = await target.boundingBox();
  if (!box) throw new Error('Home swipe surface is not visible');
  const session = await page.context().newCDPSession(page);
  const start = { x: box.x + box.width * 0.82, y: box.y + box.height * 0.55 };
  const middle = { x: start.x - 70, y: start.y };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...start }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, ...middle }] });
  await expect.poll(() => page.locator('.ms-track').evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return Math.abs(matrix.m41);
  })).toBeGreaterThan(10);
  await expect(page.locator('.ms-track')).toHaveClass(/ms-is-dragging/);
  const dragMotion = await page.locator('.ms-track').evaluate(element => {
    const style = getComputedStyle(element);
    return { transitionDuration: style.transitionDuration, willChange: style.willChange };
  });
  expect(dragMotion.transitionDuration).toBe('0s');
  expect(dragMotion.willChange).toContain('transform');
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
  await expect(page.locator('.ms-track')).toHaveAttribute('style', /translateX\(-100%\)/);
  const settleDuration = await page.locator('.ms-track').evaluate(element => getComputedStyle(element).transitionDuration);
  // Keep this assertion aligned with the 420ms mobile settle transition.
  expect(settleDuration).toBe('0.42s');
});
