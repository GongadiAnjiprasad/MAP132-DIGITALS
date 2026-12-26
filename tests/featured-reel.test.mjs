import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

const {
  cancelFeaturedReelLoad,
  isFeaturedReelPlaybackAllowed,
  scheduleFeaturedReelLoad,
  shouldPlayFeaturedReelInline,
} = await import('../src/featuredReelPlayback.ts');

const env = ({ motion = false, mobile = false, saveData, effectiveType, idle = false } = {}) => {
  const built = {
    matchMedia: query => ({
      matches: query.includes('prefers-reduced-motion') ? motion : query.includes('max-width') ? mobile : false,
    }),
    connection: saveData === undefined && effectiveType === undefined ? undefined : { saveData, effectiveType },
  };
  if (idle) {
    built.requestIdleCallback = callback => {
      built.__idle = callback;
      return 4242;
    };
  }
  return built;
};

test('the featured reel stays poster-only for motion-sensitive, mobile, data-saver and 2g visitors', () => {
  assert.equal(shouldPlayFeaturedReelInline(env()), true, 'default (desktop) visitors get the inline loop');
  assert.equal(shouldPlayFeaturedReelInline(env({ mobile: true })), false, 'mobile viewports stay poster-only (no cellular loop download)');
  assert.equal(shouldPlayFeaturedReelInline(env({ motion: true })), false, 'reduced motion must not stream');
  assert.equal(shouldPlayFeaturedReelInline(env({ saveData: true })), false, 'save data must not stream');
  assert.equal(shouldPlayFeaturedReelInline(env({ effectiveType: '2g' })), false, 'slow networks must not stream');
  assert.equal(shouldPlayFeaturedReelInline(env({ effectiveType: '4g' })), true);
});

test('the gate fails closed without a browser environment', () => {
  assert.equal(shouldPlayFeaturedReelInline(undefined), false, 'SSR has no matchMedia');
  assert.equal(shouldPlayFeaturedReelInline({}), false);
  assert.equal(
    shouldPlayFeaturedReelInline({ matchMedia: () => { throw new Error('blocked'); } }),
    false,
    'a throwing matchMedia must not crash the slider'
  );
});

test('the inline reel is armed only after the browser settles, and honours the gate at fire time', () => {
  const idleEnv = env({ idle: true });
  let armed = 0;
  const handle = scheduleFeaturedReelLoad(idleEnv, () => { armed += 1; });
  assert.deepEqual(handle, { kind: 'idle', id: 4242 }, 'requestIdleCallback is preferred');
  assert.equal(armed, 0, 'nothing is armed synchronously — the poster keeps the first paint');
  idleEnv.__idle();
  assert.equal(armed, 1, 'the idle callback arms the stream');

  const motionEnv = env({ idle: true, motion: true });
  let blocked = 0;
  scheduleFeaturedReelLoad(motionEnv, () => { blocked += 1; });
  motionEnv.__idle();
  assert.equal(blocked, 0, 'a motion preference set late still blocks the stream');
});

test('the deferred arming falls back to a timer and both paths cancel cleanly', async () => {
  let armed = 0;
  const handle = scheduleFeaturedReelLoad(env(), () => { armed += 1; }, { fallbackDelay: 5 });
  assert.equal(handle.kind, 'timer');
  assert.equal(armed, 0);
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(armed, 1, 'timer fallback still arms the reel');

  let idleCancelled = 0;
  globalThis.cancelIdleCallback = () => { idleCancelled += 1; };
  const idleHandle = scheduleFeaturedReelLoad(env({ idle: true }), () => {});
  cancelFeaturedReelLoad(undefined, idleHandle);
  assert.equal(idleCancelled, 1, 'idle handles cancel through cancelIdleCallback');

  let timerCancelled = 0;
  const originalClear = globalThis.clearTimeout;
  globalThis.clearTimeout = () => { timerCancelled += 1; };
  cancelFeaturedReelLoad(undefined, { kind: 'timer', id: 99 });
  globalThis.clearTimeout = originalClear;
  assert.equal(timerCancelled, 1, 'timer handles cancel through clearTimeout');
  assert.doesNotThrow(() => cancelFeaturedReelLoad(undefined, null));
});

test('playback runs only when on screen, outside a modal and with the tab focused', () => {
  assert.equal(isFeaturedReelPlaybackAllowed({ inView: true, modalOpen: false, documentHidden: false }), true);
  assert.equal(isFeaturedReelPlaybackAllowed({ inView: false, modalOpen: false, documentHidden: false }), false, 'slide away and it pauses');
  assert.equal(isFeaturedReelPlaybackAllowed({ inView: true, modalOpen: true, documentHidden: false }), false, 'the single modal player wins');
  assert.equal(isFeaturedReelPlaybackAllowed({ inView: true, modalOpen: false, documentHidden: true }), false, 'background tabs stop streaming');
});

test('the slider wires the inline reel without controls, sound or a markup rewrite', () => {
  const slider = read('../src/HomeSlider.tsx');
  const videoBlock = slider.slice(slider.indexOf('className="ms-showreel-video"'), slider.indexOf('onError={() => setReelInlineFailed(true)}'));
  assert.ok(videoBlock.length > 20, 'the inline video element must exist');
  for (const attribute of ['muted', 'playsInline', 'loop', 'preload="metadata"', 'aria-hidden="true"']) {
    assert.ok(videoBlock.includes(attribute), `inline reel must declare ${attribute}`);
  }
  assert.equal(videoBlock.includes('controls'), false, 'a controls-bearing video inside a button is invalid markup');
  assert.match(slider, /data-reel-inline=\{reelInlineLive \? 'live' : reelInlineMounted \? 'loading' : 'poster'\}/);
  assert.ok(slider.includes('src={reelStreamSrc}'), 'the element consumes the resolved stream source');
  assert.ok(slider.includes("'/api/portfolio/video/' + encodeURIComponent(reelDriveFileId)"), 'reuses the existing Drive stream route');
  assert.match(
    slider,
    /const reelStreamSrc = import\.meta\.env\.DEV && featuredShowreel\?\.mediaUrl/,
    'only the dev fixture may bypass the Drive proxy'
  );
  assert.ok(slider.includes('className="ms-showreel-media"'), 'the poster image stays mounted as the fallback');
});

test('the local reel fixture is dev-only and never reaches a deployed bundle', () => {
  const app = read('../src/App.tsx');
  assert.match(
    app,
    /const reelDemoEnabled = import\.meta\.env\.DEV && new URLSearchParams\(window\.location\.search\)\.get\('reel-demo'\) === '1'/,
    'the fixture must be gated behind import.meta.env.DEV'
  );
  assert.match(app, /source:'drive',driveFileId:`demo-reel-\$\{index\}-a`/, 'fixtures look like published Drive entries');
  assert.match(app, /mediaUrl:landscapeDemoVideo/, 'fixtures reuse the bundled demo clip');
});

test('the inline reel keeps a single on-screen player and never touches ambient accent state', () => {
  const slider = read('../src/HomeSlider.tsx');
  assert.equal(slider.includes("setPlayback(serviceCards[featuredShowreelIndex]"), false, 'idle looping must not repaint the site accent');
  assert.match(slider, /if \(!allowed\) \{ video\.pause\(\); return; \}/, 'the loop pauses instead of stacking players');
  assert.match(slider, /name === 'NotAllowedError'\) return;/, 'a blocked autoplay must not permanently kill the reel');
});

test('the premium sheet fades the reel in only once frames are flowing', () => {
  const css = read('../src/HomeSliderPremium.css');
  const base = css.match(/\.ms-showreel-stage \.ms-showreel-video\{([^}]*)\}/);
  assert.ok(base, 'the inline video must be styled');
  assert.match(base[1], /opacity:\s*0/, 'hidden until it actually plays');
  assert.match(base[1], /pointer-events:\s*none/, 'never blocks the Watch Reel click');
  assert.match(css, /\[data-reel-inline="live"\] \.ms-showreel-video\{opacity:1\}/);
  assert.match(css, /\[data-reel-inline="live"\] \.ms-showreel-media\{animation:none\}/);
});
