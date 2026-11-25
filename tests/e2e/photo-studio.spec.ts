import { test, expect } from '@playwright/test';

test('Photo Studio supports category selection and editable live canvas', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await expect(page.getByRole('heading', { name: 'Photo & Poster Studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Birthday', exact: true }).click();
  const birthdayTemplate = page.getByRole('button', { name: 'Birthday Celebration' });
  await expect(birthdayTemplate).toBeVisible();
  await birthdayTemplate.click();
  await page.getByLabel('MAIN TEXT · TELUGU / ENGLISH').fill('శుభాకాంక్షలు MAP132');
  await expect(page.locator('#art')).toHaveAttribute('width', '1600');
  await expect(page.locator('#templateName')).toContainText('Birthday Celebration');
});

test('Photo Studio switches to passport sheet setup and reports missing photo', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await page.getByRole('button', { name: 'Passport Photo & Print Sheet' }).click();
  await expect(page.getByRole('heading', { name: 'Passport photo setup' })).toBeVisible();
  await page.getByRole('button', { name: 'Prepare print sheet' }).click();
  await expect(page.locator('#passportStatus')).toContainText('Upload a photo first');
});


test('Photo Studio loads multiple local photos for heart collage and memory mosaic templates', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await page.getByRole('button', { name: 'Birthday', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Heart Photo Collage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Memory Mosaic' })).toBeVisible();
  await page.getByRole('button', { name: 'Heart Photo Collage' }).click();
  await page.locator('#photoSet').setInputFiles([
    { name: 'one.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#d36"/></svg>') },
    { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#36d"/></svg>') },
    { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#3a6"/></svg>') }
  ]);
  await expect(page.locator('#photoCount')).toContainText('3 photos ready');
  await expect(page.locator('#designStatus')).toContainText('3 photos added locally');
  await page.getByRole('button', { name: 'Memory Mosaic' }).click();
  await expect(page.locator('#templateName')).toContainText('Memory Mosaic');
});

test('Photo Studio offers layered Photoshop PSD export alongside PNG', async ({ page }) => {
  await page.goto('/photo-studio.html');
  await expect(page.getByRole('button', { name: 'Download layered PSD' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export PNG' })).toBeVisible();
});

test('Photo Studio builds a layered PSD download with separate typography and artwork layers', async ({ page }) => {
  await page.route(/^https:\/\/esm\.sh\/ag-psd@34\.2\.3\?bundle$/, route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: 'export function writePsd(psd){window.__psdDoc=psd;return new Uint8Array([56,66,80,83]).buffer;}'
  }));
  await page.goto('/photo-studio.html');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download layered PSD' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('MAP132-cinema.psd');
  await expect(page.locator('#designStatus')).toContainText('Layered PSD exported');
  const layers = await page.evaluate(() => (window as any).__psdDoc.children.map((layer: any) => layer.name));
  expect(layers).toContain('Headline · editable pixels');
  expect(layers).toContain('Subtitle · editable pixels');
  expect(layers).toContain('Decorative graphics · raster layer');
  expect(layers).toContain('Background · gradient');
});

test('Photo Studio supports direct canvas dragging and layer transform controls on touch and desktop', async ({ page }, testInfo) => {
  await page.goto('/photo-studio.html');
  await expect(page.locator('#layerList')).toContainText('Headline');
  await expect(page.locator('#undoEdit')).toBeVisible();
  await expect(page.locator('#rotateLeft')).toBeVisible();
  const canvas = page.locator('#art');
  // On the stacked mobile layout the canvas may be below the viewport.
  // CDP touch coordinates are viewport-relative, so scroll it into view first.
  await canvas.scrollIntoViewIfNeeded();
  const before = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const rect = await canvas.boundingBox();
  if (!rect) throw new Error('Canvas is not visible');
  // Start inside the visible headline bounds, away from the resize handle.
  // Use real Chromium touch input on the mobile project instead of mouse input
  // against an iPhone-emulated page; keep desktop coverage on the mouse path.
  const start = { x: rect.x + rect.width * 0.18, y: rect.y + rect.height * 0.405 };
  const end = { x: rect.x + rect.width * 0.24, y: rect.y + rect.height * 0.345 };
  if (testInfo.project.name === 'mobile-chromium') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: start.x, y: start.y, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: end.x, y: end.y, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await page.mouse.up();
  }
  const after = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  expect(after).not.toBe(before);
  await page.getByRole('button', { name: 'Text forward' }).click();
  await page.getByRole('button', { name: '↶ Rotate' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
});
