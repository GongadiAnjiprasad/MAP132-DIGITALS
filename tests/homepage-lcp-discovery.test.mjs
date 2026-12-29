import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, home, css] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/HomeSlider.css', import.meta.url), 'utf8'),
]);

const heroUrl = 'photo-1781127445209-f02336fa36a0';

test('homepage hero does not preload external imagery; only the local LCP poster may preload', () => {
  // Measured (mobile Lighthouse): the showreel poster is the LCP element but was
  // discovered only after React rendered, costing seconds. Preloading that one
  // local poster is allowed; external/stock image preloads remain forbidden.
  const imagePreloads = html.match(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/gi) || [];
  assert.ok(imagePreloads.every(tag => tag.includes('href="/posters/')), 'image preloads limited to local posters');
  assert.ok(!html.includes('images.unsplash.com'));
  assert.ok(!home.includes('ms-home-background'));
  assert.ok(!home.includes(heroUrl));
});

test('Home hero is rendered with a local CSS gradient instead of image and overlay layers', () => {
  const critical = html.split('<style id="map132-critical-css">')[1]?.split('</style>')[0] ?? '';
  assert.ok(!critical.includes('ms-home-background'));
  assert.ok(!critical.includes('ms-home-background-overlay'));
  assert.ok(!css.includes('ms-home-background'));
  const imageFreeStart = css.indexOf('/* Image-free Home hero:');
  const imageFreeEnd = css.indexOf('/* Desktop CLS guard:', imageFreeStart);
  const imageFreeSection = css.slice(imageFreeStart, imageFreeEnd < 0 ? undefined : imageFreeEnd);
  assert.ok(imageFreeSection.includes('.ms-home-page[data-active="true"]'));
  assert.match(imageFreeSection, /background:[\s\S]*?radial-gradient/);
  assert.doesNotMatch(imageFreeSection, /url\(/);
});

test('first service tile poster does not compete with the LCP image at high priority', () => {
  assert.match(home, /fetchPriority="low"/);
});


test('initial SEO fallback and React app share a stable viewport-sized root', () => {
  const critical = html.split('<style id="map132-critical-css">')[1]?.split('</style>')[0] ?? '';
  assert.ok(critical.includes('#root{position:relative;min-height:100svh}'));
  assert.ok(html.includes('.seo-fallback{position:absolute;inset:0;width:100%;height:100%;max-width:1080px;overflow:auto'));
  assert.ok(critical.includes('.ms-track{display:flex;flex-direction:column;width:100%}'));
  assert.ok(!critical.includes('#root{min-height:100%'));
});


test('desktop shell uses fixed header, stage flex space, and fixed controls/footer without changing mobile rules', () => {
  const desktopGuard = css.split('/* Desktop CLS guard:')[1] ?? '';
  assert.ok(desktopGuard.includes('@media (min-width: 761px)'));
  assert.match(desktopGuard, /\.map132-slider-site > \.ms-header\s*\{[^}]*flex:\s*0 0 76px;[^}]*height:\s*76px;/s);
  assert.match(desktopGuard, /\.map132-slider-site > \.ms-stage\s*\{[^}]*flex:\s*1 1 0;[^}]*min-height:\s*0;/s);
  assert.match(desktopGuard, /\.map132-slider-site > \.ms-controls\s*\{[^}]*flex:\s*0 0 58px;/s);
  assert.match(desktopGuard, /\.map132-slider-site > \.ms-footer\s*\{[^}]*flex:\s*0 0 34px;/s);
  assert.ok(!desktopGuard.includes('@media (max-width: 760px)'));
});
