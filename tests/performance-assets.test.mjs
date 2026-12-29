import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('hero showcase uses only published Drive videos and never loads stock/demo thumbnails', () => {
  const html = read('../index.html');
  const source = read('../src/HomeSlider.tsx');
  assert.ok(source.includes("src={customPosterFor(driveVideo) || '/api/portfolio/poster/' + encodeURIComponent(driveVideo.driveFileId)}"));
  assert.ok(source.includes("loading={index === 0 ? 'eager' : 'lazy'}"));
  assert.ok(source.includes('decoding="async"'));
  assert.ok(!source.includes('muted autoPlay loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1}'));
  assert.ok(source.includes('ms-service-tile-empty'));
  assert.ok(source.includes('aria-disabled={!driveVideos.length}'));
  assert.ok(!source.includes('demoHeroVideos'));
  assert.ok(!source.includes('heroDemoPreview'));
  assert.ok(!source.includes('DEMO_SHOWCASE'));
  assert.ok(!source.includes('pexels.com'));
  assert.equal((html.match(/https:\/\/images\.unsplash\.com/g) || []).length, 0, 'the initial HTML must not request decorative stock imagery');
  assert.ok(!html.includes('https://images.unsplash.com'));
});

test('font stylesheet is preloaded without a stock image request', () => {
  const html = read('../index.html');
  const css = read('../src/index.css');
  assert.ok(html.includes('href="https://fonts.googleapis.com"'));
  assert.ok(html.includes('rel="preload" as="style"'));
  assert.equal((html.match(/https:\/\/images\.unsplash\.com/g) || []).length, 0, 'the initial HTML must not request decorative stock imagery');
  assert.ok(!html.includes('https://images.unsplash.com'));
  assert.ok(!css.includes("@import url('https://fonts.googleapis.com"));
});

test('website does not include a discontinued graphic logo; only a generic play-button favicon is linked', () => {
  const app=read('../src/App.tsx');
  const html=read('../index.html');
  assert.ok(!app.includes('map132-favicon.svg'));
  assert.ok(html.includes('rel="icon" type="image/svg+xml" href="/favicon.svg"'));
  assert.ok(!html.includes('map132-favicon.svg'));
  assert.ok(!app.includes('<BrandLogo'));
});

test('feedback launcher reveal avoids animated layout and paint-heavy properties', () => {
  const css = read('../src/FeedbackWidget.css');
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
  assert.equal((html.match(/https:\/\/images\.unsplash\.com/g) || []).length, 0, 'the initial HTML must not request decorative stock imagery');
  assert.ok(!html.includes('https://images.unsplash.com'));
  assert.ok(!css.includes("@import url('https://fonts.googleapis.com"));
});
test('HTML links only the generic play-button favicon, not a logo favicon file', () => {
  const html=read('../index.html');
  assert.ok(!html.includes('map132-favicon.svg'));
  assert.ok(html.includes('href="/favicon.svg"'));
  assert.ok(html.includes('href="/apple-touch-icon.png"'));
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


test('hero showcase uses cached poster images and keeps video streams out of initial tile loading', () => {
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  assert.ok(source.includes("'/api/portfolio/poster/' + encodeURIComponent(driveVideo.driveFileId)"));
  assert.ok(!source.includes("src={'/api/portfolio/video/' + encodeURIComponent(driveVideo.driveFileId)} muted autoPlay"));
  assert.ok(source.includes("src={'/api/portfolio/video/' + encodeURIComponent(heroDrivePreview.driveFileId)} controls autoPlay"));
  assert.ok(css.includes('w=480&q=50'));
  assert.ok(css.includes('w=900&q=78'), 'service imagery uses the upgraded delivery size and quality');
  assert.ok(!css.includes('w=1800&q=82'));
  for (const id of ['home', 'work', 'services', 'studio', 'contact']) {
    assert.ok(source.includes(`id="${id}"`), `vertical section ${id} should be addressable`);
  }
  assert.equal((source.match(/data-active="true"/g) || []).length, 5, 'every vertical section exposes its visual treatment');
  assert.ok(!css.includes('w=1800&q=80'));
});


test('homepage HTML does not preconnect or preload decorative stock imagery', () => {
  const html = read('../index.html');
  assert.ok(!html.includes('https://images.unsplash.com'));
});


test('public reviews wait until the offscreen feedback feed approaches the viewport', () => {
  const source = read('../src/HomeSlider.tsx');
  const reviewEffect = source.slice(source.indexOf('const [publicReviews'), source.indexOf('const visibleHomeReviews'));
  assert.ok(reviewEffect.includes('new IntersectionObserver('));
  assert.ok(reviewEffect.includes('rootMargin:\'0px\''));
  assert.ok(reviewEffect.includes('reviewsFeedRef'));
  assert.ok(reviewEffect.includes('window.setInterval(refresh,30000)'));
  assert.ok(!reviewEffect.includes('    refresh();'), 'reviews must not fetch during initial Home render');
  assert.ok(source.includes("lazy(() => import('./modules/feedback/FeedbackTranslation'))"));
});


test('homepage renders before the portfolio API resolves so API latency cannot gate the LCP shell', () => {
  const source = read('../src/App.tsx');
  assert.ok(source.includes('const [loading,setLoading] = useState(false);'));
  assert.ok(source.includes("api.get('/api/portfolio')"));
  assert.ok(source.includes('setContent({...defaults'));
});


test('secondary feedback UI and test-only video fixtures are split from the homepage entry bundle', () => {
  const app = read('../src/App.tsx');
  const feedback = read('../src/FeedbackWidget.tsx');
  assert.ok(app.includes("lazy(() => import('./FeedbackWidget'))"));
  assert.ok(app.includes("import('./videoFitDemoAssets')"));
  assert.ok(!app.includes("from './videoFitDemoAssets'"));
  assert.ok(!app.includes('function FeedbackWidget('));
  assert.ok(feedback.includes("from './api'"));
  assert.ok(feedback.includes('export default function FeedbackWidget()'));
});

test('footer text and Editor Workspace link use explicit high-contrast theme colours', () => {
  const css = read('../src/HomeSlider.css');
  assert.ok(css.includes('color:#a6a7a5'));
  assert.ok(css.includes('color:#e4d0a0'));
  assert.ok(css.includes('opacity:1;transition:border-color .2s,color .2s'));
  assert.ok(css.includes('color:#514c43'));
  assert.ok(css.includes('color:#65451d'));
  assert.ok(css.includes('.ms-studio-link:focus-visible'));
});


test('Home hero uses a CSS gradient and does not request a background image', () => {
  const html = read('../index.html');
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  const imagePreloads = html.match(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/gi) || [];
  assert.ok(imagePreloads.every(tag => tag.includes('href="/posters/')), 'only the local LCP poster may be preloaded');
  assert.ok(!html.includes('images.unsplash.com'));
  assert.ok(!source.includes('ms-home-background'));
  assert.ok(!css.includes('ms-home-background'));
  assert.ok(css.includes('.ms-home-page[data-active="true"]'));
  assert.ok(css.includes('radial-gradient'));
});

test('feedback widget waits until page load and browser idle time', () => {
  const app = read('../src/App.tsx');
  assert.ok(app.includes('requestIdleCallback'));
  assert.ok(app.includes('feedbackReady ?'));
  assert.ok(app.includes("window.addEventListener('load',enableFeedback"));
});

test('public reviews fetch only when the feedback feed enters the viewport', () => {
  const source = read('../src/HomeSlider.tsx');
  const reviewEffect = source.slice(source.indexOf('const [publicReviews'), source.indexOf('const visibleHomeReviews'));
  assert.ok(reviewEffect.includes("rootMargin:'0px'"));
});
