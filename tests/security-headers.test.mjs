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
