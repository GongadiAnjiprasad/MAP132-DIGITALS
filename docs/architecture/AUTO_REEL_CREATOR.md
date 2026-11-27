# MAP132 DIGITALS — Auto Reel Creator

## Scope
Private browser-local photo-to-reel workflow under /auto-reel.html, linked from the Creator Workspace. The current implementation targets still photographs, six varied camera-motion paths, crossfade/curtain/radial transitions, editorial title cards, subtle film-grain and light-leak finishing, theme grading, preview scrubbing and MP4 export. It can synthesize an original instrumental score locally in the browser (romantic, epic or dreamy), or accept a user-provided music track with fade-in/fade-out and duration matching. Generated-score photo changes are aligned to a tempo grid when the photo count permits; excessive photo counts fall back to an evenly timed sequence. There is no fixed photo-count limit; practical capacity depends on device memory and browser encoder support.

## Open-source foundation and attribution
- Rendering concepts are adapted from PhantomAnas/Slideshow-Maker, an MIT-licensed desktop slideshow project: Ken Burns motion, blurred-background fill, deterministic timeline math, crossfades, exact-duration calculation and music trimming/fade. Its PySide6 desktop UI and Python runtime are not imported into the website.
- The upstream MIT notice is preserved in THIRD_PARTY_LICENSES/SLIDESHOW-MAKER-MIT.txt.
- Browser MP4 muxing/encoding uses mediabunny pinned in package.json, licensed MPL-2.0. The library is used unmodified; its license notice is included in THIRD_PARTY_LICENSES/MEDIABUNNY-MPL-2.0.txt.
- No paid API, paid rendering service, cloud media upload, R2 storage or Workers AI is required.

## Privacy and processing
Photo decoding, canvas composition, optional audio decoding and video encoding run in the user's browser. Photos and music are not uploaded to MAP132 endpoints. Fonts are loaded from Google Fonts for the title treatment; system serif fallbacks remain available if that service is blocked.

## Current limitations
- Still-photo input only in this prototype. Video-clip ingestion, automatic beat detection, local face-aware framing and advanced AI story selection are not implemented or claimed.
- Supported duration choices are exactly 30, 60, 90 and 120 seconds. Full HD (1080p) is the default export profile; 720p remains an optional profile.
- MP4 codec support depends on browser/device WebCodecs availability. The UI reports unsupported encoders instead of using a paid fallback.
- 1080p rendering can be slow or memory-intensive on mobile devices; Auto quality selects a lower profile on small/low-memory devices.
- Local analysis measures luminance distribution, contrast, edge detail, saturation, aspect ratio, a coarse center-vs-edge composition cue and tonal histogram similarity. It uses a stage-scored Cinematic Story Engine to sequence Opening → Build-up → Highlight → Climax → Closing. Each stage weighs measurable image quality, composition, aspect/shot role, exposure, contrast, saturation and detail; a small tonal-contrast term discourages adjacent near-identical frames. Visually redundant frames are deferred until distinct shots are used, when enough distinct photos exist. Each thumbnail shows its suggested story beat and measurable visual role/quality. It does not identify faces, understand scene semantics, infer relationships, or detect emotions. This is a heuristic editorial arc—not semantic scene understanding, face recognition, emotion detection or AI inference—and should be reviewed by the creator.

## Verification gates
- Unit tests cover duration math, transition states and frame counts for 1, 2, 15, 100 and 125 photos.
- Playwright checks the desktop/mobile entry page, photo upload, dynamic collection count, and settings.
- Full render/MP4 codec verification must be run on representative Android Chrome and desktop Chromium devices before declaring production-ready.
- Production main remains untouched; this work is isolated on feat/ai-auto-reel-creator-2026-11-27.


## Cinematic Story Engine regression cases
- 1 photo: use Highlight role; no artificial multi-stage sequence.
- 2 photos: opening and closing roles.
- 3+ photos: stage scoring creates an arc; thumbnail captions show the chosen beat.
- Similar tonal histograms: defer likely duplicates after distinct shots when three or more distinct frames are available.
- All photos are retained exactly once; story order is deterministic for fixed analyses.
- Heuristic score is limited to measurable visual properties and must not be described as semantic AI.
