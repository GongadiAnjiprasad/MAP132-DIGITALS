import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/modules/seasonal/festival-frames.css', import.meta.url), 'utf8');
const component = readFileSync(new URL('../src/modules/seasonal/IndianFestivalAtmosphere.tsx', import.meta.url), 'utf8');

test('festival atmosphere keeps the greeting but removes floating emoji effects', () => {
  assert.doesNotMatch(component, /festival-atmosphere|const particles|particles\[/);
  assert.doesNotMatch(css, /festival-drift|festival-atmosphere/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('festival greeting stays click-through and keeps its dismiss control in the original top corner', () => {
  assert.match(css, /\.ff-greeting\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /\.ff-greeting-close\s*\{[^}]*top:\s*12px;\s*left:\s*12px/);
  assert.match(css, /\.ff-greeting-close\s*\{[^}]*pointer-events:\s*auto/s);
});
