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

test('vertical sections clip decorative bleed and carry marquee strips (no ghost numerals)', () => {
  assert.equal((sliderTsx.match(/className="ms-ghost"/g) ?? []).length, 0);
  assert.doesNotMatch(cinemaCss, /ms-ghost/);
  assert.match(cinemaCss, /\.ms-vertical \.ms-page \{[^}]*overflow-x: clip !important/s);
  assert.match(sliderTsx, /<MarqueeStrip \/>/);
  assert.match(sliderTsx, /<MarqueeStrip reverse \/>/);
});
