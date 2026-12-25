import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const slider = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/HomeSliderCinema.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('hero v2 is opt-in behind the ?hero=v2 query parameter', () => {
  assert.ok(slider.includes("get('hero') === 'v2'"), 'hero variant reads the hero=v2 parameter');
  assert.ok(slider.includes('hero-v2'), 'root slider receives the hero-v2 class only in the variant');
});

test('hero v2 styles enlarge the showreel and replace the bento with an editorial strip', () => {
  assert.ok(css.includes('.hero-v2 .ms-showreel-stage'));
  assert.ok(css.includes('.hero-v2 .ms-service-bento'));
  assert.ok(css.includes('.hero-v2 .ms-showcase-top'));
  assert.match(css, /\.hero-v2 :is\(h1, h2\) em \{[^}]*Instrument Serif/s);
});

test('Instrument Serif italic is loaded with the site fonts', () => {
  assert.ok(html.includes('family=Instrument+Serif:ital@1'));
});
