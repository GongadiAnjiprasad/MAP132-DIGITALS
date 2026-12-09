import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Worker applies baseline security headers to both static assets and API/media responses', () => {
  const source = read('../worker/index.ts');
  for (const header of [
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy',
    'Strict-Transport-Security'
  ]) assert.ok(source.includes(header), 'missing security header: ' + header);
  assert.ok(source.includes('secureResponse(await api(req,env))'));
  assert.ok(source.includes('secureResponse(await env.ASSETS.fetch(req))'));
  assert.ok(source.includes("url.protocol==='https:'"));
});


test('isolated preview Worker applies baseline security headers and serves published hero posters read-only', () => {
  const source = read('../worker/preview.ts');
  for (const header of [
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy',
    'Strict-Transport-Security'
  ]) assert.ok(source.includes(header), 'preview missing security header: ' + header);
  assert.ok(source.includes('applyPreviewSecurityHeaders(response, request.url)'));
  assert.ok(source.includes('url.pathname.startsWith("/api/portfolio/poster/")'));
});


test('preview public portfolio reads use an explicit service binding and never public-fetch production endpoints', () => {
  const source = read('../worker/preview.ts');
  const config = read('../wrangler.preview.toml');
  assert.ok(config.includes('binding = "PRODUCTION_API"'));
  assert.ok(config.includes('service = "map132-digitals"'));
  assert.ok(source.includes('env.PRODUCTION_API.fetch(upstreamRequest)'));
  assert.ok(!source.includes('await fetch(upstreamUrl, { method: "GET", headers })'));
  assert.ok(source.includes('request.method === "GET"'));
});


test('static website routes pass through the Worker so security headers are applied to assets', () => {
  const production = read('../wrangler.toml');
  const preview = read('../wrangler.preview.toml');
  // Production intentionally routes all asset requests through its Worker.
  assert.ok(production.includes('run_worker_first = ["/*"]'));
  assert.ok(preview.includes('run_worker_first = ["/*"]'));
});
