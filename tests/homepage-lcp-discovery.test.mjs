import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, home, css] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/HomeSlider.css', import.meta.url), 'utf8'),
]);

const heroUrl = 'https://images.unsplash.com/photo-1781127445209-f02336fa36a0?auto=format&fit=crop&w=480&q=50';

test('homepage hero image is preloaded and matches the high-priority HTML image', () => {
  assert.match(html, /<link rel="preload" as="image"[^>]*fetchpriority="high"/i);
  assert.ok(html.includes(heroUrl.replaceAll('&', '&amp;')));
  assert.ok(home.includes(`src="${heroUrl}"`));
  assert.match(home, /className="ms-home-background"[^>]*fetchPriority="high"[^>]*decoding="async"/);
  assert.doesNotMatch(home.match(/className="ms-home-background"[^>]*>/)?.[0] ?? '', /loading="lazy"/);
});

test('critical inline CSS positions the preloaded Home LCP image before deferred stylesheets load', () => {
  const critical = html.match(/<style id="map132-critical-css">([\\s\\S]*?)<\\/style>/)?.[1] ?? '';
  assert.match(critical, /\\.map132-slider-site \\.ms-home-page>\\.ms-home-background[^}]*position:absolute/);
  assert.match(critical, /\\.map132-slider-site \\.ms-home-page>\\.ms-home-background\\.map132-slider-site/);
  assert.match(critical, /\\.ms-home-copy,.map132-slider-site \\.ms-home-showcase\\{position:relative;z-index:1\\}/);
  assert.match(critical, /object-fit:cover;object-position:center/);
});

test('homepage hero image is not requested as a CSS background', () => {
  const lcpRules = css.split('/* LCP: the Home hero photo')[1] ?? '';
  const activeHomeRules = lcpRules.match(/\.map132-slider-site(?:\[data-theme="light"\])? \.ms-home-page\[data-active="true"\][^{]*\{[^}]*\}/g) ?? [];
  assert.ok(activeHomeRules.length >= 2);
  assert.ok(activeHomeRules.every(rule => /background:\s*transparent/.test(rule)));
  assert.match(css, /\.ms-home-page > \.ms-home-background-overlay[\s\S]*?background:/);
});

test('first service tile poster does not compete with the LCP image at high priority', () => {
  assert.match(home, /fetchPriority="low"/);
});
