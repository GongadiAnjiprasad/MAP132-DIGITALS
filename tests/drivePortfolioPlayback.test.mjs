import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const worker = readFileSync(new URL('../worker/index.ts', import.meta.url), 'utf8');
const oauth = readFileSync(new URL('../src/modules/my-drive-resource-manager/driveOAuth.ts', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../src/AdminApp.tsx', import.meta.url), 'utf8');
const moduleUi = readFileSync(new URL('../src/modules/drive-portfolio/DrivePortfolioSync.tsx', import.meta.url), 'utf8');
const wrangler = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');

test('Drive video playback is restricted to items published in portfolio content', () => {
  assert.ok(worker.includes("item.kind==='video'&&item.source==='drive'&&item.driveFileId===fileId&&typeof item.driveFolderId==='string'"));
  assert.ok(worker.includes("if(!published)return json({error:'This video is not published in the MAP132 portfolio.'},404)"));
  assert.ok(worker.includes("startsWith('video/')"));
});

test('Drive poster endpoint proxies only published Google Drive thumbnails', () => {
  assert.ok(worker.includes("path.startsWith('/api/portfolio/poster/')"));
  assert.ok(worker.includes("fields','id,thumbnailLink,mimeType,trashed"));
  assert.ok(worker.includes("thumbnailUrl.hostname.endsWith('.googleusercontent.com')"));
  assert.ok(worker.includes("type.startsWith('image/')"));
  assert.ok(worker.includes('const fallbackPoster=()=>'));
  assert.ok(worker.includes('MAP132 DIGITALS</text>'));
  assert.ok(home.includes("poster={customPosterFor(item) || (item.source === 'drive' && item.driveFileId ? '/api/portfolio/poster/'"));
  assert.ok(home.includes("id: 'Brand Promotions'"));
  assert.ok(home.includes("id: 'Reels & Shorts'"));
  assert.ok(!home.includes("id: 'Advertisements'"));
  assert.ok(!home.includes("id: 'Insta Reels'"));
});

test('scheduled Drive sync normalizes file names, hides raw paths and accepts known video extensions', () => {
  assert.ok(worker.includes("description:descriptions[category]||descriptions['Other Projects']"));
  assert.ok(worker.includes("category==='Brand Promotions' ? 'Brand Promotion'"));
  assert.ok(worker.includes("/\\.(mp4|webm|mov|m4v)$/i.test(String(file.name||''))"));
  assert.ok(!worker.includes("description:file.relativePath"));
});

test('published Drive playback forwards byte-range requests for browser seeking', () => {
  assert.ok(worker.includes("const range=req.headers.get('Range')"));
  assert.ok(worker.includes('upstreamHeaders.Range=range'));
  assert.ok(worker.includes("'Content-Range'"));
  assert.ok(worker.includes("'Accept-Ranges'"));
});

test('public playback uses the encrypted OAuth refresh token and caches short-lived access tokens', () => {
  assert.ok(oauth.includes('export async function getPublishedDriveAccessToken'));
  assert.ok(oauth.includes("await env.MAP132_KV.get(REFRESH_TOKEN_KEY)"));
  assert.ok(oauth.includes("await decrypt<{ refresh_token: string }>(encryptedRefresh, env.MY_DRIVE_SESSION_SECRET)"));
  assert.ok(oauth.includes("const cacheKey = 'my-drive/published-access-token'"));
  assert.ok(oauth.includes("await encrypt({ access_token: token.access_token, expires_at: expiresAt }"));
});

test('Selected Work uses the same-origin stream instead of exposing private Drive preview links', () => {
  assert.ok(home.includes("'/api/portfolio/video/' + encodeURIComponent(item.driveFileId)"));
  assert.ok(home.includes("if (item.kind === 'video' && src) return <video"));
  assert.ok(home.includes('src={src}') && home.includes('controls playsInline preload="none"'), 'portfolio video source is attached immediately without eager downloading');
  assert.ok(!home.includes('src={started ? src : undefined}'), 'portfolio playback must not depend on delayed source attachment');
  assert.ok(admin.includes("'/api/portfolio/video/' + encodeURIComponent(item.driveFileId)"));
});

test('Admin sync and scheduled Drive auto-sync both refresh Selected Work safely', () => {
  assert.ok(moduleUi.includes('listDriveFolderRecursively'));
  assert.ok(moduleUi.includes('buildDrivePortfolioItems'));
  assert.ok(moduleUi.includes("fetch('/api/my-drive/portfolio-folder'"));
  assert.ok(moduleUi.includes('Sync now'));
  assert.ok(!moduleUi.includes("addEventListener('focus'"));
  assert.ok(worker.includes('async function syncDrivePortfolioScheduled'));
  assert.ok(worker.includes("controller.cron==='*/30 * * * *'"));
  assert.ok(wrangler.includes('crons = ["35 18 * * *", "*/30 * * * *"]'));
  assert.ok(worker.includes("my-drive/portfolio-last-auto-sync"));
  assert.ok(worker.includes('previous portfolio data was preserved'));
  assert.ok(moduleUi.includes('background sync checks it every 30 minutes'));
  assert.ok(oauth.includes("path === '/api/my-drive/portfolio-folder' && request.method === 'PUT'"));
  assert.ok(moduleUi.includes('Source Drive files are not changed.'));
  assert.ok(moduleUi.includes('Every supported video found in this selected folder becomes publicly playable'));
});

test('sync replaces only the selected folder records and keeps unrelated portfolio entries', () => {
  assert.ok(admin.includes('content.items.filter(item=>item.driveFolderId!==folderId)'));
});

test('Drive video players render graceful retry fallbacks on playback error', () => {
  assert.ok(home.includes('ms-video-fallback'));
  assert.ok(home.includes('ms-preview-fallback'));
  assert.ok(home.includes('Preview temporarily unavailable'));
  assert.ok(home.includes('onError={() => setFailedSrc(src)}'));
  assert.ok(home.includes("onError={event => { releasePortfolioVideo(event.currentTarget); ambientTheme.clearPlayback('preview-modal'); setPreviewVideoError(true); }}"));
  assert.ok(oauth.includes('safeEqual(signature, parts[1])'));
});
