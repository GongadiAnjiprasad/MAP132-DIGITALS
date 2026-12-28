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
  assert.match(preview,/map132-preview-annotations-v2/);
  assert.match(preview,/const inspectElement=target/);
  assert.match(preview,/computed,bounds:/);
  assert.match(preview,/Expected vs actual:/);
  assert.match(preview,/localStorage\.setItem/);
  assert.match(preview,/issues\/new\?title=/);
  assert.match(preview,/Review the expected\/actual note and DOM\/CSS evidence/);
});
test('preview annotations remain isolated from production services',()=>{
  assert.match(config,/Intentionally no production KV/);
  assert.ok(preview.includes('url.pathname.startsWith("/api/")'));
});

test('isolated preview provides demo-only admin login and never proxies production authentication',()=>{
  assert.match(preview,/map132_preview_session=demo/);
  assert.match(preview,/body\.password !== "preview"/);
  assert.match(preview,/authenticated: hasPreviewSession\(request\)/);
  assert.match(preview,/demo: true/);
  assert.match(preview,/Google Drive, KV, or private portfolio data/);
});
test('demo resource API requires preview session and returns only category fixtures',()=>{
  assert.match(preview,/url\.pathname === "\/api\/my-drive\/assets"/);
  assert.match(preview,/previewAssets\.filter\(asset => asset\.category === category\)/);
  assert.match(preview,/Demo login required/);
  assert.match(preview,/demo-only/);
});
