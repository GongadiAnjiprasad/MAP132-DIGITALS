import { test, expect } from '@playwright/test';

function silentWav() {
  const sampleRate = 8000;
  const samples = 800;
  const data = Buffer.alloc(samples * 2);
  const wav = Buffer.alloc(44 + data.length);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + data.length, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(data.length, 40);
  data.copy(wav, 44);
  return wav;
}

test('Trailer Studio loads cleanly and remains within the device viewport', async ({ page }) => {
  const externalRequests = [];
  page.on('request', request => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:5173/') && !url.startsWith('blob:') && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
  });

  await page.goto('/trailer-studio-preview.html');
  await expect(page).toHaveTitle(/MAP132.*Premium Cinematic Trailer Studio Preview/);
  await expect(page.locator('#canvas')).toBeVisible();
  await expect(page.locator('#status')).toContainText('Ready');
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    canvas: document.querySelector('#canvas').getBoundingClientRect().width,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.canvas).toBeLessThanOrEqual(dimensions.viewport);
  expect(externalRequests).toEqual([]);
});

test('all four visual directions and editable Telugu composition controls update the preview', async ({ page }) => {
  await page.goto('/trailer-studio-preview.html');
  const canvas = page.locator('#canvas');
  const initial = await canvas.evaluate(node => node.toDataURL('image/png'));

  for (const [label, look] of [
    ['Royal Gold', 'royal'],
    ['Mass Action', 'mass'],
    ['Romantic Ember', 'romance'],
    ['Heritage Epic', 'heritage'],
  ]) {
    await page.locator('[data-look="' + look + '"]').click();
    await expect(page.locator('[data-look="' + look + '"]')).toHaveClass(/active/);
    await expect(page.locator('#status')).toContainText(label);
  }

  await page.locator('#titleText').fill('తెలుగు సినిమా ప్రేమ');
  await page.locator('#subtitleText').fill('ప్రతి క్షణం ఒక జ్ఞాపకం');
  await page.locator('#creditText').fill('MAP132 DIGITALS');
  const edited = await canvas.evaluate(node => node.toDataURL('image/png'));
  expect(edited).not.toBe(initial);

  await page.locator('#exposure').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '20');
  await page.locator('#contrast').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '130');
  await page.locator('#saturation').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '145');
  await page.locator('#warmth').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '25');
  await page.locator('#vignette').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '70');
  await page.locator('#scale').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }, '120');
  await expect(page.locator('#exposureValue')).toHaveText('20');
  await expect(page.locator('#scaleValue')).toHaveText('120%');

  await page.locator('[data-layer="title"]').click();
  await expect(page.locator('[data-layer="title"]')).toHaveText('OFF');
  await page.locator('[data-layer="title"]').click();
  await expect(page.locator('[data-layer="title"]')).toHaveText('ON');
});

test('local photo and audio files preview without network upload', async ({ page }) => {
  const externalRequests = [];
  page.on('request', request => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:5173/') && !url.startsWith('blob:') && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
  });
  await page.goto('/trailer-studio-preview.html');

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#d8a95e"/></svg>');
  await page.locator('#photos').setInputFiles({
    name: 'local-photo.svg',
    mimeType: 'image/svg+xml',
    buffer: svg,
  });
  await expect(page.locator('#status')).toContainText('1 local photo(s) selected');

  await page.locator('#audioFile').setInputFiles({
    name: 'local-preview.wav',
    mimeType: 'audio/wav',
    buffer: silentWav(),
  });
  await expect(page.locator('#audio')).toHaveAttribute('src', /^blob:/);
  await expect(page.locator('#status')).toContainText('Local audio loaded for listening preview');
  expect(externalRequests).toEqual([]);
});

test('scene navigation, motion preview, stop and PNG export work', async ({ page }) => {
  await page.goto('/trailer-studio-preview.html');

  await page.locator('[data-scene="1"]').click();
  await expect(page.locator('[data-scene="1"]')).toHaveClass(/active/);
  await expect(page.locator('#timecode')).toContainText('04');

  await page.locator('#scrub').evaluate(el => { el.value = '8'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('[data-scene="2"]')).toHaveClass(/active/);
  await expect(page.locator('#timecode')).toContainText('08');

  await page.locator('#play').click();
  await expect(page.locator('#status')).toContainText('Playing 12-second motion concept');
  await page.locator('#stop').click();
  await expect(page.locator('#status')).toHaveText('Preview stopped.');

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('MAP132-cinematic-frame.png');
});
