import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public /media/* route runs before the admin auth gate and restricts key prefixes', () => {
  const worker = read('../worker/index.ts');
  const mediaIndex = worker.indexOf("if(path.startsWith('/media/')&&method==='GET')");
  const authGateIndex = worker.indexOf("if(!await validSession(req,env))return json({error:'Admin session required.'},401);");
  assert.ok(mediaIndex > -1, 'missing /media/ GET handler');
  assert.ok(authGateIndex > -1, 'missing admin auth gate');
  assert.ok(mediaIndex < authGateIndex, '/media/ GET must execute before the admin auth gate');
  assert.ok(worker.includes("key.startsWith('portfolio/logos/')||key.startsWith('portfolio/uploads/')"));
  assert.ok(worker.includes("key.includes('..')"));
  assert.equal(worker.lastIndexOf("if(path.startsWith('/media/')&&method==='GET')"), mediaIndex, 'no duplicate gated /media/ handler should remain');
});

test('/api/reviews requires published===true and paginates KV entries', () => {
  const worker = read('../worker/index.ts');
  const reviewsLine = worker.split('\n').find(line => line.startsWith("if(path==='/api/reviews'&&method==='GET')")) || '';
  assert.ok(reviewsLine.includes('item.published===true'), 'reviews must require published===true');
  assert.ok(reviewsLine.includes('listed.cursor'), 'reviews must paginate KV cursor');
});

test('public enquiries, translate, and admin login endpoints apply IP rate limiting', () => {
  const worker = read('../worker/index.ts');
  assert.ok(worker.includes("enforceRateLimit(req,env,'enquiries'"));
  assert.ok(worker.includes("enforceRateLimit(req,env,'translate'"));
  assert.ok(worker.includes("enforceRateLimit(req,env,'admin-login'"));
});

test('Worker sets Content-Security-Policy and avoids leaking internal API exception details', () => {
  const worker = read('../worker/index.ts');
  assert.ok(worker.includes("headers.set('Content-Security-Policy',CSP_POLICY)"));
  assert.ok(!worker.includes('Worker API exception ('));
  assert.ok(!worker.includes('Admin login failed at stage'));
});

test('Worker upgrades Google Drive poster thumbnails and serves festival greeting image as binary', () => {
  const worker = read('../worker/index.ts');
  assert.ok(worker.includes("'=s1280'"));
  assert.ok(worker.includes("if(path==='/api/festival-greeting/image'&&method==='GET')"));
  assert.ok(worker.includes("imageUrl:image?'/api/festival-greeting/image?date='"));
});

test('IndianFestivalAtmosphere calls hooks before conditional returns', () => {
  const component = read('../src/modules/seasonal/IndianFestivalAtmosphere.tsx');
  const firstHook = component.indexOf('useState(');
  const earlyReturn = component.indexOf('if (!logoUrl || !campaign) return null;');
  assert.ok(firstHook > -1 && earlyReturn > -1);
  assert.ok(firstHook < earlyReturn, 'hooks must run unconditionally before any return');
});

test('AdminApp only deletes R2 media after portfolio KV save succeeds', () => {
  const admin = read('../src/AdminApp.tsx');
  assert.ok(admin.includes('const saved=await save(next);if(saved&&item.path)'));
});

test('discontinued Logo.png and Logo.webp are removed and unreferenced, while favicon.ico and 404.html exist', () => {
  const logoPng = new URL('../public/resources/Logo.png', import.meta.url);
  const logoWebp = new URL('../public/resources/Logo.webp', import.meta.url);
  const favicon = new URL('../public/favicon.ico', import.meta.url);
  const notFound = new URL('../public/404.html', import.meta.url);
  assert.ok(!existsSync(logoPng), 'discontinued public/resources/Logo.png must be removed');
  assert.ok(!existsSync(logoWebp), 'discontinued public/resources/Logo.webp must be removed');
  for (const file of ['../worker/index.ts', '../src/App.tsx', '../src/HomeSlider.tsx', '../src/AdminApp.tsx', '../src/modules/seasonal/IndianFestivalAtmosphere.tsx']) {
    const content = read(file);
    assert.ok(!content.includes('/resources/Logo.png') && !content.includes('/resources/Logo.webp'), file + ' must not reference discontinued logo files');
  }
  assert.ok(existsSync(favicon), 'public/favicon.ico must exist');
  assert.ok(existsSync(notFound), 'public/404.html must exist');
});

test('Worker falls back to branded SVG poster on near-black HD frames and configures 404-page handling', () => {
  const worker = read('../worker/index.ts');
  const wrangler = read('../wrangler.toml');
  assert.ok(worker.includes('if(bytes.byteLength<22000)return fallbackPoster();'));
  assert.ok(wrangler.includes('not_found_handling = "404-page"'));
});

test('Worker sets immutable cache headers on hashed /assets/* files and favicon', () => {
  const worker = read('../worker/index.ts');
  const cinema = read('../src/HomeSliderCinema.css');
  assert.ok(worker.includes("headers.set('Cache-Control','public, max-age=31536000, immutable')"));
  assert.ok(worker.includes("headers.set('Cache-Control','public, max-age=604800')"));
  assert.ok(cinema.includes('align-items: start;'));
  assert.ok(cinema.includes('top: calc(-1 * clamp(18px, 3.2vh, 42px)) !important;'));
});
