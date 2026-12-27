/**
 * MAP132 DIGITALS — exclusive portfolio video playback.
 *
 * The portfolio grid renders several <video controls> elements at once. The browser
 * lets every one of them play simultaneously, so starting a second video leaves the
 * first one running in the background. This module keeps playback exclusive: when a
 * portfolio video starts, every other portfolio video is paused.
 *
 * It uses a Set of the currently playing elements (rather than a single "active"
 * reference) so a detached element — e.g. a preview modal that unmounts mid-play —
 * never lingers as a stale handle.
 */

const playingVideos = new Set<HTMLVideoElement>();

/**
 * Pause every other portfolio video, then mark `video` as the active one.
 * Safe to call from any portfolio/preview <video> onPlay handler.
 */
export function pauseOtherPortfolioVideos(video: HTMLVideoElement): void {
  for (const other of playingVideos) {
    if (other === video) continue;
    // A video whose element has been removed from the DOM can no longer be
    // controlled; drop it so it never blocks the next playback.
    if (!other.isConnected) {
      playingVideos.delete(other);
      continue;
    }
    if (!other.paused) {
      try {
        other.pause();
      } catch {
        // An already-detached or otherwise unpausable element is harmless here.
      }
    }
  }
  playingVideos.add(video);
}

/** Remove `video` from the active set (call on pause/ended/unmount). */
export function releasePortfolioVideo(video: HTMLVideoElement): void {
  playingVideos.delete(video);
}
