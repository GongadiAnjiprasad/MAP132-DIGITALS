import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('AI Creative Studio ships as an isolated installable PWA', async () => {
  const html = await read('public/ai-studio/index.html');
  const manifest = JSON.parse(await read('public/ai-studio/manifest.webmanifest'));
  const sw = await read('public/ai-studio/sw.js');
  assert.match(html, /AI CREATIVE PRODUCTION STUDIO/);
  assert.match(html, /id="renderBtn"/);
  assert.match(html, /id="voiceFile"/);
  assert.match(html, /manifest\.webmanifest/);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(icon => icon.src === './icon.svg'));
  assert.match(sw, /addAll\(ASSETS\)/);
});

test('AI Creative Studio keeps projects local and supports import/export plus existing AI queue', async () => {
  const js = await read('public/ai-studio/app.js');
  assert.match(js, /localStorage\.setItem\(STORE/);
  assert.match(js, /indexedDB\.open\(DB/);
  assert.match(js, /exportJSON/);
  assert.match(js, /importJSON/);
  assert.match(js, /\/api\/agent-queue\/tasks/);
  assert.match(js, /role:'coordinator'/);
  assert.match(js, /credentials:'same-origin'/);
  assert.match(await read('public/ai-studio/README.md'), /No paid provider fallback/);
});

test('AI Creative Studio renderer uses browser-native canvas, audio and MediaRecorder', async () => {
  const js = await read('public/ai-studio/app.js');
  assert.match(js, /captureStream\(fps\)/);
  assert.match(js, /decodeAudioData/);
  assert.match(js, /new MediaRecorder/);
  assert.match(js, /video\/webm/);
  assert.match(js, /createBufferSource/);
});

test('Workspace exposes the new studio without replacing existing navigation', async () => {
  const root = await read('workspace.html');
  const mirror = await read('public/workspace.html');
  assert.equal(root, mirror, 'workspace.html and public/workspace.html must remain byte-identical');
  assert.match(root, /href="\/ai-studio\/">AI Creative Studio/);
  assert.match(root, /data-workspace-page="my-drive"/);
});
