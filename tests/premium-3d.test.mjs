import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = relative => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
const css = read('../src/HomeSlider3D.css');
const js = read('../src/premium3d.ts');
const shell = read('../src/App.tsx');
const main = read('../src/main.tsx');
const viteConfig = read('../vite.config.ts');

/* Strip comments first: prose in this sheet quotes real selectors, and a naive scan of the
   raw text would report rules that do not exist. */
const rules = () => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];

/* ---------- wiring ---------- */

test('the depth layer never overrides a shipped position declaration', () => {
  // Regression: .map132-slider-site .ms-header{position:relative} sat in this sheet, tied the
  // specificity of HomeSliderCinema.css .ms-vertical .ms-header{position:sticky} and won
  // because it loads last - the sticky header pin in responsive-layout.spec.ts failed.
  for (const [, selector, body] of rules()) {
    if (!/(^|[;\s])position:/.test(body)) continue;
    if (!/\.ms-header($|[\s,>])/.test(selector.replace(/\s+/g, ' ').trim())) continue;
    assert.fail(`${selector.trim()} sets a position on the header and can unstick it`);
  }
  assert.ok(rules().length > 40, 'the rule scanner is actually reading the sheet');
});

test('the premium 3D layer boots from the shell, not the slider bundle', () => {
  assert.match(main, /initPremium3D/, 'main.tsx starts the layer');
  assert.doesNotMatch(shell, /initPremium3D/, 'the app shell stays free of the layer');
  const slider = read('../src/HomeSlider.tsx');
  assert.doesNotMatch(slider, /initPremium3D/, 'HomeSlider.tsx is not the entry point');
});

test('the 3D stylesheet is imported after every other HomeSlider stylesheet', () => {
  const order = main.split('\n').filter(line => line.includes('.css') && !line.startsWith('//'));
  const index = name => order.findIndex(line => line.includes(name));
  for (const earlier of ['./index.css', './HomeSlider.css', './HomeSliderPremium.css', './HomeSliderLightPremium.css', './design-system.css', './HomeSliderCinema.css']) {
    assert.ok(index(earlier) >= 0, `${earlier} is imported`);
    assert.ok(index(earlier) < index('./HomeSlider3D.css'), `${earlier} loads before the 3D sheet`);
  }
});

test('the layer is visual-only: it never touches media, storage or data hooks', () => {
  for (const forbidden of ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch(', 'XMLHttpRequest', 'video.load', '.play()', 'setInterval']) {
    assert.equal(js.includes(forbidden), false, `premium3d.ts must not use ${forbidden}`);
  }
  assert.match(js, /querySelector|addEventListener|classList/, 'it stays in the presentation domain');
});

test('reduced-motion and non-browser hosts disable it cleanly', () => {
  assert.match(js, /prefers-reduced-motion/, 'motion preference is respected');
  assert.match(js, /typeof document === 'undefined'/, 'non-browser import is a no-op');
  assert.match(js, /export function initPremium3D/, 'shell wiring is unchanged');
});

test('teardown strips every class and custom property it added', () => {
  const destroy = js.slice(js.indexOf('destroy()'), js.indexOf('refresh()'));
  assert.match(destroy, /removeEventListener/, 'listeners released');
  assert.match(destroy, /classList\.remove\('p3d-ready'\)/, 'reveal gate removed');
  assert.match(destroy, /'p3d-tilt', 'is-tilting'/, 'tilt classes removed');
  assert.match(destroy, /\['--tilt-x', '--tilt-y', '--px', '--py'\]\) element\.style\.removeProperty\(prop\)/, 'tilt and specular vars cleared');
  assert.match(destroy, /'p3d-reveal', 'p3d-in'/, 'reveal classes removed');
});

/* ---------- performance architecture ---------- */

test('the moving key light is compositor-only, never a full-stage repaint', () => {
  // No pointer custom property may remain in the depth layer: changing a gradient in a
  // stage-sized background repaints the whole site on every pointer move.
  assert.equal(css.includes('--p3d-mx'), false, 'pointer-driven background gradient removed from CSS');
  assert.equal(css.includes('--p3d-my'), false, 'pointer-driven background gradient removed from CSS');
  assert.equal(js.includes('--p3d-mx'), false, 'pointer custom properties are never written from JS');
  assert.equal(js.includes('--p3d-my'), false, 'pointer custom properties are never written from JS');
  assert.match(js, /className = 'p3d-light'/, 'the light is its own element');
  assert.match(js, /className = 'p3d-light-clip'/, 'the light is viewport-clipped');
  assert.match(js, /\.style\.transform = `translate3d\(/, 'the light moves with translate3d');
  assert.match(js, /event\.clientX/, 'a viewport-fixed clip uses raw pointer coordinates');
  assert.match(js, /requestAnimationFrame/, 'light writes happen once per frame');
  assert.match(js, /classList\.add\('is-live'\)/, 'the light fades in only once tracked');
  assert.match(js, /Math\.abs\(x - this\.lightApplied\.x\) < 2/, 'sub-pixel travel writes nothing');
  assert.match(css, /\.map132-slider-site \.p3d-light-clip\{[\s\S]*?position:fixed[\s\S]*?inset:0[\s\S]*?overflow:hidden/, 'the wrapper clips the oversized glow');
  assert.match(css, /\.map132-slider-site \.p3d-light\{[\s\S]*?will-change:transform/, 'the light is promoted for transform-only work');
  assert.match(css, /\.map132-slider-site \.p3d-light\.is-live\{opacity:\.6\}/);
  assert.match(css, /\.map132-slider-site \.p3d-light\{[\s\S]*?transform:translate3d\(76vw,14vh,0\)/, 'the parked light is visible on first paint');
  assert.match(css, /\[data-theme="light"\] \.p3d-light-clip\{display:none\}/, 'the gold wash never enters the locked light palette');
  assert.match(css, /\.map132-slider-site:not\(\[data-theme="light"\]\)::after\{/, 'grain and vignette share one static overlay');
  assert.match(css, /mix-blend-mode:soft-light/);
});

test('the light can never widen the page (responsive-layout contract)', () => {
  // Regression: .ms-page is overflow:visible in the merged vertical layout, so an oversized
  // absolutely positioned child extended document.body.scrollWidth and every phone, tablet
  // and desktop viewport in tests/e2e/responsive-layout.spec.ts failed.
  assert.match(js, /this\.site\.appendChild\(clip\)/, 'the clipped wrapper, not the glow, is the page child');
  assert.match(js, /lightClip\?\.remove\(\)/, 'teardown removes the wrapper too');
  const light = css.slice(css.indexOf('.map132-slider-site .p3d-light{'), css.indexOf('.map132-slider-site .p3d-light.is-live'));
  assert.match(light, /position:absolute/, 'the glow is positioned inside the clip');
  assert.equal(css.includes('.p3d-light{position:absolute;left:0;top:0;z-index:3'), false, 'the glow is never positioned against the site');
});

test('tilt and pointer bindings are passive, gated and re-attached after churn', () => {
  assert.match(js, /'pointermove', this\.onAmbientMove as EventListener, \{ passive: true \}/);
  assert.match(js, /'pointermove', move as EventListener, \{ passive: true \}/);
  assert.match(js, /onDelegateOver/, 'tilt handlers re-attach after React re-renders');
  assert.match(js, /pointerType === 'touch'/, 'coarse pointers are not force-fed hover tilt');
  assert.match(js, /REFRESH_COOLDOWN_MS = 240/, 'DOM churn cannot trigger endless rescans');
  assert.match(js, /window\.setTimeout\(queueSync/, 'a queued refresh is retried, not dropped');
});

test('reveals are driven by the viewport, not by a scroller that does not exist', () => {
  // Regression: pages were watched with their own scroll listeners, but the merged vertical
  // layout scrolls the DOCUMENT — so below-the-fold content stayed frozen at opacity 0.
  assert.match(js, /new IntersectionObserver/, 'reveal uses IntersectionObserver');
  assert.match(js, /threshold: 0,/, 'reveal triggers on first intersection');
  assert.match(js, /!entry\.isIntersecting && entry\.boundingClientRect\.bottom >= 0/, 'content already scrolled past is revealed, not left hidden');
  assert.match(js, /rootMargin: '0px 0px -6% 0px'/, 'the rise still starts just inside the viewport');
  // A percentage threshold is measured against the target, which would permanently hide any
  // block taller than the viewport.
  assert.doesNotMatch(js, /threshold: 0\.\d+/, 'no target-relative reveal threshold');
  assert.doesNotMatch(js, /querySelectorAll<HTMLElement>\(PAGE_SELECTOR\)[\s\S]{0,160}'scroll'/, 'no per-page scroll listeners');
  assert.match(js, /typeof IntersectionObserver === 'undefined'/, 'a rect sweep still runs without IntersectionObserver');
  assert.match(js, /if \(this\.destroyed \|\| this\.revealObserver\) return;/, 'the sweep is a fallback, never a second opinion');
  assert.match(js, /this\.revealObserver\?\.disconnect\(\)/, 'teardown disconnects the observer');
  assert.match(css, /\.map132-slider-site\.p3d-ready \.p3d-reveal\{/, 'hidden state is JS-gated');
  assert.match(css, /\.p3d-reveal\.p3d-in\{/);
});

test('touch and low-power devices keep the look without the compositing tax', () => {
  const coarse = css.slice(css.indexOf('@media (max-width:760px),(pointer:coarse)'));
  assert.match(coarse, /\.p3d-light-clip\{display:none\}/, 'no blended light layer on phones');
  assert.match(coarse, /mix-blend-mode:normal/, 'no blend compositing on phones');
  assert.match(coarse, /backdrop-filter:none/, 'no frosted glass on phones');
  assert.doesNotMatch(coarse, /\.p3d-light\{/, 'no glow geometry rules on phones');
  const slow = css.slice(css.indexOf('@media (update:slow)'));
  assert.match(slow, /\.p3d-light-clip\{display:none\}/, 'the light is dropped on slow displays');
  assert.match(slow, /backdrop-filter:none/, 'blur is dropped on slow displays');
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'), css.indexOf('/* ---------- 16.'));
  assert.match(reduced, /\.map132-slider-site \.p3d-light-clip\{display:none\}/, 'no key light when motion is off');
  assert.match(reduced, /backdrop-filter:none/, 'no blur when motion is off');
});

test('theme-pinned geometry is never overridden by the depth layer', () => {
  // Regression: elite-light-theme.spec.ts pins .ms-service-detail to 14px (<=760) and 17px
  // (desktop) in the locked light palette, and an unscoped border-radius in the depth layer
  // broke all five viewports. Any radius rule that touches a pinned surface must exclude
  // [data-theme="light"].
  let checked = 0;
  for (const [, selector, body] of rules()) {
    if (!body.includes('border-radius')) continue;
    if (!/\.ms-(service-tile|service-detail|home-showcase|primary)\b/.test(selector)) continue;
    assert.ok(selector.includes(':not([data-theme="light"])'), `${selector.trim()} restyles a theme-pinned surface without excluding the light palette`);
    checked += 1;
  }
  assert.ok(checked >= 1, 'the guard is exercised by at least one radius rule');
  assert.doesNotMatch(css, /\.p3d-tilt\{[^}]*border-radius/, 'tilt must not restyle radius');
  assert.match(css, /border-radius:inherit/, 'the specular layer follows the card radius');
});

/* ---------- light palette contrast ---------- */

const channel = value => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = hex => {
  const h = hex.replace('#', '');
  return 0.2126 * channel(parseInt(h.slice(0, 2), 16))
    + 0.7152 * channel(parseInt(h.slice(2, 4), 16))
    + 0.0722 * channel(parseInt(h.slice(4, 6), 16));
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return Number(((x + 0.05) / (y + 0.05)).toFixed(2));
};
/** Alpha-composite a translucent overlay onto a solid colour, as the browser would. */
const over = (top, alpha, bottom) => {
  const parse = hex => hex.replace('#', '');
  const out = [0, 2, 4].map(i => Math.round(
    parseInt(parse(top).slice(i, i + 2), 16) * alpha + parseInt(parse(bottom).slice(i, i + 2), 16) * (1 - alpha)
  ));
  return '#' + out.map(n => n.toString(16).padStart(2, '0')).join('');
};

test('the light theme keeps every gold the layer paints readable on paper', () => {
  const lightBlock = css.slice(css.indexOf('/* ---------- 17.'));
  const token = name => {
    const match = lightBlock.match(new RegExp(name + ':\s*(#[0-9a-f]{6})', 'i'));
    assert.ok(match, `${name} is re-declared for the light palette`);
    return match[1].toLowerCase();
  };
  // HomeSliderLightPremium.css (loaded after HomeSlider.css) locks the real light surfaces.
  const paper = '#f7f8fa';
  const card = '#ffffff';
  // the filled active-nav capsule, composited over the paper
  const capsule = over('#f6eedc', 0.65, paper);
  const capsuleFill = over('#e8c77a', 0.3, capsule);
  const pairs = [['--p3d-gold-text', card], ['--p3d-gold-text', capsuleFill], ['--p3d-gold-text-strong', card], ['--p3d-gold-text-strong', capsuleFill], ['--p3d-gold-hi', paper]];
  assert.ok(pairs.length === 5);
  for (const [name, surface] of pairs) {
    const value = token(name);
    assert.ok(contrast(value, surface) >= 4.5, `${name} ${value} on ${surface} is only ${contrast(value, surface)}:1`);
  }
  // Dark mode must keep its bloom golds untouched, otherwise the fix leaked into the theme
  // the whole site is designed around.
  const darkTokens = css.slice(0, css.indexOf('/* ---------- 2.'));
  assert.match(darkTokens, /--p3d-gold:#e8c77a/);
  assert.match(darkTokens, /--p3d-gold-hi:#f5dca7/);
});

test('text never paints with the bloom gold directly', () => {
  // Regression: nav label + hovered titles used --p3d-gold-hi (#f5dca7) which is 1.06:1 on
  // the ivory capsule. Colour must go through the text tokens, which each palette retunes.
  assert.match(css, /--p3d-gold-text:var\(--p3d-gold\)/, 'text tokens exist and default to the dark bloom');
  assert.match(css, /--p3d-gold-text-strong:var\(--p3d-gold-hi\)/);
  const titleRules = rules()
    .filter(([, selector, body]) => /h3|\.ms-nav button/.test(selector)
      && !selector.includes('data-theme="light"')
      && /(?:^|[;\s])color:\s*([^;}]+)/.test(body))
    .map(([, selector, body]) => [selector.trim(), body.match(/(?:^|[;\s])color:\s*([^;}]+)/)[1].trim()]);
  assert.ok(titleRules.length >= 3, `expected gold text rules, found ${titleRules.length}`);
  for (const [selector, value] of titleRules) {
    assert.ok(/var\(--p3d-gold-text/.test(value), `${selector} paints text with ${value} instead of a text token`);
  }
});

test('light-mode corrections load after the rules they override', () => {
  // Cascade correctness: the depth sheet already loads last overall, but a light override
  // placed *before* section 16 would lose to it at equal specificity.
  const polish = css.indexOf('/* ---------- 16.');
  const lock = css.indexOf('/* ---------- 17.');
  assert.ok(lock > polish, 'the light palette lock sits after the page-polish rules');
  assert.match(css.slice(lock), /\[data-theme="light"\] \.ms-project-card:hover .ms-project-frame/, 'it overrides the hover artwork treatment');
  assert.match(css.slice(lock), /\.p3d-tilt::after\{[\s\S]*?mix-blend-mode:multiply/, 'the specular highlight is visible on ivory');
});

test('every literal colour the light lock paints is AA on the locked surfaces', () => {
  const lock = css.slice(css.indexOf('/* ---------- 17.'));
  const paper = '#f7f8fa';
  const card = '#ffffff';
  const capsule = over('#e8c77a', 0.3, over('#f6eedc', 0.65, paper));
  const literals = [...lock.matchAll(/(?:^|[;\s{])color:\s*(#[0-9a-fA-F]{6})/g)].map(m => m[1].toLowerCase());
  assert.ok(literals.length >= 3, `expected the light lock to pin literal accents, found ${literals.length}`);
  for (const value of new Set(literals)) {
    for (const [name, surface] of [['card', card], ['paper', paper], ['capsule', capsule]]) {
      assert.ok(contrast(value, surface) >= 4.5, `${value} on ${name} ${surface} is only ${contrast(value, surface)}:1`);
    }
  }
});

test('the light lock outranks the dark nav rule without inheriting a token', () => {
  // Deliberate belt-and-braces: the light accents are literals under an html prefix, so the
  // painted result cannot depend on custom-property inheritance through .ms-header / .ms-nav.
  const lock = css.slice(css.indexOf('/* ---------- 17.'));
  const navLight = lock.match(/html \.map132-slider-site\[data-theme="light"\] \.ms-header \.ms-nav button\.active\{color:(#[0-9a-f]{6}) !important\}/);
  assert.ok(navLight, 'the light active nav label is a literal !important colour');
  assert.equal(navLight[1], '#704719', 'matches the accent the locked light sheet already uses for nav active');
  assert.doesNotMatch(navLight[0], /var\(--p3d-gold-text\)/, 'the nav label must not depend on a token');
});

/* ---------- build / payload shape ---------- */

test('build splits the stable runtime away from the app so revisits stay tiny', () => {
  assert.match(viteConfig, /react-vendor/, 'react/react-dom cached separately');
  assert.match(viteConfig, /icons/, 'lucide isolated');
  assert.match(viteConfig, /manualChunks/, 'chunking is explicit, not accidental');
  assert.match(viteConfig, /chunkSizeWarningLimit/, 'budget set deliberately');
});

test('first-viewport artwork is prioritised for LCP', () => {
  const slider = read('../src/HomeSlider.tsx');
  const poster = slider.slice(slider.indexOf('ms-showreel-media'), slider.indexOf('ms-showreel-media') + 400);
  assert.match(poster, /loading="eager"/, 'the LCP poster is never lazy-loaded');
  assert.match(poster, /fetchPriority="high"/, 'featured poster is a high-priority fetch');
  assert.match(slider, /fetchPriority="low"/, 'off-screen tiles never compete with the LCP image');
});

/* ---------- styling contracts ---------- */

test('premium surfaces get depth, and light mode keeps its own paper treatment', () => {
  for (const selector of [
    '.map132-slider-site .ms-service-tile.p3d-tilt::after',
    '.map132-slider-site .p3d-tilt::after',
    '.map132-slider-site .ms-primary',
  ]) {
    assert.ok(css.includes(selector), `${selector} is styled`);
  }
  assert.match(css, /backface-visibility:hidden/, 'tilted faces stay crisp while animating');
  assert.match(css, /perspective\(900px\)/, 'tilt uses a real perspective projection');
  // The light theme has locked gradients and shadows of its own.
  const guard = css.slice(css.indexOf('/* ---------- 4. 3D tilt cards'));
  assert.ok(guard.includes(':not([data-theme="light"])'), 'light mode is excluded from the depth surfaces');
});

test('the gold capsule nav overrides the flat cinema rules and keeps light contrast', () => {
  const capsule = css.slice(css.indexOf('/* ---------- 13.'), css.indexOf('/* ---------- 14.'));
  // HomeSliderCinema.css removes the capsules with !important, so the winning layer must
  // raise specificity (html prefix) and use !important on the same declarations.
  assert.match(capsule, /@media \(min-width:761px\)/, 'compact mobile nav is left exactly as shipped');
  assert.match(capsule, /html \.map132-slider-site \.ms-header \.ms-nav button\{[\s\S]*?border-radius:999px !important/);
  assert.match(capsule, /border:1px solid var\(--p3d-rim\) !important/);
  assert.match(capsule, /background:linear-gradient\(152deg,rgba\(255,255,255,\.055\),rgba\(255,255,255,\.012\)\) !important/);
  assert.match(capsule, /box-shadow:inset[\s\S]*?!important/);
  // The editorial underline pseudo must be retired, not merely overridden.
  assert.match(capsule, /\.ms-nav button::after\{content:none !important;display:none !important\}/);
  assert.match(capsule, /button:hover:not\(\.active\)\{[\s\S]*?transform:translateY\(-1px\)/, 'hover answers with depth, not an underline');
  assert.match(capsule, /button\.active\{[\s\S]*?background:linear-gradient\(112deg,rgba\(232,199,122,\.26\)/, 'the active page stays a filled capsule');
  assert.match(capsule, /\.ms-nav a\{[\s\S]*?border-radius:999px/, 'the workspace pill matches the nav language');
  // Light mode keeps its own brown rim tokens so contrast against the ivory paper holds.
  assert.match(capsule, /\[data-theme="light"\] \.ms-header \.ms-nav button\{[\s\S]*?border-color:rgba\(128,85,31,\.42\)/);
});

test('text buttons keep a capsule hover state under the flat cinema rules', () => {
  const buttons = css.slice(css.indexOf('/* ---------- 14.'), css.indexOf('/* ---------- 15.'));
  assert.match(buttons, /\.map132-slider-site \.ms-text-button\{[\s\S]*?text-decoration:none/);
  assert.match(buttons, /border-radius:999px/);
  assert.match(buttons, /\.ms-text-button:hover\{[\s\S]*?text-decoration:none/, 'no underline appears on hover');
  assert.match(buttons, /\.ms-text-button:hover\{[\s\S]*?transform:translateY\(-1px\)/);
  assert.match(buttons, /\[data-theme="light"\] \.ms-text-button\{[\s\S]*?border-color:rgba\(128,85,31,\.4\)/, 'light mode keeps its own rim');
});
