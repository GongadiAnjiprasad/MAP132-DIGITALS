import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('3D render proxy is protected by MAP132 admin session and Cloudflare Access', () => {
  const worker = read('../worker/index.ts');
  assert.ok(worker.includes("path.startsWith('/api/admin/3d/')"));
  assert.ok(worker.includes("if(!await validSession(req,env))return json({error:'MAP132 Admin login required.'},401)"));
  assert.ok(worker.includes('THREE_D_BACKEND_URL'));
  assert.ok(worker.includes('THREE_D_ACCESS_CLIENT_ID'));
  assert.ok(worker.includes('THREE_D_ACCESS_CLIENT_SECRET'));
  assert.ok(worker.includes("base.protocol!=='https:'"));
  assert.ok(worker.includes("'CF-Access-Client-Id'"));
  assert.ok(worker.includes("'CF-Access-Client-Secret'"));
  assert.ok(worker.includes("redirect:'manual'"));
  assert.ok(worker.includes("['Range','If-None-Match','If-Range']"));
});

test('3D proxy exposes only the required project, job, health and artifact operations', () => {
  const worker = read('../worker/index.ts');
  for (const route of [
    "route==='/health'",
    "route==='/projects'",
    "route==='/jobs'",
    '/jobs\\/([a-zA-Z0-9_-]{1,128})',
    '/artifacts\\/([a-zA-Z0-9_-]{1,128})\\/download'
  ]) assert.ok(worker.includes(route), 'missing allowlisted route: '+route);
  assert.ok(worker.includes('Unsupported 3D backend operation.'));
  assert.ok(worker.includes('3D job request is too large.'));
});

test('Editor Workspace submits real Blender jobs and only exposes a returned MP4 artifact', () => {
  const html = read('../workspace.html');
  assert.ok(html.includes('id="editorScenePrompt"'));
  assert.ok(html.includes("apiRequest('/projects'"));
  assert.ok(html.includes("apiRequest('/jobs'"));
  assert.ok(html.includes("'mp4_animation'"));
  assert.ok(html.includes("apiRequest('/jobs/'+encodeURIComponent(job.job_id)+'/artifacts')"));
  assert.ok(html.includes("String(item.type||'').toLowerCase().includes('mp4')"));
  assert.ok(html.includes("videoOutput.src=mediaUrl"));
  assert.ok(html.includes('No completed MP4 is available to download.'));
});

test('both Editor Workspace HTML copies stay byte-identical and preserve My Drive', () => {
  const primary = read('../workspace.html');
  const published = read('../public/workspace.html');
  assert.equal(primary, published);
  assert.ok(primary.includes('my-drive-resource-manager.js'));
  assert.ok(primary.includes('id="myDrivePanel"'));
});

test('3D integration documents the experimental upstream boundary and secure setup', () => {
  const docs = read('../docs/3d-production-integration.md');
  assert.ok(docs.includes('Ara 3D Studio'));
  assert.ok(docs.includes('not self-hosted under MAP132'));
  assert.ok(docs.includes('up to five scenes'));
  assert.ok(docs.includes('does not currently save its project or output into MAP132 My Drive automatically'));
});

test('Editor Workspace embeds Ara 3D Studio and hides the non-production demo', () => {
  const html = read('../workspace.html');
  assert.match(html, /ara-studio-integration/);
  assert.match(html, /https:\/\/ara3dgen\.com\/studio\//);
  assert.match(html, /ara-studio-frame/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /not stored in MAP132 My Drive automatically/);
  assert.match(html, /editor-studio-legacy\{display:none!important\}/);
});
