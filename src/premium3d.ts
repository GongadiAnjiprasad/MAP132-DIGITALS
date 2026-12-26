/**
 * MAP132 DIGITALS — premium 3D interaction layer (visual only).
 *
 * Adds pointer-driven tilt, a specular highlight that tracks the cursor, a GPU-moved
 * gold key light, and reveal-on-scroll for the public HomeSlider. Nothing here changes
 * markup, routing, media or data behaviour; every effect degrades to a plain static
 * render when JavaScript is unavailable or the visitor prefers reduced motion.
 *
 * Styles live in HomeSlider3D.css (loaded last).
 */

const SITE_SELECTOR = '.map132-slider-site';
const PAGE_SELECTOR = '.ms-page';

/** Cards that tilt toward the cursor: [selector, maximum degrees]. */
const TILT_TARGETS: ReadonlyArray<readonly [string, number]> = [
  ['.ms-service-tile', 7],
  ['.ms-service-detail', 5],
  ['.ms-review-card', 5],
  ['.ms-process-grid article', 5],
  ['.ms-studio-extra article', 5],
  ['.ms-project-frame', 6],
];

/** Blocks that fade + rise into view as they reach the viewport. */
const REVEAL_SELECTOR = [
  '.ms-page-heading',
  '.ms-intro',
  '.ms-home-actions',
  '.ms-home-proof',
  '.ms-service-tile',
  '.ms-service-detail',
  '.ms-project-card',
  '.ms-review-card',
  '.ms-process-grid article',
  '.ms-studio-extra article',
  '.ms-skills',
  '.ms-skill-list span',
  '.ms-studio-brief',
  '.ms-service-includes',
  '.ms-sample-banner',
  '.ms-home-review-invite',
  '.ms-home-review-feed',
  '.ms-contact-panel',
].join(',');

/** DOM churn on this app is constant (feeds, sliders); re-scan at most this often. */
const REFRESH_COOLDOWN_MS = 240;

type LayerOptions = { tilt: boolean; reveal: boolean; ambient: boolean };
type Binding = { target: EventTarget; type: string; handler: EventListener };

const tiltMaxFor = (element: Element): number | null => {
  for (const [selector, max] of TILT_TARGETS) {
    if (element.matches(selector)) return max;
  }
  return null;
};

class Premium3DSite {
  readonly site: HTMLElement;

  private readonly options: LayerOptions;
  private readonly bindings: Binding[] = [];
  private readonly tiltBound = new WeakSet<Element>();
  private readonly revealed = new WeakSet<Element>();
  private revealObserver: IntersectionObserver | null = null;
  private sweepFrame = 0;
  private lightFrame = 0;
  private lightPoint = { x: 0, y: 0 };
  private lightApplied = { x: Number.NaN, y: Number.NaN };
  private lightElement: HTMLElement | null = null;
  private lightClip: HTMLElement | null = null;
  private destroyed = false;

  constructor(site: HTMLElement, options: LayerOptions) {
    this.site = site;
    this.options = options;

    // The key light only tracks a pointer that exists, so it shares the fine-pointer gate.
    if (options.ambient && options.tilt) this.setupLight();
    if (options.tilt) this.bind(site, 'pointerover', this.onDelegateOver as EventListener);
    if (options.reveal) site.classList.add('p3d-ready');

    this.scanTilt();
    this.scanReveal();
    this.sweep();

    // The merged vertical layout scrolls the DOCUMENT (.ms-page is auto-height and
    // overflow:visible), so a per-page scroll listener would never fire and below-the-fold
    // content would stay at opacity 0. Reveals are driven by IntersectionObserver against
    // the viewport — the one scroller both layouts agree on — and these events only re-run
    // the fallback sweep for engines without IntersectionObserver.
    this.bind(window, 'scroll', this.onScroll as EventListener, { passive: true });
    this.bind(document, 'scroll', this.onScroll as EventListener, { passive: true });
    // Horizontal page slides are transform transitions; transitionend bubbles, so the
    // shell also covers a track that React re-created since binding.
    this.bind(site, 'transitionend', this.onScroll as EventListener);
    this.bind(window, 'resize', this.onScroll as EventListener);
  }

  destroy() {
    this.destroyed = true;
    for (const { target, type, handler } of this.bindings) target.removeEventListener(type, handler);
    this.bindings.length = 0;
    this.revealObserver?.disconnect();
    this.revealObserver = null;
    if (this.sweepFrame) cancelAnimationFrame(this.sweepFrame);
    if (this.lightFrame) cancelAnimationFrame(this.lightFrame);
    this.sweepFrame = 0;
    this.lightFrame = 0;
    this.site.classList.remove('p3d-ready');
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>('.p3d-reveal'))) {
      element.classList.remove('p3d-reveal', 'p3d-in');
      element.style.removeProperty('--p3d-delay');
    }
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>('.p3d-tilt'))) {
      element.classList.remove('p3d-tilt', 'is-tilting');
      for (const prop of ['--tilt-x', '--tilt-y', '--px', '--py']) element.style.removeProperty(prop);
    }
    this.lightElement = null;
    this.lightClip?.remove();
    this.lightClip = null;
  }

  /** Re-scan after React mounted new cards or re-rendered the site element. */
  refresh() {
    this.scanTilt();
    this.scanReveal();
    this.sweep();
  }

  private bind(target: EventTarget, type: string, handler: EventListener, options?: AddEventListenerOptions) {
    target.addEventListener(type, handler, options);
    this.bindings.push({ target, type, handler });
  }

  /* ---------- moving key light (compositor work, no repaint) ---------- */

  /**
   * A pointer-following gradient written into a stage-sized background repaints the whole
   * site on every move, so the light is its own element and only its transform changes.
   * It sits inside a fixed, viewport-clipped wrapper: the vertical layout makes the site
   * overflow:visible, and an oversized absolutely positioned child would otherwise extend
   * document.body.scrollWidth. The blend mode lives on the wrapper so the light keeps the
   * page as its backdrop (a blended child of an isolating parent would lose it).
   */
  private setupLight() {
    const clip = document.createElement('div');
    clip.className = 'p3d-light-clip';
    clip.setAttribute('aria-hidden', 'true');
    const element = document.createElement('div');
    element.className = 'p3d-light';
    // Parked before the first pointer event: the hero reads as lit on first paint, and the
    // transform is overwritten in viewport pixels as soon as the cursor moves.
    clip.appendChild(element);
    this.site.appendChild(clip);
    this.lightClip = clip;
    this.lightElement = element;
    this.bind(this.site, 'pointermove', this.onAmbientMove as EventListener, { passive: true });
    this.bind(this.site, 'pointerleave', this.onAmbientLeave as EventListener);
  }

  private onAmbientLeave = () => {
    this.lightElement?.classList.remove('is-live');
  };

  private onAmbientMove = (event: PointerEvent) => {
    if (!this.lightElement || event.pointerType === 'touch') return;
    this.lightPoint.x = event.clientX;
    this.lightPoint.y = event.clientY;
    if (this.lightFrame || this.destroyed) return;
    this.lightFrame = requestAnimationFrame(() => {
      this.lightFrame = 0;
      const target = this.lightElement;
      if (!target || this.destroyed) return;
      const { x, y } = this.lightPoint;
      // Sub-pixel travel is invisible: skip the write entirely.
      if (Math.abs(x - this.lightApplied.x) < 2 && Math.abs(y - this.lightApplied.y) < 2) return;
      this.lightApplied = { x, y };
      target.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      target.classList.add('is-live');
    });
  };

  /* ---------- 3D tilt ---------- */

  /** If React rewrote a card's className mid-session, re-attach on hover. */
  private onDelegateOver = (event: Event) => {
    if (!this.options.tilt) return;
    const pointer = event as PointerEvent;
    if (pointer.pointerType === 'touch') return;
    const origin = event.target instanceof Element ? event.target.closest(this.tiltSelectorList()) : null;
    if (origin) this.attachTilt(origin as HTMLElement, tiltMaxFor(origin) ?? 5);
  };

  private tiltSelectorList() {
    return TILT_TARGETS.map(([selector]) => selector).join(',');
  }

  private scanTilt() {
    if (!this.options.tilt) return;
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>(this.tiltSelectorList()))) {
      this.attachTilt(element, tiltMaxFor(element) ?? 5);
    }
  }

  private attachTilt(element: HTMLElement, max: number) {
    if (this.tiltBound.has(element)) {
      if (!element.classList.contains('p3d-tilt')) element.classList.add('p3d-tilt');
      return;
    }
    this.tiltBound.add(element);
    element.classList.add('p3d-tilt');

    let rect: DOMRect | null = null;

    const enter = (event: Event) => {
      if ((event as PointerEvent).pointerType === 'touch') return;
      rect = element.getBoundingClientRect();
      element.classList.add('is-tilting');
    };
    const move = (event: Event) => {
      const pointer = event as PointerEvent;
      if (pointer.pointerType === 'touch') return;
      if (!rect) rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (pointer.clientX - rect.left) / rect.width;
      const y = (pointer.clientY - rect.top) / rect.height;
      element.style.setProperty('--tilt-y', `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
      element.style.setProperty('--tilt-x', `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
      element.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
      element.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
    };
    const leave = () => {
      rect = null;
      element.classList.remove('is-tilting');
      element.style.setProperty('--tilt-x', '0deg');
      element.style.setProperty('--tilt-y', '0deg');
    };

    this.bind(element, 'pointerenter', enter as EventListener);
    this.bind(element, 'pointermove', move as EventListener, { passive: true });
    this.bind(element, 'pointerleave', leave as EventListener);
    this.bind(element, 'pointercancel', leave as EventListener);
  }

  /* ---------- reveal on scroll ---------- */

  private scanReveal() {
    if (!this.options.reveal) return;
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>(REVEAL_SELECTOR))) {
      if (!element.classList.contains('p3d-reveal')) element.classList.add('p3d-reveal');
      this.observeReveal(element);
    }
  }

  private observeReveal(element: HTMLElement) {
    if (this.revealed.has(element)) return;
    if (!this.revealObserver) {
      if (typeof IntersectionObserver === 'undefined') return;
      this.revealObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          // bottom < 0 means the block is already scrolled past. That happens when cards
          // mount after the visitor has moved down the page: they were never observed as
          // intersecting, so without this they would stay invisible forever.
          if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) continue;
          const target = entry.target as HTMLElement;
          this.revealed.add(target);
          this.markRevealed(target);
          this.revealObserver?.unobserve(target);
        }
      }, {
        // Threshold is a fraction of the TARGET, so a percentage would strand any block
        // taller than the viewport (long review feeds on phones) at opacity 0 forever.
        // Fire on first intersection, nudged in a little so the rise still reads.
        threshold: 0,
        rootMargin: '0px 0px -6% 0px',
      });
    }
    this.revealObserver.observe(element);
  }

  /** One row of siblings enters together, offset by its position in that row. */
  private markRevealed(element: HTMLElement) {
    const siblings = element.parentElement
      ? Array.from(element.parentElement.children).filter(node => node.classList.contains('p3d-reveal'))
      : [];
    const index = siblings.indexOf(element);
    element.style.setProperty('--p3d-delay', `${Math.min(Math.max(index, 0), 8) * 55}ms`);
    element.classList.add('p3d-in');
  }

  private onScroll = () => this.sweep();

  private sweep() {
    if (this.sweepFrame || this.destroyed || !this.options.reveal) return;
    this.sweepFrame = requestAnimationFrame(() => {
      this.sweepFrame = 0;
      this.revealVisible();
    });
  }

  private revealVisible() {
    if (this.destroyed || this.revealObserver) return;
    // Fallback path only (no IntersectionObserver): reuse the same marking so the two
    // engines can never disagree about what has been revealed.
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>('.p3d-reveal'))) {
      if (this.revealed.has(element)) continue;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (rect.top >= window.innerHeight - 24 || rect.bottom <= 24) continue;
      this.revealed.add(element);
      this.markRevealed(element);
    }
  }
}

let instance: Premium3DSite | null = null;
let documentObserver: MutationObserver | null = null;
let scanQueued = false;
let lastRefresh = 0;

const motionSafe = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;

const sync = () => {
  scanQueued = false;
  const site = document.querySelector<HTMLElement>(SITE_SELECTOR);
  if (site === instance?.site) {
    const now = Date.now();
    if (now - lastRefresh < REFRESH_COOLDOWN_MS) {
      // Do not drop the refresh: retry once the cooldown clears.
      window.setTimeout(queueSync, REFRESH_COOLDOWN_MS - (now - lastRefresh) + 8);
      return;
    }
    lastRefresh = now;
    instance?.refresh();
    return;
  }
  instance?.destroy();
  instance = site && motionSafe()
    ? new Premium3DSite(site, { tilt: finePointer(), reveal: true, ambient: true })
    : null;
  lastRefresh = Date.now();
};

const queueSync = () => {
  if (scanQueued) return;
  scanQueued = true;
  requestAnimationFrame(sync);
};

/** Start the premium 3D layer. Idempotent; returns a teardown function. */
export function initPremium3D(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};
  try {
    sync();
    if (!documentObserver && typeof MutationObserver !== 'undefined') {
      documentObserver = new MutationObserver(queueSync);
      documentObserver.observe(document.body, { childList: true, subtree: true });
    }
  } catch (error) {
    // Purely decorative — never let it break the site.
    console.warn('MAP132 premium 3D layer disabled:', error);
  }
  return () => {
    documentObserver?.disconnect();
    documentObserver = null;
    instance?.destroy();
    instance = null;
  };
}
