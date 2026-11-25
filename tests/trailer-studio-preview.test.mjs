import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/trailer-studio-preview.html', import.meta.url), 'utf8');

test('cinematic trailer preview exposes the four MAP132 Telugu visual directions', () => {
  for (const look of ['Royal Gold', 'Mass Action', 'Romantic Ember', 'Heritage Epic']) {
    assert.ok(html.includes(look), 'Missing visual direction: ' + look);
  }
  assert.match(html, /మన కథ/);
  assert.match(html, /ప్రతి క్షణం/);
});

test('preview supports local photo and music selection without uploading media', () => {
  assert.match(html, /id="photos" type="file" accept="image\/\*" multiple/);
  assert.match(html, /id="audioFile" type="file" accept="audio\/\*"/);
  assert.match(html, /id="audio" class="audio-player" controls/);
  assert.match(html, /URL\.createObjectURL/);
  assert.doesNotMatch(html, /\bfetch\s*\(|XMLHttpRequest|sendBeacon/);
});

test('preview exposes image grading, editable Telugu titles, layers and scene timeline', () => {
  for (const id of ['titleText', 'subtitleText', 'creditText', 'exposure', 'contrast', 'saturation', 'warmth', 'vignette', 'scale']) {
    assert.ok(html.includes('id="' + id + '"'), 'Missing editor control: ' + id);
  }
  assert.match(html, /data-layer="photo"/);
  assert.match(html, /data-layer="title"/);
  assert.match(html, /data-layer="fx"/);
  assert.match(html, /data-scene="0"/);
  assert.match(html, /data-scene="1"/);
  assert.match(html, /data-scene="2"/);
});

test('preview provides local PNG frame export and clearly labels unfinished renderer features', () => {
  assert.match(html, /toDataURL\('image\/png'\)/);
  assert.match(html, /final MP4 rendering are not yet implemented/);
  assert.match(html, /Beat detection and audio export are not included yet/);
});
