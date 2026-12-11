# MAP132 DIGITALS — 3D Video Creator

## Module identity
- Module: M20 — 3D Video Creator
- Route: `/3d-studio.html`
- Entry point: private Editor Workspace navigation, labelled **3D Video Creator**
- Deployment: static asset from `public/3d-studio.html`
- Production boundary: this phase is a browser-only project intake and shot-plan builder. It does not invoke a 3D renderer or create an MP4.

## User experience
1. Choose 3D animated film, advertisement, memorial film or promotional video.
2. Enter a story brief and select duration (30/60/90/120 seconds), language, aspect ratio and visual direction.
3. Optionally select local reference files. Only their metadata is included in the exported project brief; file bytes remain in the browser.
4. Prepare a deterministic scene/shot outline and download a JSON project brief.

## Production truth and limitations
- The UI hides specialist tool brands and presents one MAP132 workflow.
- Project planning works entirely in the browser and requires no paid API or service.
- Automated character modelling, rigging, animation, scene rendering, audio production and MP4 export are **not connected**.
- The page explicitly reports that limitation; it does not display a false render-progress state or claim a video has been generated.
- No Worker routes, KV/R2 bindings, OAuth, credentials or production data are changed.
- The prior GLB local preview and external tool launch cards are intentionally removed from the main user-facing flow.

## Next engineering gate
Select and validate a real open-source production runtime and a supported execution environment. Then implement an isolated server-side or downloadable local render pipeline with job lifecycle, quotas, failure recovery and verified MP4 output. Only enable a "Create video" action after an end-to-end render test passes.
