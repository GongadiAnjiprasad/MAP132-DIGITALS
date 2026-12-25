import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'small-phone-320', width: 320, height: 640 },
  { name: 'phone-360', width: 360, height: 800 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'large-phone-430', width: 430, height: 932 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'android-desktop-mode-980-portrait', width: 980, height: 1740 },
  { name: 'android-desktop-mode-980-short', width: 980, height: 800 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-desktop-1920', width: 1920, height: 1080 },
];

for (const viewport of viewports) {
  test(`layout and Contact journey fit ${viewport.name} (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await expect(page.locator('.ms-stage')).toBeVisible();

    const homeMetrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      homeColumns: getComputedStyle(document.querySelector('.ms-home-page')!).gridTemplateColumns,
      overflowers: Array.from(document.body.querySelectorAll('*')).flatMap(element => {
        const rect = element.getBoundingClientRect();
        const over = Math.max(rect.right - window.innerWidth, -rect.left);
        if (over <= 1 || rect.width === 0) return [];
        const label = element.tagName.toLowerCase() + (typeof element.className === 'string' && element.className.trim() ? '.' + element.className.trim().split(/\s+/).join('.') : '');
        return [{ label, over: Math.round(over), right: Math.round(rect.right), left: Math.round(rect.left) }];
      }).sort((a, b) => b.over - a.over).slice(0, 6),
    }));
    expect(homeMetrics.document, `horizontal overflow on Home: ${JSON.stringify(homeMetrics)}`)
      .toBeLessThanOrEqual(viewport.width + 2);
    expect(homeMetrics.body, `body overflow on Home: ${JSON.stringify(homeMetrics)}`)
      .toBeLessThanOrEqual(viewport.width + 2);
    if (viewport.width > 760 && viewport.width < 900) {
      expect(homeMetrics.homeColumns.trim().split(/\s+/), `tablet/desktop-mode Home should use one column: ${JSON.stringify(homeMetrics)}`)
        .toHaveLength(1);
    }

    const contactButton = page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true });
    await expect(contactButton).toBeVisible();
    await contactButton.click();
    await expect(page.locator('.ms-film-enquiry form')).toBeVisible();

    const contactMetrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      overflowers: Array.from(document.body.querySelectorAll('*')).flatMap(element => {
        const rect = element.getBoundingClientRect();
        const over = Math.max(rect.right - window.innerWidth, -rect.left);
        if (over <= 1 || rect.width === 0) return [];
        const label = element.tagName.toLowerCase() + (typeof element.className === 'string' && element.className.trim() ? '.' + element.className.trim().split(/\s+/).join('.') : '');
        return [{ label, over: Math.round(over), right: Math.round(rect.right), left: Math.round(rect.left) }];
      }).sort((a, b) => b.over - a.over).slice(0, 6),
    }));
    expect(contactMetrics.document, `horizontal overflow on Contact: ${JSON.stringify(contactMetrics)}`)
      .toBeLessThanOrEqual(viewport.width + 2);
    expect(contactMetrics.body, `body overflow on Contact: ${JSON.stringify(contactMetrics)}`)
      .toBeLessThanOrEqual(viewport.width + 2);

    await expect(page.locator(".ms-film-enquiry form").locator("input[name='name']")).toBeVisible();
    await expect(page.locator('.ms-film-enquiry form').getByRole('button', { name: 'Submit Enquiry' })).toBeVisible();
  });
}


test('Android desktop-site viewport keeps content top-led, readable and balanced', async ({ page }) => {
  for (const height of [1740, 800]) {
    await page.setViewportSize({ width: 980, height });
    await page.goto('/');
    const home = await page.locator('.ms-home-page').evaluate(element => {
      const page = element as HTMLElement;
      const heading = page.querySelector('.ms-home-copy h1')!;
      const intro = page.querySelector('.ms-intro')!;
      const style = getComputedStyle(page);
      return {
        columns: style.gridTemplateColumns.trim().split(/\s+/).length,
        alignContent: style.alignContent,
        headingSize: parseFloat(getComputedStyle(heading).fontSize),
        introSize: parseFloat(getComputedStyle(intro).fontSize),
      };
    });
    expect(home.columns, 'desktop-site Home should retain a balanced two-column composition: ' + JSON.stringify(home)).toBe(2);
    expect(home.alignContent, 'desktop-site Home alignContent: ' + JSON.stringify(home)).toBe('start');
    const viewportFill = await page.evaluate(() => {
      const shell = document.querySelector('.map132-slider-site') as HTMLElement;
      const header = document.querySelector('.ms-header') as HTMLElement;
      const controls = document.querySelector('.ms-controls') as HTMLElement;
      return {
        shellHeight: shell.getBoundingClientRect().height,
        headerHeight: header.offsetHeight,
        controlsHeight: controls.offsetHeight,
        documentHeight: document.documentElement.scrollHeight,
        activePageHeight: (document.querySelector('.ms-page') as HTMLElement).getBoundingClientRect().height,
      };
    });
    expect(viewportFill.shellHeight, 'vertical shell should extend beyond one viewport for scrolling').toBeGreaterThan(height);
    expect(viewportFill.documentHeight).toBeGreaterThan(height);
    expect(viewportFill.controlsHeight, 'slider controls are hidden in the vertical layout').toBe(0);
    expect(viewportFill.headerHeight).toBeGreaterThan(0);
    expect(viewportFill.activePageHeight).toBeGreaterThan(0);
    expect(home.headingSize).toBeGreaterThanOrEqual(48);
    expect(home.introSize).toBeGreaterThanOrEqual(14);

    for (const selector of ['.ms-work-page', '.ms-services-page', '.ms-studio-page']) {
      const layout = await page.locator(selector).evaluate(element => ({
        display: getComputedStyle(element).display,
        alignContent: getComputedStyle(element).alignContent,
      }));
      expect(layout.display, selector + ': ' + JSON.stringify(layout)).not.toBe('flex');
      expect(layout.alignContent, selector + ': ' + JSON.stringify(layout)).toBe('start');
    }
  }
});



test('shared gold outer frame is absent while the document scrolls vertically', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.ms-stage')).toBeVisible();

  const stage = page.locator('.ms-stage');
  const frameStyle = await stage.evaluate(element => {
    const style = getComputedStyle(element, '::before');
    return { content: style.content, display: style.display, borderStyle: style.borderTopStyle };
  });
  expect(frameStyle.content).toBe('none');
  expect(frameStyle.display).toBe('none');

  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  const contactPage = page.locator('.ms-contact-page');
  await expect(contactPage).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? 76;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return document.querySelector('.ms-contact-page')!.getBoundingClientRect().top <= headerHeight + 8 || window.scrollY >= maxScroll - 1;
  }), { timeout: 15000 }).toBeTruthy();
  const pageHeight = await contactPage.evaluate(element => (element as HTMLElement).getBoundingClientRect().height);
  expect(pageHeight).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});


test('desktop-site vertical page scrolls at document level below the sticky header', async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 800 });
  await page.goto('/');
  await expect(page.locator('.map132-slider-site')).toBeVisible();
  await expect(page.locator('.ms-stage')).toBeVisible();
  await expect(page.locator('.ms-header')).toHaveCSS('position', 'sticky');

  const before = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100);

  await page.locator('.ms-nav').getByRole('button', { name: 'Contact', exact: true }).click();
  await expect(page.locator('.ms-film-enquiry form')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? 76;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.abs(document.querySelector('.ms-contact-page')!.getBoundingClientRect().top - headerHeight) <= 8 || window.scrollY >= maxScroll - 1;
  }), { timeout: 15000 }).toBeTruthy();
});
