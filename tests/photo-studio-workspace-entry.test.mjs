import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../workspace.html', import.meta.url), 'utf8');
const published = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');

test('Photo & Poster Studio is a discreet direct link in the Workspace resource switcher', () => {
  for (const html of [workspace, published]) {
    assert.match(html, /class="resource-pill photo-studio-link" href="\/photo-studio\.html"/);
    assert.match(html, /aria-label="Open Photo and Poster Studio"/);
    assert.match(html, /<strong>Photo &amp; Poster Studio<\/strong>/);
    assert.doesNotMatch(html, /photo-studio-link[^>]*data-resource-view=/);
  }
});
