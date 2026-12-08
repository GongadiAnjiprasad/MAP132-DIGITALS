import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('empty hero service categories use distinct sourced photography while published Drive videos keep priority', () => {
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  assert.ok(source.includes("driveVideo?.driveFileId ? <video"));
  assert.ok(source.includes('<span className="ms-service-tile-empty" aria-hidden="true" />'));

  const themes = ['cinematic', 'celebrations', 'reels', 'youtube', 'advertising', 'ai'];
  const imageUrls = [];
  for (const theme of themes) {
    const selector = `.ms-service-tile[data-service-theme="${theme}"] .ms-service-tile-empty{`;
    const rule = css.split('\n').find(line => line.startsWith(selector) && line.includes('background-image:'));
    assert.ok(rule, `missing fallback image rule for ${theme}`);

    const urlStart = rule.indexOf('url("https://images.unsplash.com/photo-');
    assert.notEqual(urlStart, -1, `missing Unsplash photo URL for ${theme}`);
    const valueStart = urlStart + 'url("'.length;
    const valueEnd = rule.indexOf('"', valueStart);
    assert.ok(valueEnd > valueStart, `malformed photo URL for ${theme}`);
    imageUrls.push(rule.slice(valueStart, valueEnd));
  }

  assert.equal(new Set(imageUrls).size, themes.length, 'each empty category must use a distinct photo');
});
