import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const published = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');

test('Photo & Poster Studio is removed from Workspace navigation and the old route is no longer linked', () => {
  for (const html of [workspace, published]) {
    assert.doesNotMatch(html, /Photo &amp; Poster Studio|photo-studio-link|photo-studio\.html/i);
  }
});
