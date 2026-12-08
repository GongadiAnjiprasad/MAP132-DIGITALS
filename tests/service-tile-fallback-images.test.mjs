import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('empty hero service categories use distinct local artwork while published Drive videos keep priority', () => {
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  assert.ok(source.includes("driveVideo?.driveFileId ? <video"));
  assert.ok(source.includes('<span className="ms-service-tile-empty" aria-hidden="true" />'));
  for (const [theme, asset] of [
    ['cinematic', 'category-cinematic.svg'],
    ['celebrations', 'category-wedding.svg'],
    ['youtube', 'category-podcast.svg'],
    ['ai', 'category-ai.svg']
  ]) {
    assert.ok(css.includes(`data-service-theme="${theme}"] .ms-service-tile-empty{background:url('/images/${asset}')`));
    const artwork = read(`../public/images/${asset}`);
    assert.ok(artwork.includes('<svg'));
    assert.ok(artwork.includes('viewBox="0 0 800 450"'));
  }
});
