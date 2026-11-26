import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/premium-psd-album-editor-preview.html', import.meta.url), 'utf8');

test('premium album preview links to real layered PSD references rather than gradient mockups', () => {
  assert.match(html, /assets\.weddingpsd\.com\/previews/);
  assert.match(html, /Fully layered PSD/);
  assert.match(html, /Open original PSD source/);
  assert.doesNotMatch(html, /linear-gradient\(/);
});

test('photo replacement supports multiple local images and preserves framed placeholders', () => {
  assert.match(html, /type="file" accept="image\/\*" multiple/);
  assert.match(html, /const p=\{name:f\.name,url:URL\.createObjectURL\(f\)\}/);
  assert.match(html, /photos\.push\(p\)/);
  assert.match(html, /function addPhotoFiles\(files\)/);
  assert.match(html, /photo\(s\) placed into empty album frames/);
  assert.match(html, /function replacePhoto\(slot,index\)/);
  assert.match(html, /slotState\[current\+"-"\+slot\]/);
  assert.match(html, /Drag a photo onto a framed placeholder/);
});

test('photo crop, zoom, frame colour, text, layers, and project save controls exist', () => {
  for (const id of ['zoom', 'cropX', 'cropY', 'border', 'titleText', 'titleColor', 'layers', 'save', 'print']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /Save project JSON/);
  assert.match(html, /Print \/ Save PDF/);
});

test('the preview clearly discloses it does not parse or redistribute original PSD files', () => {
  assert.match(html, /does not parse or modify the publisher's original PSD layer file/);
  assert.match(html, /does not host or redistribute the original PSD files/);
  assert.match(html, /PREVIEW ONLY/);
});
