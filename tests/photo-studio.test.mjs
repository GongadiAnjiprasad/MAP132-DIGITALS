import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync(new URL('../public/photo-studio.html', import.meta.url), 'utf8');
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];

test('Photo Studio page has valid inline JavaScript', () => {
  assert.ok(inlineScript, 'inline editor script exists');
  assert.doesNotThrow(() => new Script(inlineScript));
});

test('Photo Studio exposes the requested design categories', () => {
  for (const label of ['YouTube', 'Birthday', 'Albums', 'Business', 'Real Estate', 'Promotions', 'Political', 'All Posters']) {
    assert.ok(html.includes('name:"' + label + '"'), 'missing category ' + label);
  }
});

test('Photo Studio keeps language controls limited to Telugu and English', () => {
  assert.match(html, /Telugu \+ English/);
  assert.match(html, /Noto Sans Telugu/);
  assert.match(html, /Noto Serif Telugu/);
  assert.doesNotMatch(html, /<option[^>]*>[^<]*(?:Hindi|Tamil|Kannada|Malayalam)[^<]*<\/option>/i);
});

test('Photo Studio includes editable canvas and local PNG export', () => {
  assert.match(html, /id="art"/);
  assert.match(html, /id="background"/);
  assert.match(html, /id="accent"/);
  assert.match(html, /id="photo"/);
  assert.match(html, /toDataURL\(\"image\/png\"\)/);
  assert.match(html, /URL\.createObjectURL\(file\)/);
});

test('Template library includes distinct 2026 visual directions without duplicate layout IDs', () => {
  const layouts = [...html.matchAll(/layout:"([^"]+)"/g)].map(match => match[1]);
  assert.ok(layouts.length >= 20, 'at least 20 original template directions are available');
  assert.equal(new Set(layouts).size, layouts.length, 'each template has a distinct layout direction');
  for (const direction of ['editorial', 'collage', 'popbirthday', 'tactile', 'filmroll', 'neo', 'glass', 'zine', 'heritage', 'rangoli']) {
    assert.ok(layouts.includes(direction), 'missing distinct design direction ' + direction);
  }
});

test('Passport print layout calculates full-size fit instead of shrinking requested photos', () => {
  assert.match(html, /photoWidth/);
  assert.match(html, /photoHeight/);
  assert.match(html, /const scale=12/);
  assert.match(html, /function drawContain/);
  assert.match(html, /count=Math\.min\(want,fit\)/);
  assert.match(html, /will not shrink a required photo size/i);
  assert.match(html, /@page\{size:/);
});


test('Photo Studio includes multi-photo heart, memory mosaic and wedding compositions', () => {
  for (const direction of ['heartcollage', 'memorymosaic', 'weddinglux']) {
    assert.ok(html.includes('layout:"' + direction + '"'), 'missing multi-photo layout ' + direction);
  }
  assert.match(html, /id="photoSet"[^>]*multiple/);
  assert.match(html, /uploadedPhotos/);
  assert.match(html, /c\.filter="blur\(1\.8px\) brightness\(\.58\)"/);
  assert.match(html, /c\.bezierCurveTo/);
});

test('Photo Studio exports Photoshop PSD with distinct raster layers and a composite preview', () => {
  assert.match(html, /id="exportPsd"/);
  assert.match(html, /ag-psd@34\.2\.3/);
  assert.match(html, /writePsd\(\{width:original\.width,height:original\.height/);
  for (const layer of ['Headline · editable pixels', 'Subtitle · editable pixels', 'Decorative graphics · raster layer', 'Background · gradient']) {
    assert.ok(html.includes(layer), 'missing PSD layer ' + layer);
  }
  assert.match(html, /makePhotoLayers/);
  assert.match(html, /makeTypographyLayers/);
  assert.match(html, /Text is supplied as editable pixel layers/);
});
