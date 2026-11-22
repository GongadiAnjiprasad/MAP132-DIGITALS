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

test('slider does not capture pointers originating on selectable page content', () => {
  const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  assert.match(sliderTsx, /isSelectableContent\s*=\s*!!target\.closest\([^)]*\.ms-page/);
  assert.match(sliderTsx, /!target\.closest\('button, a'\)\s*&&\s*!isSelectableContent/);
});


test('slider page navigation does not transform the selectable text ancestor', () => {
  const sliderTsx = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  const sliderCss = readFileSync(new URL('../src/HomeSlider.css', import.meta.url), 'utf8');
  assert.match(sliderTsx, /className="ms-track"\s+style=\{\{\s*marginLeft:/);
  assert.doesNotMatch(sliderTsx, /className="ms-track"\s+style=\{\{\s*transform:/);
  assert.match(sliderCss, /transition:margin-left\s+\.52s/);
  assert.match(sliderCss, /\.map132-slider-site \.ms-track\s*\{[^}]*transform:\s*none/i);
});

test('Android Chrome Desktop-site uses document scrolling instead of nested slide scrollers', () => {
  const sliderCss = readFileSync(new URL('../src/HomeSlider.css', import.meta.url), 'utf8');
  const desktopSiteFix = sliderCss.slice(sliderCss.lastIndexOf('/* Android Chrome Desktop-site (tablet-width CSS viewport):'));
  assert.match(desktopSiteFix, /@media\s*\(min-width:\s*761px\)\s*and\s*\(max-width:\s*1100px\)/);
  assert.match(desktopSiteFix, /\.map132-slider-site\s*\{[^}]*height:\s*auto;[^}]*overflow:\s*visible;/s);
  assert.match(desktopSiteFix, /\.map132-slider-site\s*>\s*\.ms-stage\s*\{[^}]*overflow:\s*visible;/s);
  assert.match(desktopSiteFix, /\.map132-slider-site\s*\.ms-page\s*\{[^}]*height:\s*auto;[^}]*overflow:\s*visible;/s);
});
