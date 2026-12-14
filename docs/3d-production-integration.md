# MAP132 DIGITALS — 3D cinematic production integration

## Editor Workspace production studio

The Editor Workspace now embeds [Ara 3D Studio](https://github.com/olatunde85/3d-gen), an existing open-source browser-based 3D character and short-film production project. The embedded studio is served by the upstream host at `https://ara3dgen.com/studio/`; the MAP132 page provides an in-workspace frame and a direct-open fallback.

Ara's upstream README describes realistic human characters built from CC0 MakeHuman assets, automatic rigging, 261 animation clips, reusable sets, multi-character scenes, dialogue, subtitles, sound effects, music, and browser-side MP4 export. The Studio guide describes a film of up to five scenes, up to five characters in a scene, and up to 60 seconds per scene. It is an early-preview product, not a live-action renderer or a guarantee of photorealistic film-VFX quality.

## What is and is not connected

- The old low-poly Three.js demo is hidden; it is not presented as a finished cinematic render.
- The Ara Studio iframe is the active production workspace.
- Ara Studio runs its film editing and MP4 export in the browser. It does not currently save its project or output into MAP132 My Drive automatically. Users must save the project/export from Ara Studio and then import the downloaded media into My Drive if they want it stored there.
- The iframe is hosted on the upstream Ara domain, not self-hosted under MAP132. The direct-open link is provided if the browser or upstream security headers prevent embedding.
- The older Blender AI Agent proxy remains an optional experimental backend scaffold only. It is not the active renderer for this workspace. Upstream Blender AI Agent documents its own geometry/locomotion quality as experimental and its default generation domains do not provide a complete photorealistic human-film pipeline.

## Licensing and costs

Ara 3D Gen's repository declares MIT for its code and CC0 for its MakeHuman base character data and documented motion-capture assets. Third-party assets, voices, music, sound effects, and any optional AI provider remain governed by their own licences and terms. Ara's documentation states that its built-in browser workflow does not require an API key for ordinary Studio editing/export; optional external AI/voice features require the user's own provider key and may consume that provider's allowance. MAP132 does not purchase or use paid credits.

## Verification boundary

Static source checks can verify that the correct upstream Studio URL is embedded and that the former demo is hidden. A successful iframe load and a real MP4 export must still be checked in the deployed preview on a browser/device. No claim of completed end-to-end rendering is made until a real project is rendered and its MP4 is played back successfully.

## References

- [Ara 3D Gen source and licence](https://github.com/olatunde85/3d-gen)
- [Ara Studio feature and workflow guide](https://github.com/olatunde85/3d-gen/blob/main/docs/studio.md)
- [Ara Studio live application](https://ara3dgen.com/studio/)
- [Ara self-hosting guide](https://github.com/olatunde85/3d-gen/blob/main/docs/self-hosting.md)
- [Blender AI Agent experimental backend](https://github.com/ahmedsayed1911/Blender-AI-Agent)
