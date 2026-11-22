import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/design-system.css', import.meta.url), 'utf8');

test('MAP132 text selection uses the branded gold palette', () => {
  assert.match(css, /::selection\s*\{[^}]*color:\s*#17130c/i);
  assert.match(css, /background:\s*rgba\(232,199,122,\.82\)/i);
});

test('MAP132 interactive controls keep the capsule radius', () => {
  assert.match(css, /:is\([\s\S]*?button,[\s\S]*?\.ms-theme-toggle[\s\S]*?\)\s*\{\s*border-radius:\s*999px/i);
});

test('MAP132 multiline textareas retain a usable rounded shape', () => {
  assert.match(css, /:is\(textarea\)\s*\{\s*border-radius:\s*18px/i);
});
