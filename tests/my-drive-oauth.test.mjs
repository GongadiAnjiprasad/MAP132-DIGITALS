import test from 'node:test';
import assert from 'node:assert/strict';
import { clearMyDriveSession, getMyDriveAccessToken, getPublishedDriveAccessToken, handleMyDriveOAuth } from '../src/modules/my-drive-resource-manager/driveOAuth.ts';

class MemoryKV {
  values = new Map();
  async get(key) { return this.values.get(key) ?? null; }
  async put(key, value) { this.values.set(key, value); }
  async delete(key) { this.values.delete(key); }
}
const secret = '0123456789abcdef0123456789abcdef';
const env = () => ({ MAP132_KV: new MemoryKV(), GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'test-client-secret', MY_DRIVE_SESSION_SECRET: secret, ADMIN_PASSWORD: 'test-admin-password', GOOGLE_PICKER_API_KEY: 'test-picker-key' });
function b64url(bytes) { return Buffer.from(bytes).toString('base64url'); }
async function adminCookie(password) {
  const payload = b64url(Buffer.from(JSON.stringify({ exp: Date.now() + 60_000 })));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))));
  return 'map132_admin=' + payload + '.' + sig;
}

test('OAuth start sets a browser-bound state cookie and PKCE challenge', async () => {
  const e = env();
  const cookie = await adminCookie(e.ADMIN_PASSWORD);
  const response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/start', {
    method: 'POST', headers: { Cookie: cookie },
  }), e);
  assert.equal(response.status, 200);
  const data = await response.json();
  const auth = new URL(data.authorizationUrl);
  assert.equal(auth.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(auth.searchParams.get('code_challenge'));
  assert.ok(response.headers.get('Set-Cookie').includes('map132_drive_oauth_state='));
});

test('OAuth callback rejects a state cookie from a different browser session', async () => {
  const e = env();
  let called = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { called = true; return new Response('{}'); };
  try {
    const response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=abc&state=expected'), e);
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally { globalThis.fetch = originalFetch; }
});

test('all My Drive routes require the active Admin Dashboard session', async () => {
  const e = env();
  const denied = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/start', { method: 'POST' }), e);
  assert.equal(denied.status, 401);
  assert.match((await denied.json()).error, /Admin login required/);
  const cookie = await adminCookie(e.ADMIN_PASSWORD);
  const allowed = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/start', {
    method: 'POST', headers: { Cookie: cookie },
  }), e);
  assert.equal(allowed.status, 200);
  assert.ok((await allowed.json()).authorizationUrl);
});

test('valid OAuth callback exchanges the code, encrypts the session and returns to workspace', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/oauth-state/browser-state', 'pkce-verifier');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: 'short-lived-access-token',
    expires_in: 3600,
    scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file',
    refresh_token: 'long-lived-refresh-token',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=auth-code&state=browser-state', {
      headers: { Cookie: 'map132_drive_oauth_state=browser-state' },
    }), e);
    assert.equal(response.status, 302);
    assert.match(response.headers.get('Location'), /\/workspace\.html\?myDrive=connected/);
    const sessionEntry = [...e.MAP132_KV.values.entries()].find(([key]) => key.startsWith('my-drive/session/'));
    assert.ok(sessionEntry);
    assert.doesNotMatch(sessionEntry[1], /short-lived-access-token/);
    assert.equal(await e.MAP132_KV.get('my-drive/oauth-state/browser-state'), null);
    const refreshEntry = await e.MAP132_KV.get('my-drive/google-refresh-token');
    assert.ok(refreshEntry);
    assert.doesNotMatch(refreshEntry, /long-lived-refresh-token/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Admin logout clears the current Drive session cookie without deleting saved assets', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/session/browser-session', 'encrypted-session');
  await e.MAP132_KV.put('my-drive/assets/saved-font', JSON.stringify({ id: 'saved-font', name: 'saved.ttf' }));
  const headers = await clearMyDriveSession(new Request('https://example.test/api/admin/logout', {
    headers: { Cookie: 'map132_drive_session=browser-session' },
  }), e);
  assert.equal(await e.MAP132_KV.get('my-drive/session/browser-session'), null);
  assert.ok(await e.MAP132_KV.get('my-drive/assets/saved-font'));
  assert.match(headers.get('Set-Cookie'), /map132_drive_session=.*Max-Age=0/);
});


test('OAuth callback refuses a durable connection when Google supplies no refresh token', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/oauth-state/no-refresh', 'pkce-verifier');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: 'short-lived-access-token',
    expires_in: 3600,
    scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=auth-code&state=no-refresh', {
      headers: { Cookie: 'map132_drive_oauth_state=no-refresh' },
    }), e);
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /did not provide a refresh token/i);
    assert.equal(await e.MAP132_KV.get('my-drive/google-refresh-token'), null);
    assert.equal([...e.MAP132_KV.values.keys()].some(key => key.startsWith('my-drive/session/')), false);
  } finally { globalThis.fetch = originalFetch; }
});

test('temporary refresh failure keeps the encrypted browser session for retry', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/oauth-state/retry-session', 'pkce-verifier');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: 'short-lived-access-token',
    expires_in: 1,
    scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file',
    refresh_token: 'long-lived-refresh-token',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  let response;
  try {
    response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=auth-code&state=retry-session', {
      headers: { Cookie: 'map132_drive_oauth_state=retry-session' },
    }), e);
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(response.status, 302);
  const cookie = response.headers.get('Set-Cookie').split(';')[0];
  const sessionId = decodeURIComponent(cookie.slice('map132_drive_session='.length));
  const sessionKey = 'my-drive/session/' + sessionId;
  await new Promise(resolve => setTimeout(resolve, 1100));
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'temporarily_unavailable' }), {
    status: 503, headers: { 'Content-Type': 'application/json' },
  });
  try {
    const accessToken = await getMyDriveAccessToken(new Request('https://example.test/api/my-drive/picker-config', {
      headers: { Cookie: cookie },
    }), e);
    assert.equal(accessToken, null);
    assert.ok(await e.MAP132_KV.get(sessionKey));
    const status = JSON.parse(await e.MAP132_KV.get('my-drive/oauth-status'));
    assert.equal(status.state, 'temporary_error');
    assert.equal(status.code, 'temporarily_unavailable');
  } finally { globalThis.fetch = originalFetch; }
});

test('transient 503 during token refresh retries once, persists rotated refresh_token, and clears oauth-status', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/oauth-state/rotate-test', 'pkce-verifier');
  await e.MAP132_KV.put('my-drive/oauth-status', JSON.stringify({ state: 'temporary_error', code: 'old', at: new Date().toISOString() }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: 'initial-access',
    expires_in: 1,
    scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file',
    refresh_token: 'refresh-v1',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  let response;
  try {
    response = await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=auth-code&state=rotate-test', {
      headers: { Cookie: 'map132_drive_oauth_state=rotate-test' },
    }), e);
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(response.status, 302);
  const cookie = response.headers.get('Set-Cookie').split(';')[0];
  const initialRefreshCipher = await e.MAP132_KV.get('my-drive/google-refresh-token');
  await new Promise(resolve => setTimeout(resolve, 1100));

  let calls = 0;
  let secondCallBody = '';
  globalThis.fetch = async (_url, init) => {
    calls += 1;
    if (calls === 1) {
      return new Response(JSON.stringify({ error: 'temporarily_unavailable' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
    secondCallBody = String(init?.body || '');
    return new Response(JSON.stringify({
      access_token: 'refreshed-access-v2',
      expires_in: 3600,
      refresh_token: 'refresh-v2',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const token = await getPublishedDriveAccessToken(e);
    assert.equal(token, 'refreshed-access-v2');
    assert.equal(calls, 2);
    assert.match(secondCallBody, /refresh_token=refresh-v1/);
    assert.equal(await e.MAP132_KV.get('my-drive/oauth-status'), null);
    const rotatedRefreshCipher = await e.MAP132_KV.get('my-drive/google-refresh-token');
    assert.notEqual(rotatedRefreshCipher, initialRefreshCipher);
    assert.doesNotMatch(rotatedRefreshCipher, /refresh-v2/);

    // Subsequent browser session lookup should reuse the shared published access token without hitting Google again.
    const sessionToken = await getMyDriveAccessToken(new Request('https://example.test/api/my-drive/picker-config', {
      headers: { Cookie: cookie },
    }), e);
    assert.equal(sessionToken, 'refreshed-access-v2');
    assert.equal(calls, 2);
  } finally { globalThis.fetch = originalFetch; }
});

test('invalid_grant does not retry and records reconnect_required', async () => {
  const e = env();
  await e.MAP132_KV.put('my-drive/oauth-state/invalid-grant', 'pkce-verifier');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: 'initial-access',
    expires_in: 1,
    scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file',
    refresh_token: 'revoked-refresh',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    await handleMyDriveOAuth(new Request('https://example.test/api/my-drive/oauth/callback?code=auth-code&state=invalid-grant', {
      headers: { Cookie: 'map132_drive_oauth_state=invalid-grant' },
    }), e);
  } finally { globalThis.fetch = originalFetch; }
  await e.MAP132_KV.delete('my-drive/published-access-token');

  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const token = await getPublishedDriveAccessToken(e);
    assert.equal(token, null);
    assert.equal(calls, 1);
    const status = JSON.parse(await e.MAP132_KV.get('my-drive/oauth-status'));
    assert.equal(status.state, 'reconnect_required');
    assert.equal(status.code, 'invalid_grant');
  } finally { globalThis.fetch = originalFetch; }
});
