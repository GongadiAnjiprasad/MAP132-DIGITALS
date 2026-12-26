/**
 * MAP132 DIGITALS — featured reel inline playback gate.
 *
 * The "FEATURED REEL & SERVICES" stage keeps its Drive poster as the base layer and
 * fades in a muted, looping stream once the stage is actually on screen. Two rules the
 * rest of the site depends on:
 *
 *  1. Nothing loads before the first paint settles (the poster must keep winning LCP).
 *  2. Visitors who asked for no motion, who told the browser to save data, or who are
 *     on a mobile-size viewport never see a video element at all — the stage stays
 *     exactly as it was designed (poster first; tap opens the preview modal). A muted
 *     loop on cellular costs tens of MB before first interaction.
 *
 * Pure helpers so the decisions stay unit-testable without a browser.
 */

/** Anything the gate needs from the host environment; all optional so SSR/tests can stub it. */
export type ReelPlaybackEnvironment = {
  matchMedia?: (query: string) => { matches?: boolean } | null;
  connection?: { saveData?: boolean; effectiveType?: string } | null;
  /** Only used by the scheduler: prefers requestIdleCallback when present. */
  requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
};

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** Mobile-size viewports stay poster-only: a looping stream costs tens of MB on
 *  cellular before the visitor ever asked to watch anything (measured in the
 *  2026-12-26 mobile Lighthouse audit: ~30 MB video transfer on first load).
 *  Tapping the stage still opens the same preview modal player. */
const MOBILE_VIEWPORT_QUERY = '(max-width: 760px)';

/** Should the featured reel stream inline at all? Poster-only visitors get `false`. */
export function shouldPlayFeaturedReelInline(env: ReelPlaybackEnvironment | undefined): boolean {
  if (!env || typeof env.matchMedia !== 'function') return false;
  try {
    if (env.matchMedia(REDUCED_MOTION_QUERY)?.matches === true) return false;
    if (env.matchMedia(MOBILE_VIEWPORT_QUERY)?.matches === true) return false;
    if (env.connection?.saveData === true) return false;
    // Aggressive data savers on 2g still pay for a looping stream.
    if (env.connection?.effectiveType === 'slow-2g' || env.connection?.effectiveType === '2g') return false;
  } catch {
    return false;
  }
  return true;
}

/** How the deferred load is armed, so the caller cancels with the matching API. */
export type ReelLoadHandle = { kind: 'idle' | 'timer'; id: number };

/**
 * Run `callback` once the browser is idle (fallback: a short timer). The reel never
 * competes with the first paint, which is why this is deferred instead of immediate.
 */
export function scheduleFeaturedReelLoad(
  env: ReelPlaybackEnvironment | undefined,
  callback: () => void,
  options: { idleTimeout?: number; fallbackDelay?: number } = {}
): ReelLoadHandle | null {
  if (typeof callback !== 'function') return null;
  const idleTimeout = options.idleTimeout ?? 1600;
  const fallbackDelay = options.fallbackDelay ?? 1200;
  if (env && typeof env.requestIdleCallback === 'function') {
    try {
      const id = env.requestIdleCallback(() => {
        if (shouldPlayFeaturedReelInline(env)) callback();
      }, { timeout: idleTimeout });
      return typeof id === 'number' ? { kind: 'idle', id } : null;
    } catch {
      /* fall through to the timer */
    }
  }
  const globalWithTimeout = globalThis as { setTimeout?: (fn: () => void, ms: number) => unknown };
  if (typeof globalWithTimeout.setTimeout !== 'function') return null;
  const id = Number(globalWithTimeout.setTimeout(() => {
    if (shouldPlayFeaturedReelInline(env)) callback();
  }, fallbackDelay));
  return Number.isFinite(id) ? { kind: 'timer', id } : null;
}

/** Cancel a pending deferred load; safe to call with a null handle. */
export function cancelFeaturedReelLoad(
  env: ReelPlaybackEnvironment | undefined,
  handle: ReelLoadHandle | null
): void {
  if (!handle) return;
  try {
    if (handle.kind === 'idle') {
      const win = (typeof globalThis !== 'undefined' ? globalThis : {}) as {
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(handle.id);
      return;
    }
    const win = (typeof globalThis !== 'undefined' ? globalThis : {}) as { clearTimeout?: (id: number) => void };
    if (typeof win.clearTimeout === 'function') win.clearTimeout(handle.id);
  } catch {
    void env;
  }
}

/** Visibility rule for the inline loop: on screen, no modal open, tab focused. */
export function isFeaturedReelPlaybackAllowed(input: {
  inView: boolean;
  modalOpen: boolean;
  documentHidden: boolean;
}): boolean {
  return input.inView === true && input.modalOpen === false && input.documentHidden === false;
}
