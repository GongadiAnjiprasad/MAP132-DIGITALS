# MAP132 DIGITALS — 3D Production Hub

## Module identity

- Module: M20 — 3D Production Hub
- Route: `/3d-studio.html`
- Entry point: private Editor Workspace navigation
- Deployment: static asset from `public/3d-studio.html`
- Data boundary: local model preview uses browser object URLs; no model upload API or server persistence is introduced.

## Current first-phase scope

1. A responsive MAP132-branded launch page for specialist 3D tools.
2. Links to Ara 3D Gen, Mesh2Motion, Ekza Studio and the AnimStudio source project.
3. Local GLB/glTF preview using the browser's model-viewer component. The chosen file remains in the browser session and is not uploaded to MAP132.
4. Explicit disclosure that the hub is not yet a native MAP132 modelling, rigging, keyframe animation or rendering engine.
5. Focused tests for workspace discoverability, mirror parity, external links and local-only file handling.

## Engine notes and limits

- Ara 3D Gen: official project describes MIT code, CC0 character data, rigged character exports and an Ara Studio film workflow. Ara Studio documentation currently lists importing user-created models as a gap. Use its builder for character creation and its Studio for supported Ara characters.
- Mesh2Motion: official site describes a free/open-source browser workflow for model import, auto-rigging, animation and export. Verify the current export and licence details on the project before commercial delivery.
- Ekza Studio: public source repository describes an alpha browser editor with model, rig/skin and animation workspaces. The hosted editor endpoint must be treated as availability-unverified until manually smoke-tested in a supported browser.
- AnimStudio: public source project is AGPL-3.0. The hub links to its repository; it does not claim a verified hosted editor.

## Not included in this phase

- No native MAP132 mesh modeller, sculpting, UV editor, skin-weight editor, rigging system, timeline, camera sequencer, audio mixer or renderer.
- No automatic import/export between the listed external tools.
- No model upload, account storage, Drive sync or Worker API changes.
- No paid credits or API keys are required by this launch page.

## Next implementation phases

1. Browser smoke-test each external engine and record exact import/export compatibility.
2. Select a supported character/model interchange contract (GLB/glTF, VRM, FBX where supported).
3. Integrate a native MAP132 viewport and character preview using a supported open-source runtime.
4. Add rigging/animation only after a real round-trip prototype passes validation.
5. Add scene sequencing, cameras, lighting, audio and export as independently tested modules.
