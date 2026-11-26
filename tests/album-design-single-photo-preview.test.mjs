import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/album-design-single-photo-preview.html', import.meta.url), 'utf8');

test('single-photo album preview offers six distinct premium design directions', () => {
  for (const name of ['Royal Gold', 'Telugu Cinematic', 'Floral Elegance', 'Temple Heritage', 'Luxury Editorial', 'Artistic Double Exposure']) {
    assert.ok(html.includes(name), 'missing design direction: ' + name);
  }
});

test('preview accepts multiple image files without a hard-coded photo cap', () => {
  assert.match(html, /type="file" accept="image\/\*" multiple/);
  assert.match(html, /Array\.from\(e\.target\.files\s*\|\|\[\]\)/);
  assert.doesNotMatch(html, /\.slice\(0,\s*3\)/);
  assert.match(html, /sources\.forEach\(\(img,index\)/);
});

test('every loaded photo receives all design previews and local PNG export', () => {
  assert.match(html, /looks\.forEach\(look\s*=>/);
  assert.match(html, /toDataURL\('image\/png'\)/);
  assert.match(html, /URL\.createObjectURL\(file\)/);
});

test('preview keeps image processing local and describes prototype limitations', () => {
  assert.match(html, /LOCAL PREVIEW/);
  assert.match(html, /does not yet represent the complete editable multi-page album engine/);
  assert.doesNotMatch(html, /https?:\/\//);
});
