import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Blender fast render defaults to EEVEE at 1280x720, not Cycles at Full HD', () => {
  const script = read('../scripts/blender_eevee_fast_render.py');
  assert.ok(script.includes('DEFAULT_WIDTH = 1280'));
  assert.ok(script.includes('DEFAULT_HEIGHT = 720'));
  assert.ok(script.includes('BLENDER_EEVEE_NEXT'), 'supports Blender 4.2+ EEVEE Next');
  assert.ok(script.includes('BLENDER_EEVEE'), 'falls back to legacy EEVEE on older Blender');
  assert.ok(script.includes('choices=("eevee", "cycles"), default="eevee"'), 'EEVEE is the default engine');
  assert.ok(script.includes('resolution_percentage = 100'));
  assert.ok(!script.includes('DEFAULT_WIDTH = 1920'));
});

test('Blender fast render docs explain the EEVEE/720p speed tradeoff', () => {
  const doc = read('../docs/blender-eevee-fast-render.md');
  assert.ok(doc.includes('1280×720'));
  assert.ok(doc.includes('55.6% fewer pixels'));
  assert.ok(doc.includes('blender -b scene.blend --python scripts/blender_eevee_fast_render.py'));
  assert.ok(doc.includes('Cycles'));
});
