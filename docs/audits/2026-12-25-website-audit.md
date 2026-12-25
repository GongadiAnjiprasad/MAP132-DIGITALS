# MAP132 DIGITALS — Website Audit

**Date:** 25 December 2026 · **Commit audited:** `a3e71e7` (branch `arena/8e91f006-map132-digitals`)
**Site:** https://map132-digitals.anji-gongadi.workers.dev/ (Cloudflare Workers + React 19 + Vite 6)

## How this audit was done (and its limits)

- ✅ Full source review (`src/`, `worker/`, `public/`, CI workflows, Wrangler config)
- ✅ Local production build (`npm run build`) — real bundle sizes below
- ✅ Test suite run: **219 / 219 unit tests pass** (`npm test`)
- ✅ TypeScript check run (`tsc --noEmit`) — see finding C1
- ⚠️ **Not done:** Lighthouse / live-browser scoring. This sandbox has no outbound
  access to `*.workers.dev` and no Playwright browser download, so scores below are
  *code-based estimates*, not measured field/lab data. Re-run Lighthouse/PageSpeed
  on the live URL (and `npm run test:e2e`) on your machine or in CI to confirm.

---

## Scorecard (estimated from code + build)

| Area | Estimate | One-line reason |
|---|---|---|
| Performance | **~60 / 100** | 362 KB CSS + 286 KB JS in the initial bundle; smart lazy-loading elsewhere |
| SEO | **~70 / 100** | Excellent schema/sitemap, but no social image and thin service pages |
| Accessibility | **~65 / 100** | Good aria/focus handling, undermined by 6–8 px text and off-screen focusable panels |
| Security headers / API | **~85 / 100** | Genuinely strong; `unsafe-inline` CSP and a public demo workspace are the gaps |
| Code quality / CI | **~55 / 100** | 219 passing tests, but no type-check gate, no lockfile, no `.gitignore` |

## What's already good — keep doing this

- **Security posture is above average** for a studio site: CSP, HSTS, `X-Frame-Options: SAMEORIGIN`,
  `nosniff`, Referrer/Permissions/COOP headers on every response (`worker/index.ts`), HttpOnly +
  Secure + SameSite admin cookie signed with HMAC, login rate-limiting, and upload validation by
  magic bytes (not just extension).
- **SEO foundations:** canonicals, descriptions (111–141 chars), `Organization`/`Person`/`WebSite`
  JSON-LD graph, `robots.txt` + sitemap, dedicated static pages per service, Google verification.
- **Performance intent:** admin & feedback widgets lazy-loaded, feedback deferred to idle time,
  posters proxied through the Worker with caching, immutable caching for hashed `/assets/`,
  non-blocking font/CSS loading, critical CSS inlined for the hero.
- **Accessibility effort:** `aria-label`/`aria-pressed`/`aria-current`, `:focus-visible` styles,
  `prefers-reduced-motion` support, arrow-key panel navigation, labelled star ratings.
- **Testing:** 219 unit tests pass; a production browser monitor and preview-worker isolation exist.

---

## 🔴 P0 — Fix this week

### P0-1. No social-share image anywhere
There is **no `og:image` or `twitter:image` on any page**, and Twitter cards use
`summary` instead of `summary_large_image`. Every WhatsApp/Instagram/X/LinkedIn share of
your site renders as a bare text card — painful for a *video* studio whose traffic is shares.
Fix: add a 1200×630 branded image (a showreel still is ideal), reference it absolutely per page.

### P0-2. `/workspace.html` is public, indexable, and advertises a demo password
`robots.txt` is `Allow: /` with no exclusion, and `workspace.html` has no `noindex`.
Anyone (and Google) can open it — and production visitors see *"Isolated preview demo
only · Password: preview"* in the page, which reads as a backdoor and damages trust.
The production Worker does require the real `ADMIN_PASSWORD`, so verify that password is
not literally `preview`, then: add `Disallow: /workspace.html` + `noindex`, and strip the
demo copy from the production build (render it only in the preview Worker).

### P0-3. Verify the primary CTA actually works in production
Code defaults have **empty WhatsApp and email** (`src/App.tsx`, `worker/index.ts` DEFAULTS).
If the live KV profile is also empty, the icon row collapses to YouTube-only and the older
admin enquiry form dead-ends in an `alert()` telling the visitor to configure the admin.
Check Admin → Social & contact now, and add a mailto/WhatsApp fallback so the site can never
ship with a dead contact section. (Also: there is **no analytics at all** — no GA/Plausible —
so you currently can't measure visits, enquiries, or which service gets clicked.)

### P0-4. 5.9 MB of PNGs are published at your web root
`public/resources/Firefly remove background.png` (4.2 MB) and `edited-photo (1).png` (1.7 MB)
are copied into every deploy and publicly downloadable. Move them out of `public/`
(private bucket / local only) and compress anything that must stay web-facing.

---

## 🟠 P1 — Fix this month

### Performance
- **Initial bundle is heavy:** `index-*.css` **362 KB (64.7 KB gzip)** and `index-*.js`
  **286 KB (88 KB gzip)** load before fonts/posters/video. The CSS is ~8,300 lines across
  5 files with 199 media queries. Split CSS per section/route (Vite does this automatically
  for lazy components — the home slider currently imports all 5 stylesheets eagerly in
  `src/main.tsx`), and drop the preset that makes CSS non-blocking only as a band-aid.
- **Workspace font bomb:** `workspace.html` `@import`s **~25 Google Font families** — a
  render-blocking request chain. Subset to the 2–3 families actually used.
- **Hero poster deprioritised:** the first (eager) service tile uses `fetchPriority="low"`,
  contradicting the LCP work in the last commit. Make the hero poster `fetchPriority="high"`
  + `<link rel="preload" as="image">`, and give `<img>` elements explicit `width`/`height`
  (currently none — CLS relies entirely on CSS aspect boxes).

### Architecture / SEO / UX (the big one)
- **The 5 "pages" (Home, Work, Services, Studio, Contact) have no URLs.** They're panels of a
  horizontal slider (`src/HomeSlider.tsx`): no deep links, no working Back button, nothing to
  share or land on from Google Ads/insta bio. The static `/services/*` pages exist but the SPA
  tiles are `<button>`s that never link to them — those URLs are reachable only via the hidden
  `seo-fallback` block and the sitemap. Crawlable, yes; discoverable by humans, no.
  Fix: push real paths (`history.pushState` or a tiny router), and link each service tile/card
  to its `/services/…` page.
- **Off-screen panels stay focusable:** all 5 sections are always in the DOM (500%-wide track),
  with no `inert`/`visibility` gating — keyboard and screen-reader users tab into invisible
  panels (including the contact form) while "on" Home. Apply `inert` to inactive panels
  (arrow keys already work — good).
- Hidden SEO fallback (`visibility:hidden`) is a cloaking-adjacent pattern; currently paired
  with real rendered content so risk is low, but keep the fallback text truthful and close to
  the rendered H1 (today: fallback H1 ≠ SPA H1 *"Every frame. Pure cinema."*).

### Accessibility
- **6–8 px text is everywhere** (footer 8 px, tile descriptions 7–8 px, kickers 8–9 px;
  ~230 tiny `font-size` declarations in CSS). Below ~12 px it fails readability regardless of
  contrast. Set a 12 px floor for anything a visitor must read; keep micro-type only decorative.
- Check muted-gold-on-dark small text contrast (`#898984`-family greys at 8 px will not pass).

### Code quality / CI
- **TypeScript does not pass:** `tsc --noEmit` reports 20+ errors (`React` namespace,
  `KVNamespace`/`R2Bucket` undeclared, `ImportMeta.env`, a `this.props` error in
  `main.tsx`'s error boundary, BlobPart/Uint8Array issues). It doesn't break the site because
  `npm run build` is Vite-only (esbuild strips types) and **CI never runs `tsc`**. Add
  `@types/react`, `@cloudflare/workers-types`, `vite/client` types, fix the errors, and gate CI on it.
- **No lockfile committed; CI runs `npm install --legacy-peer-deps`** instead of `npm ci` —
  builds aren't reproducible (this sandbox's plain `npm install` actually crashed on peer
  resolution without `--legacy-peer-deps`). Commit `package-lock.json`; use `npm ci`.
- **No `.gitignore`** — `dist/`, `node_modules/`, and stray files are committable. (Repo root
  already carries `FitPeoProjectAssignment.docx`, which doesn't belong in a website repo.)
- **Duplicated file:** root `workspace.html` and `public/workspace.html` are byte-identical
  copies — one will eventually be edited without the other (the root one isn't even served).
  Delete the root copy.
- CI installs Chromium twice; production deploys key off a `[deploy-production]` commit-message
  flag — workable, but brittle. A protected environment + explicit workflow dispatch is safer.

### SEO polish
- Sitemap has **no `<lastmod>`** and **omits `/privacy/`** (which itself is fine to index).
- Favicon: only `favicon.ico`; no SVG icon, no `apple-touch-icon` (iOS home-screen), and no
  `<link rel="icon">` in `index.html` at all. Add the standard trio.
- Service pages are 51–67-line near-identical templates with no imagery — after the share-image
  work, give each its own poster + 2–3 portfolio examples with real copy (wedding/Telangana
  intent terms are already well targeted in titles/descriptions — keep those).

### Security hardening (small)
- CSP needs `'unsafe-inline'` for script/style (the font-swap `onload` trick + inline critical
  CSS). Acceptable today; if you remove the inline handlers you can hash/nonce it.
  `img-src https:` is broad but pragmatic for Drive/YouTube posters.
- Consider shipping a `public/_headers` mirror so headers survive even if a route ever bypasses
  the Worker (`run_worker_first=["/*"]` currently protects you).

---

## 🟡 P2 — Improvements when time allows

- **Video delivery:** Drive videos are proxied by the Worker with only `max-age=60` —
  longer cache + `stale-while-revalidate` (posters already get 1 h) would cut Worker CPU.
- 30-minute cron runs Drive sync + full site monitor + AI enqueue every cycle — watch
  Workers/KV/AI free-tier quotas; the code already anticipates this, keep an eye on usage.
- `App.tsx` deletes `<link rel="icon">` on mount — remove that line; it can only hurt branding.
- A proper Lighthouse CI step (the current monitor checks title/meta/HTTP only — it even says
  so itself) would catch regressions in the categories above automatically.
- Roadmap/About presence: the `/about/anji-gongadi` page is solid; link it from the SPA footer
  (today only the hidden fallback links there), and add `Person` socials (`sameAs`) to schema.

---

## Suggested order of work

| # | Action | Effort |
|---|---|---|
| 1 | og:image + `summary_large_image` + favicon trio (P0-1, SEO) | ~1 hour |
| 2 | `noindex` + robots-exclude workspace; strip demo-password copy from prod (P0-2) | ~1 hour |
| 3 | Confirm WhatsApp/email live in prod KV; add lightweight analytics (P0-3) | ~1 hour |
| 4 | Remove `public/resources/*.png` from web root (P0-4) | 15 min |
| 5 | `.gitignore`, commit lockfile, `npm ci`, fix `tsc` + CI gate, delete duplicate `workspace.html` + stray `.docx` | half day |
| 6 | Real URLs per section + service-tile links + `inert` inactive panels | 1–2 days |
| 7 | CSS split, 12 px text floor, hero `fetchPriority="high"` + preload | 1 day |
| 8 | Sitemap `lastmod` + privacy URL; richer service pages; Lighthouse CI | ongoing |

## Appendix — measured build (this machine)

```
dist/assets/index-*.css           362.17 kB │ gzip: 64.73 kB
dist/assets/index-*.js            285.57 kB │ gzip: 88.24 kB
dist/assets/AdminApp-*.js         123.08 kB │ gzip: 32.82 kB   (lazy — admin only)
dist/assets/FeedbackWidget-*.js    10.35 kB │ gzip:  3.81 kB   (lazy, idle-deferred)
dist/resources/*.png              ~5.9 MB                        (see P0-4)
Tests: 219 pass / 0 fail · Build: ✅ 2.99s · tsc: ❌ 20+ errors (not gated in CI)
```

---

## Implementation status — 25 Dec 2026 (branch `arena/8e91f006-map132-digitals`)

Implemented from this audit (steps 1, 2, 4, 6 of the suggestion):

- ✅ **Share image:** generated branded `public/og-image.jpg` (1200×630, 60 KB);
  `og:image` + dimensions + alt and `summary_large_image` Twitter cards added to the
  homepage, all six service pages, the Anji Gongadi page, and the privacy page.
  Swap the image for a real showreel still whenever ready — keep 1200×630.
- ✅ **Favicon set:** generic play-button `favicon.svg` + existing `favicon.ico` +
  `apple-touch-icon.png` linked in `index.html`; removed the `App.tsx` effect that
  deleted icon links on mount.
- ✅ **Workspace privacy:** `noindex, nofollow` on `/workspace.html`, `Disallow`
  for `/workspace.html` and `/api/` in robots.txt, demo-password copy removed from
  the served page (preview Worker still accepts its demo password server-side).
- ✅ **Public files:** removed the two unreferenced ~5.9 MB PNGs from
  `public/resources/`; deleted the duplicate root `workspace.html` and pointed
  tests at `public/workspace.html` (217 tests pass).
- ✅ **Repo/CI hygiene:** `.gitignore` added; `package-lock.json` committed;
  workflows use `npm ci --legacy-peer-deps`; duplicate Chromium install removed.
- ✅ **Type-check gate:** added `@types/react`/`@types/react-dom`, `vite-env.d.ts`,
  `allowImportingTsExtensions`, minimal ambient Cloudflare binding types
  (`src/cloudflare-env.d.ts`), `npm run typecheck` wired into CI, and fixed all
  resulting errors (theme-union typing, Blob/BufferSource copies, ZIP decision
  narrowing). `tsc --noEmit` now passes clean.
- ✅ **Sitemap:** `<lastmod>2026-12-25</lastmod>` on all URLs + `/privacy/` added.

Still needs the site owner (cannot be done from code):

- ⏳ Confirm WhatsApp/email are set in Admin → Social & contact on the **live** KV data.
- ⏳ Add Cloudflare Web Analytics: dashboard → Analytics & Logs → Web Analytics →
  Add a site → paste the beacon snippet into `index.html` `<head>` (needs your account token).
- ⏳ Confirm the live `ADMIN_PASSWORD` is not literally `preview`.
- ⏳ Run `npm run test:e2e` (or let CI run it on the PR) — browsers can't download in the audit sandbox.
- ⏳ Later: per-section URLs + service-tile links, `inert` inactive panels, CSS split, Lighthouse CI.

- ✅ **Vertical layout (25 Dec 2026):** the horizontal 5-panel slider is converted to a
  normal vertical page — sections stack (`#home #work #services #studio #contact`),
  document scrolls, header is sticky, nav/footer-equivalent scroll-spy via
  IntersectionObserver, nav clicks smooth-scroll and set the URL hash (deep-linkable),
  ArrowLeft/Right page-swipe and track transform removed (preview-modal arrows/swipe
  kept), slider controls bar hidden, all sections expose `data-active="true"` treatments.
  Unit tests updated (220 pass); e2e specs rewritten for vertical navigation
  (127 tests parse; full browser run pending CI — browsers can't download in the sandbox).
