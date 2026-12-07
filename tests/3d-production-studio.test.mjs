import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workspace = readFileSync(new URL('../workspace.html', import.meta.url), 'utf8');
const publicWorkspace = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const studio = readFileSync(new URL('../public/3d-studio.html', import.meta.url), 'utf8');

test('3D Production Studio is reachable from the private workspace', () => {
  assert.match(workspace, /href="\/3d-studio\.html"[^>]*>3D Production Studio<\/a>/);
  assert.match(publicWorkspace, /href="\/3d-studio\.html"[^>]*>3D Production Studio<\/a>/);
});

test('workspace source and deployed public mirror remain byte-identical', () => {
  assert.equal(workspace, publicWorkspace);
});

test('3D hub provides verified external production engine entry points', () => {
  for (const url of [
    'https://ara3dgen.com/app/',
    'https://ara3dgen.com/studio/',
    'https://app.mesh2motion.org/',
    'https://studio.ekza.io/',
    'https://github.com/Sheggyb/AnimStudio',
  ]) assert.ok(studio.includes(url), 'Missing engine URL: ' + url);
});

test('3D hub makes local-only model preview boundary explicit', () => {
  assert.match(studio, /type="file"[^>]*accept="\.glb,\.gltf/);
  assert.match(studio, /not uploaded to MAP132 servers/i);
  assert.match(studio, /does not create meshes, rig skeletons, edit keyframes or render a finished film/i);
});
