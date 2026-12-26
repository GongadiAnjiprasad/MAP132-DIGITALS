import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('premium 3D layer is the last style sheet and is activated from the entry point', () => {
  const main = read('../src/main.tsx');
  for (const entry of [
    "import './HomeSliderCinema.css';",
    "import './HomeSlider3D.css';",
    "import { initPremium3D } from './premium3d';",
    'initPremium3D();',
  ]) assert.ok(main.includes(entry), `${entry} should be wired in main.tsx`);

  assert.ok(
    main.indexOf("import './HomeSlider3D.css';") > main.indexOf("import './design-system.css';"),
    'the 3D layer must load after the shared design system'
  );
  assert.ok(
    main.indexOf('initPremium3D();') > main.indexOf("createRoot(document.getElementById('root')!)"),
    'the layer must start after the app renders'
  );
});

test('3D layer keeps the background dark and adds ambient depth, tilt and glass', () => {
  const css = read('../src/HomeSlider3D.css');
  assert.match(css, /\.map132-slider-site:not\(\[data-theme="light"\]\)::before/, 'gold ambient spotlight on the dark stage');
  assert.match(css, /\.map132-slider-site:not\(\[data-theme="light"\]\)::after/, 'film grain overlay');
  assert.match(css, /\.p3d-tilt\{[\s\S]*?transform:\s*perspective\(/, 'cards tilt in perspective');
  assert.match(css, /\.p3d-tilt\.is-tilting[\s\S]*?--tilt-z/, 'tilting cards lift toward the viewer');
  assert.match(css, /backdrop-filter:blur\(24px\)/, 'frosted glass header');
  assert.match(css, /--p3d-rim-strong/, 'shared gold rim token');
});

test('premium controls keep the capsule geometry and gain a 3D press', () => {
  const css = read('../src/HomeSlider3D.css');
  const primary = css.match(/data-theme="light"\]\) \.ms-primary\{([^}]*)\}/);
  assert.ok(primary, '.ms-primary must be styled by the 3D layer');
  assert.match(primary[1], /border-radius:\s*999px/, 'primary button stays a capsule');
  assert.match(css, /\.ms-primary:active:not\(:disabled\)\{[\s\S]*?scale\(\.988\)/, 'primary button presses inward');
  assert.match(css, /\.ms-primary::before/, 'gloss sweep on the primary button');
});

test('the 3D layer never repaints the locked light-theme palette', () => {
  const css = read('../src/HomeSlider3D.css');
  const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).map(match => ({
    selector: match[1].trim(),
    body: match[2],
  }));
  // elite-light-theme.spec.ts pins these surfaces; the 3D layer may only touch them in dark mode.
  const locked = ['.ms-header', '.ms-home-showcase', '.ms-preview-modal', '.ms-primary', '.ms-service-detail', '.ms-contact-panel', '.ms-theme-toggle', '.ms-arrow'];
  const offenders = rules.filter(rule =>
    locked.some(target => new RegExp(`${target.replace(/\./g, '\\.')}(?![\\w-])`).test(rule.selector)) &&
    /background:/.test(rule.body) &&
    !rule.selector.includes('[data-theme')
  );
  assert.deepEqual(offenders.map(rule => rule.selector), [], 'light-locked surfaces must stay dark-scoped');
});

test('service cards keep their ambient accent identity under the gold rim', () => {
  const css = read('../src/HomeSlider3D.css');
  assert.match(css, /ms-service-tile,\.ms-service-detail\)\.p3d-tilt/, 'service cards get tilt-aware rims');
  assert.match(css, /color-mix\(in srgb,var\(--ms-ambient-accent\)\s*55%,var\(--p3d-gold\)\)/, 'accent blended with gold');
});

test('reveal animations never fight the tilt transform and stay opt-in via JS', () => {
  const css = read('../src/HomeSlider3D.css');
  assert.match(css, /\.p3d-reveal\{[\s\S]*?translate:/, 'reveal uses the independent translate property');
  assert.doesNotMatch(css, /\.p3d-reveal\{[^}]*?transform:/, 'reveal must not set transform on tilt targets');
  assert.match(css, /\.map132-slider-site\.p3d-ready\s+\.p3d-reveal/, 'hidden state requires the JS-ready flag');
});

test('3D behaviour respects reduced motion, coarse pointers and touches no data logic', () => {
  const js = read('../src/premium3d.ts');
  assert.match(js, /prefers-reduced-motion: reduce/, 'reduced motion disables the layer');
  assert.match(js, /hover: hover\) and \(pointer: fine/, 'tilt only binds for fine pointers');
  assert.match(js, /pointerType === 'touch'/, 'touch gestures are ignored');
  assert.match(js, /SITE_SELECTOR = '\.map132-slider-site'/, 'effects stay scoped to the public slider shell');
  assert.doesNotMatch(js, /fetch\(|localStorage|history\.|location\.hash/, 'the layer must not touch data or routing');
});

test('3D layer guards light mode and reduced-motion fallbacks', () => {
  const css = read('../src/HomeSlider3D.css');
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/, 'reduced motion block present');
  assert.match(css, /\.map132-slider-site\[data-theme="light"\]/, 'light theme neutralises the dark glass');
});
