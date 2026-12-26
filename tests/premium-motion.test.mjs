import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const cinemaCss = readFileSync(new URL('../src/HomeSliderCinema.css', import.meta.url), 'utf8');
const goldDust = readFileSync(new URL('../src/GoldDustCanvas.tsx', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('premium motion pack adds no heavyweight animation dependencies', () => {
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
  for (const name of Object.keys(deps)) {
    assert.doesNotMatch(name, /three|gsap|framer|animejs|lottie/i, `unexpected animation dependency: ${name}`);
  }
});

test('gold dust canvas is capped, pauses offscreen and respects reduced motion', () => {
  assert.match(goldDust, /prefers-reduced-motion/);
  assert.match(goldDust, /IntersectionObserver/);
  assert.match(goldDust, /visibilitychange/);
  assert.match(goldDust, /Math\.min\(window\.devicePixelRatio \|\| 1, 1\.5\)/);
  assert.doesNotMatch(goldDust, /setInterval/);
});

test('hero spotlight, tilt and magnetic interactions are fine-pointer gated', () => {
  assert.match(sliderTsx, /matchMedia\('\(pointer: fine\)'\)/);
  assert.match(sliderTsx, /data-tilt/);
  assert.match(sliderTsx, /data-magnetic/);
  assert.match(sliderTsx, /ms-spotlight/);
  assert.match(sliderTsx, /GoldDustCanvas/);
});

test('cinematic overlays and marquee stay cheap and motion-safe', () => {
  assert.match(cinemaCss, /\.ms-grain-overlay \{[^}]*position: fixed[^}]*pointer-events: none/s);
  assert.match(cinemaCss, /\.ms-vignette-overlay \{[^}]*pointer-events: none/s);
  assert.match(cinemaCss, /@keyframes ms-marquee-scroll/);
  assert.match(cinemaCss, /\.ms-marquee-track \{[^}]*animation:/s);
  assert.match(cinemaCss, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.ms-marquee-track \{ animation: none; \}/s);
  assert.match(cinemaCss, /\.ms-reveal \{[^}]*opacity: 0/s);
});

test('vertical sections carry ghost numerals and clip decorative bleed', () => {
  assert.equal(sliderTsx.match(/className="ms-ghost"/g).length, 5);
  assert.match(cinemaCss, /\.ms-vertical \.ms-page \{[^}]*overflow-x: clip !important/s);
  assert.match(sliderTsx, /<MarqueeStrip \/>/);
  assert.match(sliderTsx, /<MarqueeStrip reverse \/>/);
});

/* ---------- light-theme corrections for the merged pack ---------- */
test('the light text-contrast blanket exempts the decorative ghost numerals', () => {
  // HomeSliderLightPremium.css forces color:#303741 !important onto every text element inside
  // .ms-page. Every :not() argument counts toward specificity, so that rule is (0,6,1) and beats
  // the ghost's own light twin - without the exemption, 300px numerals burn in as opaque charcoal.
  const lightCss = readFileSync(new URL('../src/HomeSliderLightPremium.css', import.meta.url), 'utf8');
  const blanket = lightCss.match(/\[data-theme="light"\] \.ms-page :is\(\s*h1[^)]*\)([^{]*)\{/);
  assert.ok(blanket, 'the blanket light contrast rule moved; re-check the ghost numerals');
  assert.ok(blanket[1].includes(':not(.ms-ghost)'), 'the light contrast rule claims .ms-ghost again');
  assert.ok(lightCss.includes('color:#303741 !important'), 'the blanket rule it must beat is gone');

  const cinema = readFileSync(new URL('../src/HomeSliderCinema.css', import.meta.url), 'utf8');
  const lightGhost = cinema.match(/\[data-theme="light"\] \.ms-page > \.ms-ghost \{([^}]*)\}/);
  assert.ok(lightGhost, 'the light ghost rule must stay a direct-child selector at (0,4,0)+');
  assert.match(lightGhost[1], /color: rgba\(154, 107, 44, \.06\)/);
});

test('gold dust stays out of the locked light palette and parks its loop', () => {
  const cinema = readFileSync(new URL('../src/HomeSliderCinema.css', import.meta.url), 'utf8');
  assert.match(
    cinema,
    /\[data-theme="light"\] \.ms-page > \.ms-gold-dust \{\s*display: none;\s*\}/,
    'the dust canvas must be gone on paper, not merely faint',
  );
  assert.match(goldDust, /site\?\.dataset\.theme === 'light'/, 'the loop must be gated by theme');
  assert.match(goldDust, /heroVisible && !document\.hidden && !isLight\(\)/);
  assert.match(goldDust, /new MutationObserver/, 'a theme toggle must restart or park the loop');
  assert.match(goldDust, /attributeFilter: \['data-theme'\]/);
  assert.match(goldDust, /themeObserver\?\.disconnect\(\)/, 'the observer must not leak');
});
