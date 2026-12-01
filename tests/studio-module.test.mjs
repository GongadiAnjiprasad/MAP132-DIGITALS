import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../workspace.html', import.meta.url), 'utf8');
const publishedWorkspace = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const studio = readFileSync(new URL('../studio.html', import.meta.url), 'utf8');
const publishedStudio = readFileSync(new URL('../public/studio.html', import.meta.url), 'utf8');

test('Studio is launched as a separate Editor Workspace module', () => {
  assert.equal(workspace, publishedWorkspace);
  assert.match(workspace, /href="\/studio\.html"[^>]*data-studio-module-link/);
  assert.equal(studio, publishedStudio);
  assert.match(studio, /Design Studio/);
});

test('Studio exposes all requested design categories as editable layer-based templates', () => {
  for (const category of ['thumbnail','passport','album','political','cinematic','mosaic']) {
    assert.match(studio, new RegExp("cat:'" + category + "'"));
  }
  assert.match(studio, /data-layer/);
  assert.match(studio, /Replace this photo/);
  assert.match(studio, /layerText/);
  assert.match(studio, /layerX/);
  assert.match(studio, /layerW/);
});

test('Mosaic supports 100 slots, bulk photo fill with repeats and smart shuffle', () => {
  assert.match(studio, /value="100" selected/);
  assert.match(studio, /photos\[i%photos\.length\]/);
  assert.match(studio, /Smart Shuffle/);
  assert.match(studio, /Main portrait overlay/);
});

test('Studio project save and vector export are local and do not call paid services', () => {
  assert.match(studio, /localStorage\.setItem\('map132-studio-project'/);
  assert.match(studio, /image\/svg\+xml/);
  assert.doesNotMatch(studio, /https?:\/\/(?:api\.)?(?:openai|replicate|stability)\./i);
});
