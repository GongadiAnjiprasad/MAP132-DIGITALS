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
  assert.match(studio, /Royal Multi-Photo Collage/);
  assert.match(studio, /Cinematic Wide Spread/);
  assert.match(studio, /Birthday Story Collage/);
  assert.match(studio, /Dual Character Poster/);
  assert.match(studio, /templatePreview\(d\)/);
  assert.match(studio, /mini-layout/);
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

test('Studio includes curated external PSD resources with category filters and source links', () => {
  assert.match(studio, /Curated PSD collection/);
  assert.match(studio, /South Indian Half Saree Ceremony Spread/);
  assert.match(studio, /Indian Wedding Couple Album Spread/);
  assert.match(studio, /Indian Pre-Wedding Couple Album/);
  assert.match(studio, /Royal Karizma Wedding Spread/);
  assert.match(studio, /Stunning Indian Wedding Clip-Mask Layout/);
  assert.match(studio, /Birthday & Baby Album Library/);
  assert.match(studio, /Thumbnail Pack · 2 Editable PSDs/);
  assert.match(studio, /KINGMAN · Editable Cinematic Poster/);
  assert.match(studio, /Professional Political Election Flyer/);
  assert.match(studio, /renderSourceLibrary\(\)/);
  assert.match(studio, /target="_blank" rel="noopener noreferrer"/);
  assert.match(studio, /We do not rehost or redistribute third-party files/);
});

test('Studio project save and vector export are local and do not call paid services', () => {
  assert.match(studio, /localStorage\.setItem\('map132-studio-project'/);
  assert.match(studio, /image\/svg\+xml/);
  assert.doesNotMatch(studio, /https?:\/\/(?:api\.)?(?:openai|replicate|stability)\./i);
});
