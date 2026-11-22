import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const preview=readFileSync(new URL('../worker/preview.ts',import.meta.url),'utf8');
const config=readFileSync(new URL('../wrangler.preview.toml',import.meta.url),'utf8');
test('isolated preview exposes accessible bug annotation controls',()=>{
  assert.match(preview,/aria-label="Preview bug annotation tools"/);
  assert.match(preview,/id="annotation-start"/);
  assert.match(preview,/id="annotation-note"/);
  assert.match(preview,/id="annotation-shape"/);
});
test('preview supports point markers, circles, arrows and area highlights',()=>{
  for(const shape of ['pin','circle','arrow','highlight']) assert.ok(preview.includes('value="'+shape+'"'));
  assert.match(preview,/data-map132-annotation/);
  assert.match(preview,/position:absolute/);
});
test('annotations persist locally and can create a prefilled GitHub issue report',()=>{
  assert.match(preview,/map132-preview-annotations-v1/);
  assert.match(preview,/localStorage\.setItem/);
  assert.match(preview,/issues\/new\?title=/);
  assert.match(preview,/Review it and press Submit on GitHub/);
});
test('preview annotations remain isolated from production services',()=>{
  assert.match(preview,/Intentionally no production KV/);
  assert.match(preview,/if \(url\.pathname\.startsWith\("\/api\/"\)/);
});
