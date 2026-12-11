# 3D Video Creator — Render Runtime Decision

Status: proposed architecture, not yet connected to the product.

## Decision

Use Blender in background/headless mode as the first open-source 3D scene and animation renderer to evaluate. Keep the MAP132 Cloudflare Worker as a thin authenticated job/API coordinator only. Run Blender in a separate isolated compute runtime. Do not attempt to execute Blender inside a Cloudflare Worker.

## Evidence and constraints

- Blender's official manual documents background rendering without a graphical display and rendering an animation from the command line: https://docs.blender.org/manual/en/latest/advanced/command_line/render.html
- Cloudflare Workers are request-oriented isolates with a 128 MB memory limit. Workers Free CPU time is 10 ms per HTTP request; Workers Paid has a default 30-second CPU limit configurable up to 5 minutes: https://developers.cloudflare.com/workers/platform/limits/
- GitHub Actions supports manually dispatched workflows and input payloads, but that is a CI/job runner interface, not an end-user rendering service: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow

## Proposed flow

1. MAP132 UI submits a validated production brief and reference-asset manifest.
2. Worker authenticates the user, validates allowed file types/sizes, enforces per-user concurrency and duration limits, and creates a durable job record.
3. A separately hosted renderer receives a signed, short-lived job payload.
4. Renderer builds/loads a Blender scene, runs preflight checks, renders frames, and encodes an MP4 using FFmpeg.
5. Renderer uploads output and structured logs to object storage; Worker exposes job status and a time-limited download URL.
6. UI shows truthful states: queued, preparing, rendering, encoding, completed, failed, cancelled. Retry is idempotent and bounded.
7. Before any user-facing "Create Video" action is enabled, an end-to-end test must prove a real MP4 can be rendered, stored, retrieved, and played.

## What is deliberately not selected

- Cloudflare Worker CPU for 3D rendering: resource limits make it unsuitable.
- GitHub Actions as the permanent per-customer render service: suitable for CI and controlled experiments, but no evidence yet that its quota, concurrency, artifact retention, and credential model meet the product's ongoing workload.
- External browser tool links as the production experience: they expose implementation complexity to the user and do not provide a unified MAP132 job lifecycle.

## Blocking infrastructure decision

A genuine hosted renderer needs a compute provider/container runtime and storage. No connected render-provider credentials or approved compute budget are currently verified in this repository context. Do not silently consume paid credits or introduce a paid service. Until that infrastructure is selected and tested, keep the current local project-brief workflow and disclose that MP4 generation is not connected.

## Acceptance tests for the renderer

- Render a small, deterministic 3D animation in headless mode.
- Verify output file exists, has non-zero size, and FFprobe reports valid video stream, expected dimensions, frame rate and duration.
- Play the MP4 in browser on desktop and mobile.
- Test malformed project, missing assets, renderer timeout, worker restart, duplicate submit, retry, cancellation and cleanup.
- Confirm uploaded source assets and rendered outputs are private and scoped to the owning user.
- Verify no secret, signed URL or provider credential is exposed in browser code or logs.
- Confirm the workflow can run without a paid AI-generation API; AI-assisted assets are optional and separately gated.

## Current scope

The current 3D Video Creator is a client-side brief and shot-plan builder. This decision record does not claim that rendering has been implemented or tested.
