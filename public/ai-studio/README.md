# MAP132 DIGITALS — AI Creative Production Studio

A local-first, installable browser application for client briefs, editable scripts, storyboards, scene notes, voice-over upload, local still-image storage, project JSON backup, and Canvas/Web Audio/WebM export.

## Run on a laptop
1. Download this folder from the repository.
2. Open a terminal in the folder that contains `index.html`.
3. Run `python -m http.server 8080`.
4. Open `http://localhost:8080` and use the app.
5. For offline install, open the hosted MAP132 route once in a supported browser and install it as an app.

## Current capabilities and limits
- Project metadata and scripts are saved in browser localStorage; uploaded still images are saved in IndexedDB.
- Exported project JSON includes the project structure, not embedded media binaries. Keep original media files separately.
- Voice-over is decoded in memory for the current session. Re-select it after reopening the app.
- Video export is WebM via Canvas capture and MediaRecorder. Browser codec support, available memory, device performance, and maximum canvas dimensions vary.
- 4K/60 FPS are best-effort settings, not guaranteed. Start with 1080p/30 FPS and test playback.
- The renderer creates cinematic editorial scene compositions and uses attached still images; it is not a full After Effects/Premiere Pro replacement, true 3D renderer, or project-file exporter.
- The Creative Lab button calls the existing authenticated MAP132 agent queue. It requires an active MAP132 admin session and available zero-cost Workers AI quota. No paid provider fallback is used.
- Google Drive is not granted write access by this app. The existing integration is read-only; export project JSON locally and upload it manually to Drive if desired.

## Production safety
This app is isolated under `public/ai-studio/`. No production website route, authentication policy, OAuth scope, Worker API, KV data, or deployment configuration is changed by this module alone.
