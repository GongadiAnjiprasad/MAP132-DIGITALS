import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('hero showcase uses only published Drive videos and never loads stock/demo thumbnails', () => {
  const html = read('../index.html');
  const source = read('../src/HomeSlider.tsx');
  assert.ok(source.includes("src={'/api/portfolio/video/' + encodeURIComponent(driveVideo.driveFileId)}"));
  assert.ok(source.includes('ms-service-tile-empty'));
  assert.ok(source.includes('aria-disabled={!driveVideos.length}'));
  assert.ok(!source.includes('demoHeroVideos'));
  assert.ok(!source.includes('heroDemoPreview'));
  assert.ok(!source.includes('DEMO_SHOWCASE'));
  assert.ok(!source.includes('pexels.com'));
  assert.ok(!html.includes('images.unsplash.com'));
});

test('font stylesheet is preloaded without a stock image request', () => {
  const html = read('../index.html');
  const css = read('../src/index.css');
  assert.ok(html.includes('href="https://fonts.googleapis.com"'));
  assert.ok(html.includes('rel="preload" as="style"'));
  assert.ok(!html.includes('images.unsplash.com'));
  assert.ok(!css.includes("@import url('https://fonts.googleapis.com"));
});

test('brand logo uses generated transparent WebP while retaining PNG fallback', () => {
  const app = read('../src/App.tsx');
  const slider = read('../src/HomeSlider.tsx');
  const workflow = read('../.github/workflows/deploy.yml');
  assert.ok(app.includes("DEFAULT_BRAND_LOGO = '/resources/Logo.webp'"));
  assert.ok(app.includes("LEGACY_BRAND_LOGO = '/resources/Logo.png'"));
  assert.ok(slider.includes('/resources/Logo.webp'));
  assert.ok(workflow.includes('sharp-cli@6.1.0'));
  assert.ok(workflow.includes('test -s public/resources/Logo.webp'));
  assert.ok(workflow.includes('resize 276'));
  assert.ok(workflow.includes('-q 85 --alphaQuality 90'));
});

test('feedback launcher reveal avoids animated layout and paint-heavy properties', () => {
  const css = read('../src/index.css');
  const start = css.indexOf('/* MAP132 Royal Gold feedback launcher');
  const end = css.indexOf('/*', start + 10);
  const block = css.slice(start, end < 0 ? undefined : end);
  assert.ok(!block.includes('animation:royal-feedback-glow'));
  assert.ok(!block.includes('transition:width'));
  assert.ok(!block.includes('transition:max-width'));
  assert.ok(!block.includes('transition:box-shadow'));
  assert.ok(block.includes('transform:scaleX(.36)'));
  assert.ok(block.includes('transition:transform'));
  assert.ok(!block.includes('transition:font-size'));
  assert.ok(!block.includes('transition:flex-basis'));
  assert.ok(!block.includes('transition:padding'));
});

test('font CSS is non-blocking and LCP stylesheet is preloaded without stock images', () => {
  const html = read('../index.html');
  const css = read('../src/index.css');
  assert.ok(html.includes('href="https://fonts.googleapis.com"'));
  assert.ok(html.includes('rel="preload" as="style"'));
  assert.ok(!html.includes('images.unsplash.com'));
  assert.ok(!css.includes("@import url('https://fonts.googleapis.com"));
});
test('SVG and HTML favicon references use the optimized logo, not the 3.5 MB PNG', () => {
  const favicon = read('../public/resources/map132-favicon.svg');
  const html = read('../index.html');
  assert.ok(favicon.includes('DIGITALS'));
  assert.ok(favicon.includes('fill="#D5AA66"'));
  assert.ok(favicon.includes('prefers-color-scheme: light'));
  assert.ok(html.includes('href="/resources/map132-favicon.svg"'));
  assert.ok(read('../src/App.tsx').includes("link[rel=\"icon\"]"));
});

test('Drive portfolio descriptions never expose raw folder paths', () => {
  const source = read('../src/modules/drive-portfolio/drivePortfolio.ts');
  assert.ok(source.includes('description: descriptionForCategory(category)'));
  assert.ok(!source.includes('description: candidate.relativePath'));
  assert.ok(source.includes('Vertical short-form edit · MAP132 DIGITALS selected work'));
});

test('empty portfolio categories remain discoverable and use Coming Soon labels', () => {
  const source = read('../src/HomeSlider.tsx');
  assert.ok(source.includes("'COMING SOON'"));
  assert.ok(source.includes('workCategoryCards.find(category => category.id === activeProjectCategory)'));
  assert.ok(source.includes('New projects will appear here when published.'));
});

test('Drive video playback accepts supported video files with generic Drive MIME metadata', () => {
  const source = read('../worker/index.ts');
  assert.ok(source.includes("fields','id,name,mimeType,trashed"));
  assert.ok(source.includes('supportedVideoExtension'));
  assert.ok(source.includes("extension==='webm'?'video/webm'"));
});

test('portfolio videos do not compete with the initial page load before playback', () => {
  const source = read('../src/HomeSlider.tsx');
  assert.ok(source.includes('controls playsInline preload="none"'));
});
test('generic Drive reel filenames receive clean public-facing titles', () => {
  const source = read('../src/modules/drive-portfolio/drivePortfolio.ts');
  assert.ok(source.includes("label = category === 'Reels & Shorts' ? 'Instagram Reel'"));
  assert.ok(source.includes('title: titleFromFileName(candidate.fileName, category)'));
});
