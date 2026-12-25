import { test, expect } from '@playwright/test';

const categories = [
  'Cinematic Films',
  'Wedding & Events',
  'Brand Promotions',
  'AI Video Creation',
  'Reels & Shorts',
  'YouTube Videos',
];

test('Portfolio starts with all published projects and keeps category tabs visible', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  const tabs = page.getByRole('group', { name: 'Choose a project category' });
  await expect(tabs).toBeVisible();
  await expect(page.locator('.ms-work-results-heading h3')).toHaveText('All Projects');
  await expect(page.locator('.ms-work-prompt')).toHaveCount(0);
  for (const category of categories) {
    await expect(tabs.getByRole('button', { name: new RegExp(category) })).toBeVisible();
  }
});

test('Selecting a category updates the same page and keeps all category tabs available', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  const tabs = page.getByRole('group', { name: 'Choose a project category' });
  const wedding = tabs.getByRole('button', { name: /Wedding & Events/ });
  await wedding.click();
  await expect(wedding).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ms-work-results-heading h3')).toHaveText('Wedding & Events');
  await expect(tabs).toBeVisible();
  await expect(page.locator('.ms-work-prompt')).toHaveCount(0);
  await expect(page.locator('.ms-sample-banner')).toContainText('No published projects in this category yet');
  await tabs.getByRole('button', { name: /AI Video Creation/ }).click();
  await expect(tabs.getByRole('button', { name: /AI Video Creation/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ms-work-results-heading h3')).toHaveText('AI Video Creation');
  await expect(tabs).toBeVisible();
});

test('All Projects filter returns the Portfolio to the complete published gallery', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  const allProjects = page.locator('.work-category-toolbar').getByRole('button', { name: /All projects/ });
  await allProjects.click();
  await expect(allProjects).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ms-work-results-heading h3')).toHaveText('All Projects');
  await expect(page.locator('.ms-work-prompt')).toHaveCount(0);
  const emptyState = page.locator('.ms-sample-banner');
  if (await emptyState.count()) {
    await expect(emptyState).toContainText('No published projects yet');
  } else {
    await expect(page.locator('.ms-project-grid .ms-project-card').first()).toBeVisible();
  }
});


test('Category chooser displays six tabs in a stable three-column by two-row grid without horizontal tab scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  const tabs = page.getByRole('group', { name: 'Choose a project category' });
  const buttons = tabs.getByRole('button');
  await expect(buttons).toHaveCount(6);
  const boxes = await buttons.evaluateAll(elements => elements.map(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }));
  expect(boxes[0].y).toBeCloseTo(boxes[1].y, 0);
  expect(boxes[1].y).toBeCloseTo(boxes[2].y, 0);
  expect(boxes[3].y).toBeGreaterThan(boxes[0].y);
  expect(boxes[3].y).toBeCloseTo(boxes[4].y, 0);
  expect(boxes[4].y).toBeCloseTo(boxes[5].y, 0);
  expect(boxes[0].x).toBeLessThan(boxes[1].x);
  expect(boxes[1].x).toBeLessThan(boxes[2].x);
  expect(await tabs.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
});


test('Portfolio category controls remain sticky while scrolling project content', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();
  const sticky = page.locator('.ms-work-category-sticky');
  await expect(sticky).toBeVisible();
  await expect(sticky).toHaveCSS('position', 'sticky');
  await expect(sticky).toHaveCSS('margin-bottom', '0px');
  await expect(sticky.locator('.work-category-tabs button')).toHaveCount(6);
});

test('main navigation shows the current section with a pill active state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const tabs = page.locator('.ms-nav button');
  await expect(tabs).toHaveCount(5);
  await expect(tabs.nth(0)).toContainText('Home');
  await expect(tabs.nth(0)).toHaveAttribute('aria-current', 'page');
  const shape = await tabs.nth(0).evaluate(element => {
    const style = getComputedStyle(element);
    return { radius: style.borderRadius, backgroundImage: style.backgroundImage };
  });
  expect(shape.radius).toBe('999px');
  expect(shape.backgroundImage).not.toBe('none');
});

test('Portfolio sticky category surface stays above video cards at grid gutters during scroll-up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?video-fit-demo=1');
  await page.locator('.ms-nav').getByRole('button', { name: 'Portfolio', exact: true }).click();

  const pageScroller = page.locator('.ms-work-page');
  const sticky = page.locator('.ms-work-category-sticky');
  const grid = page.locator('.ms-project-grid');
  await expect(sticky).toBeVisible();
  // Portfolio paginates the 10 demo fixtures; six cards are rendered on the first page.
  await expect(grid.locator('.ms-project-card')).toHaveCount(6);

  const style = await sticky.evaluate(element => {
    const computed = getComputedStyle(element);
    return {
      zIndex: computed.zIndex,
      backgroundColor: computed.backgroundColor,
      backdropFilter: computed.backdropFilter,
    };
  });
  expect(style.zIndex).toBe('1000');
  expect(style.backgroundColor).toBe('rgb(9, 11, 16)');
  expect(style.backdropFilter).toBe('none');

  const gutterHit = await pageScroller.evaluate(scroller => {
    const stickyElement = scroller.querySelector('.ms-work-category-sticky');
    const gridElement = scroller.querySelector('.ms-project-grid');
    const cards = gridElement?.querySelectorAll('.ms-project-card');
    if (!stickyElement || !gridElement || !cards || cards.length < 2) return false;

    // Cancel any in-flight smooth scroll from the nav click, then position
    // the grid deterministically relative to the stuck category bar.
    const gridAbsoluteTop = gridElement.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: gridAbsoluteTop, behavior: 'instant' as ScrollBehavior });
    const stickyRect = stickyElement.getBoundingClientRect();
    const gridRect = gridElement.getBoundingClientRect();
    const targetGridTop = stickyRect.bottom - 32;
    window.scrollBy({ top: gridRect.top - targetGridTop, behavior: 'instant' as ScrollBehavior });

    const nextStickyRect = stickyElement.getBoundingClientRect();
    const first = cards[0].getBoundingClientRect();
    const second = cards[1].getBoundingClientRect();
    const x = (first.right + second.left) / 2;
    const y = nextStickyRect.bottom - 16;
    const hit = document.elementFromPoint(x, y);
    return Boolean(hit && (hit === stickyElement || stickyElement.contains(hit)));
  });
  expect(gutterHit).toBeTruthy();
});
