import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Three.js preview is lazy-loaded only inside the Studio section', async () => {
  const home = await readFile(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
  assert.match(home, /lazy\(\(\) => import\('\.\/ThreeScenePreview'\)\)/);
  assert.match(home, /active === 3 && <Suspense fallback=\\{<div className="ms-three-loading">Loading interactive 3D preview…<\\/div>\\}><ThreeScenePreview \\/><\\/Suspense>/);
});

test('Three.js preview provides interactive shapes, lighting, export and cleanup', async () => {
  const component = await readFile(new URL('../src/ThreeScenePreview.tsx', import.meta.url), 'utf8');
  assert.match(component, /SphereGeometry/);
  assert.match(component, /TorusKnotGeometry/);
  assert.match(component, /BoxGeometry/);
  assert.match(component, /setIntensity/);
  assert.match(component, /map132-scene\.json/);
  assert.match(component, /renderer\.dispose\(\)/);
  assert.match(component, /prefers-reduced-motion/);
  assert.match(component, /setUnsupported\(true\)/);
});

test('Three.js is a direct runtime dependency', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.dependencies.three, /^\^0\.180\./);
});
