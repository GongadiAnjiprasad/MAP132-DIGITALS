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
    const rule = css.match(new RegExp(String.raw`\\.ms-service-tile\\[data-service-theme="${theme}"\\] \\.ms-service-tile-empty\\{([^}]+)\\}`));
    assert.ok(rule, `missing fallback image rule for ${theme}`);
    assert.match(rule[1], /images\\.unsplash\\.com\\/photo-/);
    imageUrls.push(rule[1].match(/https:\\/\\/images\\.unsplash\\.com[^")]+/)?.[0]);
  }
  assert.equal(imageUrls.filter(Boolean).length, themes.length);
  assert.equal(new Set(imageUrls).size, themes.length);
});
