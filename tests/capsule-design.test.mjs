import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/design-system.css', import.meta.url), 'utf8');

test('MAP132 text selection uses the branded gold palette', () => {
  assert.match(css, /::selection\s*\{[^}]*color:\s*#17130c/i);
  assert.match(css, /background:\s*rgba\(232,199,122,\.82\)/i);
});

test('MAP132 interactive controls keep the capsule radius', () => {
  assert.match(css, /:is\([\s\S]*?button,[\s\S]*?\.ms-theme-toggle[\s\S]*?\)\s*\{\s*border-radius:\s*999px/i);
});

test('MAP132 multiline textareas retain a usable rounded shape', () => {
  assert.match(css, /:is\(textarea\)\s*\{\s*border-radius:\s*18px/i);
});


test('slider copy remains selectable for Android native text actions', () => {
  const sliderCss = readFileSync(new URL('../src/HomeSlider.css', import.meta.url), 'utf8');
  assert.doesNotMatch(sliderCss, /\.ms-track\s*\{[^}]*user-select\s*:\s*none/i);
  assert.match(sliderCss, /\.ms-track\s*\{[^}]*user-select\s*:\s*text/i);
  assert.match(sliderCss, /\.ms-page\s*\{[^}]*-webkit-user-select\s*:\s*text/i);
});

test('vertical page does not capture stage pointers (native scroll and text selection)', () => {
  const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(sliderTsx, /onPointerDownCapture/);
  assert.doesNotMatch(sliderTsx, /isSelectableContent/);
});


test('navigation scrolls vertically to anchored sections instead of transforming a track', () => {
  const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  const cinemaCss = readFileSync(new URL('../src/HomeSliderCinema.css', import.meta.url), 'utf8');
  assert.doesNotMatch(sliderTsx, /className="ms-track"\s+style=/);
  assert.match(sliderTsx, /window\.scrollTo\(\{ top: Math\.max\(0, top\), behavior \}\)/);
  assert.match(cinemaCss, /\.ms-vertical \.ms-track \{[^}]*flex-direction: column/s);
});


test('native text selection does not trigger layout reflow in the vertical page', () => {
  const sliderCss = readFileSync(new URL('../src/HomeSlider.css', import.meta.url), 'utf8');
  const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(sliderTsx, /ms-native-selection|selectionchange/);
  assert.doesNotMatch(sliderCss, /ms-native-selection/);
  assert.match(sliderCss, /\.ms-track\s*\{[^}]*user-select\s*:\s*text/i);
});
