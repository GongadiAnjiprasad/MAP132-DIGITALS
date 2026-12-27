import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pauseOtherPortfolioVideos, releasePortfolioVideo } from '../src/portfolioVideoSync.ts';

const home = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');

/** Minimal HTMLVideoElement stand-in: only the surface the registry touches. */
function fakeVideo({ paused = false, isConnected = true } = {}) {
  return {
    paused,
    isConnected,
    pauseCalls: 0,
    pause() {
      this.pauseCalls += 1;
      this.paused = true;
    },
  };
}

test('starting a second portfolio video pauses the first one', () => {
  const first = fakeVideo();
  const second = fakeVideo();

  pauseOtherPortfolioVideos(first);
  assert.equal(first.paused, false); // registering alone does not pause itself

  pauseOtherPortfolioVideos(second);
  assert.equal(first.paused, true);
  assert.equal(first.pauseCalls, 1);
  assert.equal(second.paused, false);
  assert.equal(second.pauseCalls, 0);

  releasePortfolioVideo(first);
  releasePortfolioVideo(second);
});

test('a released video is no longer paused by later playback', () => {
  const first = fakeVideo();
  const second = fakeVideo();

  pauseOtherPortfolioVideos(first);
  releasePortfolioVideo(first);

  pauseOtherPortfolioVideos(second);
  assert.equal(first.pauseCalls, 0);
  assert.equal(first.paused, false);

  releasePortfolioVideo(second);
});

test('an already-paused video is not paused again', () => {
  const first = fakeVideo({ paused: true });
  const second = fakeVideo();

  pauseOtherPortfolioVideos(first);
  pauseOtherPortfolioVideos(second);
  assert.equal(first.pauseCalls, 0);

  releasePortfolioVideo(first);
  releasePortfolioVideo(second);
});

test('a detached video element is dropped instead of paused', () => {
  const first = fakeVideo();
  const second = fakeVideo();

  pauseOtherPortfolioVideos(first);
  first.isConnected = false;
  pauseOtherPortfolioVideos(second);
  assert.equal(first.pauseCalls, 0);

  // Even after "reconnecting" it stays dropped: it was pruned from the registry,
  // and releasing it is a harmless no-op.
  first.isConnected = true;
  releasePortfolioVideo(first);
  pauseOtherPortfolioVideos(fakeVideo());
  assert.equal(first.pauseCalls, 0);
});

test('public portfolio and preview players both use exclusive playback', () => {
  // Grid player (ProjectPreview) and the showcase preview modal must both hand
  // their element to the registry on play and release it on pause/end, so only
  // one portfolio video can sound at a time.
  assert.ok(home.includes('onPlay={event => pauseOtherPortfolioVideos(event.currentTarget)}'));
  assert.ok(home.includes('pauseOtherPortfolioVideos(event.currentTarget); ambientTheme.setPlayback'));
  assert.ok(home.includes('onPause={event => releasePortfolioVideo(event.currentTarget)}'));
  assert.ok(home.includes("from './portfolioVideoSync'"));
});
