/**
 * MAP132 DIGITALS — premium 3D interaction layer (visual only).
 *
 * Adds pointer-driven tilt, a specular highlight that tracks the cursor,
 * ambient gold light following the pointer, and reveal-on-scroll for the
 * public HomeSlider. Nothing here changes markup, routing, media or data
 * behaviour; every effect degrades to a plain static render when JavaScript
 * is unavailable or the visitor prefers reduced motion.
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

/** Blocks that fade + rise into view as their page is scrolled. */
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

const REFRESH_COOLDOWN_MS = 240;

type Binding = { target: EventTarget; type: string; handler: EventListener };

const tiltMaxFor = (element: Element): number | null => {
  for (const [selector, max] of TILT_TARGETS) {
    if (element.matches(selector)) return max;
  }
  return null;
};

type LayerOptions = { tilt: boolean; reveal: boolean; ambient: boolean };

class Premium3DSite {
  readonly site: HTMLElement;

  private readonly options: LayerOptions;
  private readonly bindings: Binding[] = [];
  private readonly tiltBound = new WeakSet<Element>();
  private sweepFrame = 0;
  private lightFrame = 0;
  private lightPoint = { x: 0, y: 0 };
  private lightApplied = { x: Number.NaN, y: Number.NaN };
  private lightElement: HTMLElement | null = null;
  private destroyed = false;

  constructor(site: HTMLElement, options: LayerOptions) {
    this.site = site;
    this.options = options;

    if (options.ambient) this.setupLight(options.tilt);
    if (options.tilt) this.bind(site, 'pointerover', this.onDelegateOver as EventListener);
    if (options.reveal) site.classList.add('p3d-ready');

    this.scanTilt();
    this.scanReveal();
    this.sweep();

    // Each page scrolls in its own column, so watch every page plus the
    // horizontal track slide instead of the document.
    for (const page of Array.from(site.querySelectorAll<HTMLElement>(PAGE_SELECTOR))) {
      this.bind(page, 'scroll', this.onScroll as EventListener);
    }
    // Sliding between pages is a transform transition on the track; transitionend
    // bubbles, so listening on the shell also covers a re-created track.
    this.bind(site, 'transitionend', this.onScroll as EventListener);
    this.bind(window, 'resize', this.onScroll as EventListener);
  }


  destroy() {
    this.destroyed = true;
    for (const { target, type, handler } of this.bindings) target.removeEventListener(type, handler);
    this.bindings.length = 0;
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
    this.lightElement?.remove();
    this.lightElement = null;
  }

  /** Re-scan after React mounted new cards or re-rendered the site element. */
  refresh() {
    this.scanTilt();
    this.scanReveal();
    this.sweep();
  }

  private bind(target: EventTarget, type: string, handler: EventListener) {
    target.addEventListener(type, handler);
    this.bindings.push({ target, type, handler });
  }

  /* ---------- moving key light (GPU transform, never a repaint) ---------- */

  /**
   * A pointer-following gradient written into a full-stage background would repaint the
   * whole site on every move. Instead the light is its own element and only its transform
   * changes, which the compositor can do without touching paint. Touch visitors get the
   * parked variant (is-static) so the hero still carries a key light with no listeners.
   */
  private setupLight(trackPointer: boolean) {
    const element = document.createElement('div');
    element.className = trackPointer ? 'p3d-light' : 'p3d-light is-static';
    element.setAttribute('aria-hidden', 'true');
    this.site.appendChild(element);
    this.lightElement = element;
    if (!trackPointer) return;
    this.bind(this.site, 'pointermove', this.onAmbientMove as EventListener);
    this.bind(this.site, 'pointerleave', this.onAmbientLeave as EventListener);
  }

  private onAmbientLeave = () => {
    this.lightElement?.classList.remove('is-live');
  };

  private onAmbientMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    this.lightPoint.x = event.clientX;
    this.lightPoint.y = event.clientY;
    if (this.lightFrame || this.destroyed) return;
    this.lightFrame = requestAnimationFrame(() => {
      this.lightFrame = 0;
      const element = this.lightElement;
      if (!element || this.destroyed) return;
      const rect = this.site.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = this.lightPoint.x - rect.left;
      const y = this.lightPoint.y - rect.top;
      // Sub-pixel travel is invisible: skip the write entirely.
      if (Math.abs(x - this.lightApplied.x) < 2 && Math.abs(y - this.lightApplied.y) < 2) return;
      this.lightApplied = { x, y };
      element.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      element.classList.add('is-live');
    });
  };

  /* ---------- 3D tilt ---------- */

  /** If React rewrote a card's className mid-session, re-attach on hover. */
  private onDelegateOver = (event: PointerEvent) => {
    if (!this.options.tilt || event.pointerType === 'touch') return;
    const target = event.target instanceof Element ? event.target.closest(this.tiltSelectorList()) : null;
    if (target) this.attachTilt(target as HTMLElement, tiltMaxFor(target) ?? 5);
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

    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      rect = element.getBoundingClientRect();
      element.classList.add('is-tilting');
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (!rect) rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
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
    this.bind(element, 'pointermove', move as EventListener);
    this.bind(element, 'pointerleave', leave as EventListener);
    this.bind(element, 'pointercancel', leave as EventListener);
  }

  /* ---------- reveal on scroll ---------- */

  private scanReveal() {
    if (!this.options.reveal) return;
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>(REVEAL_SELECTOR))) {
      if (!element.classList.contains('p3d-reveal')) element.classList.add('p3d-reveal');
    }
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
    if (this.destroyed) return;
    const siteRect = this.site.getBoundingClientRect();
    for (const element of Array.from(this.site.querySelectorAll<HTMLElement>('.p3d-reveal'))) {
      if (element.classList.contains('p3d-in')) continue;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const page = element.closest<HTMLElement>(PAGE_SELECTOR) ?? this.site;
      const pageRect = page.getBoundingClientRect();
      const inPage = rect.top < pageRect.bottom - 24 && rect.bottom > pageRect.top + 24;
      const onStage = rect.left < siteRect.right - 24 && rect.right > siteRect.left + 24;
      if (!inPage || !onStage) continue;
      const siblings = element.parentElement
        ? Array.from(element.parentElement.children).filter(node => node.classList.contains('p3d-reveal'))
        : [];
      const index = siblings.indexOf(element);
      element.style.setProperty('--p3d-delay', `${Math.min(Math.max(index, 0), 8) * 55}ms`);
      element.classList.add('p3d-in');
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
