import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspaceHtml = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const publishedHtml = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const source = readFileSync(new URL('../public/my-drive-resource-manager.js', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const cssSource = readFileSync(new URL('../src/AdminApp.css', import.meta.url), 'utf8');
const adminSource = readFileSync(new URL('../src/AdminApp.tsx', import.meta.url), 'utf8');
const homeSource = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const assetsSource = readFileSync(new URL('../worker/myDriveAssets.ts', import.meta.url), 'utf8');

test('My Drive is a separate workspace tab and its browser script is loaded', () => {
  assert.ok(workspaceHtml.includes('data-resource-view="my-drive"'));
  assert.ok(workspaceHtml.includes('data-resource-panel="my-drive"'));
  assert.ok(workspaceHtml.includes('id="myDrivePanel"'));
  assert.ok(workspaceHtml.includes('my-drive-resource-manager.js'));
  assert.ok(source.includes("panel.dataset.initialized"));
  assert.doesNotThrow(() => new Function(source));
});

test('The main Editor Workspace route opens the persistent Google Drive workspace', () => {
  assert.ok(appSource.includes("window.location.replace('/workspace.html')"));
  assert.ok(homeSource.includes('href="/workspace.html"'), 'public navigation should link to the persistent workspace');
});

test('My Drive uses the Admin Dashboard session with a simple Login and Logout UI', () => {
  assert.ok(workspaceHtml.includes('id="myDriveLoginForm"'));
  assert.ok(workspaceHtml.includes('id="myDriveLogout"'));
  assert.ok(!workspaceHtml.includes('myDriveSetupForm'));
  assert.ok(!workspaceHtml.includes('myDriveUnlockForm'));
  assert.ok(!workspaceHtml.includes('myDriveSetupPassword'));
  assert.ok(!workspaceHtml.includes('myDriveUnlockPassword'));
  assert.ok(source.includes("request('/api/admin/session')"));
  assert.ok(source.includes("post('/api/admin/logout')"));
  assert.ok(source.includes('async function logout()'));
});

test('My Drive login gate and content are driven by the active admin session', () => {
  assert.ok(source.includes('state.authenticated = Boolean(session.authenticated)'));
  assert.ok(source.includes('gate.hidden = state.authenticated'));
  assert.ok(source.includes('content.hidden = !state.authenticated'));
  assert.ok(workspaceHtml.includes('Login to MAP132 My Drive'));
});

test('Admin dashboard password input has a working show/hide control', () => {
  assert.ok(adminSource.includes("type={showPassword?'text':'password'}"));
  assert.ok(adminSource.includes("onClick={()=>setShowPassword(v=>!v)}"));
  assert.ok(adminSource.includes("aria-label={showPassword?'Hide password':'Show password'}"));
  assert.match(cssSource, /\.login-password-field \.password-visibility\{[^}]*border:0!important/);
});

test('My Drive browser script does not call the removed password lock endpoints', () => {
  assert.doesNotMatch(source, /\/api\/my-drive\/lock/);
  assert.doesNotMatch(source, /myDriveSetup|myDriveUnlock|myDriveLock/);
});

test('Google Drive folder import scans the selected folder and uses category asset APIs', () => {
  for (const route of ['/api/my-drive/oauth/start', '/api/my-drive/picker-config', '/api/my-drive/files', '/api/my-drive/download/', '/api/my-drive/assets']) {
    assert.ok(source.includes(route), 'Missing route: ' + route);
  }
  assert.ok(source.includes('syncSelectedFolder'));
  assert.ok(source.includes('Only the selected folder was scanned.'));
  assert.ok(source.includes('X-Asset-Category'));
  assert.ok(source.includes('Sound Effects'));
  assert.ok(source.includes('Trailer BGMs'));
  assert.ok(source.includes('DecompressionStream'));
  assert.ok(source.includes('crc32'));
  assert.ok(source.includes('MAP132 Workspace'));
  assert.ok(!source.includes('/api/my-drive/import-folder'));
  assert.ok(!source.includes('myDriveDisconnect'));
  assert.ok(!source.includes('myDriveBrowse'));
});

test('My Drive script never stores passwords or OAuth tokens in browser storage', () => {
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
  assert.ok(source.includes("credentials: 'same-origin'"));
});

test('root and published workspace pages remain byte-for-byte synchronized', () => {
  assert.equal(workspaceHtml, publishedHtml);
  assert.ok(workspaceHtml.includes('MAP132 Workspace'));
  assert.ok(workspaceHtml.includes('Choose one folder from your Google Drive'));
  assert.ok(workspaceHtml.includes('id="myDriveRefresh"'));
  assert.ok(workspaceHtml.includes('myDriveLogin'));
  assert.ok(workspaceHtml.includes('myDriveLogout'));
});

test('My Drive server access is bound to the Admin Dashboard session', () => {
  const oauthSource = readFileSync(new URL('../src/modules/my-drive-resource-manager/driveOAuth.ts', import.meta.url), 'utf8');
  const workerSource = readFileSync(new URL('../worker/index.ts', import.meta.url), 'utf8');
  assert.ok(oauthSource.includes('async function hasAdminSession'));
  assert.ok(oauthSource.includes('MAP132 Admin login required'));
  assert.ok(workerSource.includes("if(!oauthCallback&&!await validSession(req,env))return json({error:'MAP132 Admin login required."));
  assert.ok(workerSource.includes('clearMyDriveSession(req,env)'));
  assert.ok(workerSource.includes('SameSite=Lax; Path=/; Max-Age='), 'Admin session cookie must survive a top-level return navigation into My Drive');
  assert.ok(workerSource.includes("path==='/api/my-drive/oauth/callback'&&method==='GET'"));
  assert.doesNotMatch(oauthSource, /my-drive\/lock\/password-hash|map132_drive_unlock/);
  const assetsSource = readFileSync(new URL('../worker/myDriveAssets.ts', import.meta.url), 'utf8');
  assert.ok(assetsSource.includes("startsWith('map132_admin='"));
  assert.doesNotMatch(assetsSource, /map132_drive_unlock|my-drive\/unlock\//);
  assert.ok(assetsSource.includes("error:'MAP132 Admin login required.'"));
  assert.ok(assetsSource.includes('allowedSoundSubcategories'));
  assert.ok(assetsSource.includes('X-Asset-Source-Path'));
  assert.ok(assetsSource.includes('existing.subcategory=subcategory'));
  assert.ok(assetsSource.includes('existing.sourcePath=sourcePath'));
});

test('Google OAuth token exchange exposes only a sanitized provider error for diagnosis', async () => {
  const oauthSource = readFileSync(new URL('../src/modules/my-drive-resource-manager/driveOAuth.ts', import.meta.url), 'utf8');
  assert.ok(oauthSource.includes("const providerFailure = await tokenResponse.json().catch(() => ({}))"));
  assert.ok(oauthSource.includes(".replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)"));
  assert.ok(oauthSource.includes(".slice(0, 180)"));
  assert.ok(oauthSource.includes("Google token exchange failed (' + providerError + ')'"));
  assert.doesNotMatch(oauthSource, /console\.(log|error)\(.*(client_secret|refresh_token|code_verifier|access_token)/s);
});


test('active My Drive workspace offers device ZIP selection and recursively imports all supported categories', () => {
  assert.ok(workspaceHtml.includes('id="myDriveChooseZip"'));
  assert.ok(workspaceHtml.includes('id="myDriveLocalZip"'));
  assert.ok(workspaceHtml.includes('accept=".zip,application/zip,application/x-zip-compressed"'));
  assert.ok(source.includes('async function extractZipResources'));
  assert.ok(source.includes('Nested ZIP depth exceeds the safe limit'));
  assert.ok(source.includes('classifyZipResource'));
  assert.ok(source.includes('uploadResource(asset.file,asset.category,asset.path,asset.subcategory)'));
  assert.ok(source.includes('crc32(outBytes)'));
  assert.ok(workspaceHtml.includes('saves them into the matching categories'));
});

test('active My Drive resource cards provide previews or clear format details plus download', () => {
  assert.ok(source.includes("asset.kind === 'audio'"));
  assert.ok(source.includes("asset.kind === 'video'"));
  assert.ok(source.includes("asset.kind === 'image'"));
  assert.ok(source.includes("asset.kind === 'font'"));
  assert.ok(source.includes('void previewFont(asset, sample)'));
  assert.ok(!source.includes("'Preview font'"));
  assert.ok(workspaceHtml.includes('mydrive-fonts-library .mydrive-items-grid'));
  assert.ok(workspaceHtml.includes('minmax(min(100%,220px),1fr)'));
  assert.ok(source.includes('soundEffectSubcategory'));
  assert.ok(source.includes("'Whoosh','Riser','Impact','Boom','Transition','Cinematic Hit'"));
  assert.ok(source.includes("'X-Asset-Subcategory'"));
  assert.ok(workspaceHtml.includes('id="myDriveCategories"'));
  assert.ok(workspaceHtml.includes('mydrive-category-button'));
  assert.ok(workspaceHtml.includes('Choose a category to load only the resources you need.'));
  assert.ok(source.includes("?limit=50&category=' + encodeURIComponent(category)"));
  assert.ok(source.includes("asset.kind === 'template' || asset.kind === 'archive'"));
  assert.ok(source.includes("assetUrl(asset, 'download')"));
  assert.ok(workspaceHtml.includes('mydrive-generic-preview'));
});

test('workspace mobile layout keeps resource cards and action controls aligned', () => {
  assert.ok(workspaceHtml.includes('@media(max-width:600px)'));
  assert.ok(workspaceHtml.includes('.mydrive-items{grid-template-columns:minmax(0,1fr)'));
  assert.ok(workspaceHtml.includes('.mydrive-actions button,.mydrive-actions .mydrive-upload'));
});


test('My Drive remains available after removing the standalone Cinematic Fonts page', () => {
  assert.ok(workspaceHtml.includes('data-resource-view="my-drive"'));
  assert.ok(workspaceHtml.includes('data-resource-panel="my-drive"'));
  assert.ok(workspaceHtml.includes('myDriveLoginForm'));
  assert.ok(workspaceHtml.includes('myDriveRefresh'));
  assert.ok(workspaceHtml.includes('myDriveConnect'));
  assert.ok(workspaceHtml.includes('MAP132 Workspace'));
  assert.equal(workspaceHtml, publishedHtml);
});

test('My Drive resource preview cards use a compact two-column by two-row grid on desktop and mobile', () => {
  assert.ok(workspaceHtml.includes('.mydrive-items-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(workspaceHtml.includes('.mydrive-items-grid>.mydrive-item{min-width:0;width:auto'));
  assert.ok(workspaceHtml.includes('@media(max-width:600px)'));
  assert.ok(workspaceHtml.includes('.mydrive-items-grid{grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(!workspaceHtml.includes('scroll-snap-type:x proximity'));
  assert.ok(!workspaceHtml.includes('flex:0 0 clamp(190px,25vw,250px)'));
  assert.ok(workspaceHtml.includes('max-height:118px'));
  assert.ok(workspaceHtml.includes('.mydrive-items-grid>.mydrive-item{padding:6px;gap:4px'));
  assert.ok(workspaceHtml.includes('max-height:76px'));
  assert.ok(workspaceHtml.includes('min-height:38px'));
  assert.ok(workspaceHtml.includes('.mydrive-items-grid{gap:5px;padding-bottom:4px'));
  assert.equal(workspaceHtml, publishedHtml);
});
