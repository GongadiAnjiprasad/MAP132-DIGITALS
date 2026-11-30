import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const slider = await readFile(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const worker = await readFile(new URL('../worker/index.ts', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const festival = await readFile(new URL('../src/modules/seasonal/IndianFestivalAtmosphere.tsx', import.meta.url), 'utf8');

const officialLogo = '/resources/Logo.png';

test('admin dashboard exposes a dedicated website logo manager with preview, remove and replacement', () => {
  assert.match(app, /'logo'\|/);
  assert.match(app, /Website Logo/);
  assert.match(app, /logoPreview \|\| content\.logoUrl/);
  assert.match(app, /Remove website logo/);
  assert.match(app, /logoHidden:true/);
  assert.match(app, /logoHidden:false/);
});

test('logo uploads are restricted to authenticated admin sessions and supported image formats', () => {
  assert.match(worker, /if\(!await validSession\(req,env\)\)/);
  assert.match(worker, /\/api\/admin\/upload-logo/);
  assert.match(worker, /image\/png','image\/jpeg','image\/webp/);
  assert.match(worker, /5\*1024\*1024/);
  assert.match(worker, /portfolio\/logos\//);
  assert.match(worker, /MAP132_KV!\.put\(key,bytes,\{metadata:\{contentType\}\}\)/);
  assert.match(worker, /getWithMetadata\(key,\{type:'arrayBuffer'\}\)/);
  assert.match(worker, /validPng/);
  assert.match(worker, /validJpeg/);
  assert.match(worker, /validWebp/);
});

test('public portfolio API resolves uploaded logos and preserves an explicit hidden state', () => {
  assert.match(worker, /content\.logoUrl=content\.logoHidden\?'':content\.logoPath\?/);
  assert.match(worker, /logoHidden:stored\.logoHidden===true/);
  assert.match(worker, /Invalid logo visibility setting/);
  assert.match(worker, /portfolio\/logos\//);
  assert.match(worker, /resources\/Logo\.webp/);
  assert.ok(app.includes("const DEFAULT_BRAND_LOGO = '/resources/Logo.webp'"));
});

test('the public header is text-only and feedback drawer and seal no longer render image logos', () => {
  assert.ok(slider.includes("content.logoUrl === '/resources/Logo.png' ? '/resources/Logo.webp'"));
  assert.match(app, /FeedbackWidget\(\{ logoUrl = DEFAULT_BRAND_LOGO \}/);
  assert.ok(app.includes('logoUrl={publicLogoUrl}'));
  assert.ok(app.includes('configuredLogoUrl === LEGACY_BRAND_LOGO ? DEFAULT_BRAND_LOGO : configuredLogoUrl'));
  assert.match(app, /feedback-studio-wordmark/);
  assert.match(app, /feedback-seal-wax'><b>MAP<\/b><strong>132<\/strong><small>DIGITALS<\/small>/);
  assert.doesNotMatch(app, /feedback-studio-brand[^\n]*<img/);
  assert.doesNotMatch(app, /feedback-seal-wax[^\n]*<img/);
  assert.match(festival, /if \(!logoUrl\) return null/);
  assert.ok(app.includes(officialLogo));
});

test('the optimized public logo is used for browser icons and social metadata', () => {
  assert.match(app, /const absoluteLogo=logoUrl\?new URL\(logoUrl,window\.location\.origin\)\.href/);
  assert.match(app, /favicon\.href='\/resources\/map132-favicon\.svg'/);
  assert.match(app, /favicon\.type='image\/svg\+xml'/);
  assert.match(app, /if\(hidden\)\{apple\?\.remove\(\);\}/);
  assert.match(app, /link\[rel=\"apple-touch-icon\"\]/);
  assert.match(app, /item\.logo=\{'@type':'ImageObject',url:absoluteLogo\}/);
  assert.match(html, /rel="icon" type="image\/svg\+xml" href="\/resources\/map132-favicon\.svg"/);
  assert.doesNotMatch(html, /og:image/);
  assert.doesNotMatch(html, /twitter:image/);
});
