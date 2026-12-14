# MAP132 DIGITALS — Blender AI production integration

## Integrated upstream project

MAP132 connects to the existing [Blender AI Agent](https://github.com/ahmedsayed1911/Blender-AI-Agent) as a separate local-first production service. Its upstream repository contains a FastAPI job API, Blender bridge/add-on, generation and motion engines, visual review, and PNG/GLB/MP4 artifact delivery. The upstream project is licensed GPL-3.0; it is not copied into this repository.

This is an experimental procedural 3D pipeline, not a guarantee of feature-film / Hollywood asset quality. The upstream README explicitly says geometry and locomotion quality are still being improved. Blender/Cycles remains the actual renderer; the Three.js viewport in MAP132 is only a live preview.

## MAP132 connection

The Editor Workspace uses these authenticated same-origin proxy routes:

- `GET /api/admin/3d/health`
- `POST /api/admin/3d/projects`
- `POST /api/admin/3d/jobs`
- `GET /api/admin/3d/jobs/{job_id}`
- `GET /api/admin/3d/jobs/{job_id}/artifacts`
- `GET /api/admin/3d/artifacts/{artifact_id}/download`

The Cloudflare Worker requires a valid MAP132 admin session and forwards requests to an HTTPS origin protected by Cloudflare Access service-token authentication. The upstream FastAPI service itself documents that authentication and cloud deployment are out of scope, so do not expose port 8000 directly to the public internet.

## Local Windows setup

Requirements from upstream: Python 3.11+, Blender 5.x, Node.js/npm, and Ollama. The upstream service is CPU/GPU intensive. Actual render time and quality depend on available memory, CPU/GPU, scene complexity, resolution, samples, and model size.

1. Install Blender 5.x, Python 3.11+, Node.js, and Ollama.
2. Clone the upstream project outside the MAP132 repository:

   ```powershell
   git clone https://github.com/ahmedsayed1911/Blender-AI-Agent.git C:\MAP132\Blender-AI-Agent
   cd C:\MAP132\Blender-AI-Agent
   python -m pip install -r requirements.txt
   ```

3. Create a local `.env` from `.env.example`. Keep it local; never commit it. Configure the Blender bridge and Ollama model names according to the upstream README and the models installed on the machine.
4. Start the Blender bridge in a separate PowerShell window (replace the Blender executable path with the installed path):

   ```powershell
   $env:BAA_BLENDER_PORT="8770"
   & "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" --background --factory-startup --python "C:\MAP132\Blender-AI-Agent\tests\blender\run_bridge_runtime.py"
   ```

5. Start the upstream API in another PowerShell window:

   ```powershell
   cd C:\MAP132\Blender-AI-Agent
   $env:BAA_BLENDER_PORT="8770"
   python -m uvicorn web_backend.app:create_app --factory --host 127.0.0.1 --port 8000
   ```

6. Verify locally at `http://127.0.0.1:8000/health`. A healthy response must report API, Blender worker, and Ollama availability. The project API uses a single-active-job local scheduler; it is not a distributed Flamenco render farm.

## Secure remote connection to MAP132

The MAP132 Worker cannot call a user's `localhost`. To connect the local machine without exposing an unauthenticated API:

1. Create a Cloudflare Tunnel route to `http://127.0.0.1:8000`.
2. Put a Cloudflare Access application in front of that hostname and require a Service Auth policy.
3. Create an Access service token for that application.
4. Add these Worker secrets to the MAP132 account (never put them in frontend code or Git):

   ```powershell
   npx wrangler secret put THREE_D_BACKEND_URL
   npx wrangler secret put THREE_D_ACCESS_CLIENT_ID
   npx wrangler secret put THREE_D_ACCESS_CLIENT_SECRET
   ```

   Set `THREE_D_BACKEND_URL` to the HTTPS origin only, for example `https://render-api.your-domain.example` (no path or trailing slash). Enter the service-token client ID and secret when prompted.

5. Keep the Blender bridge bound to `127.0.0.1`; do not expose its TCP port. Only the FastAPI HTTP service should be reachable through the Access-protected tunnel.

The Worker proxy intentionally returns HTTP 503 until all three secrets exist. This prevents the UI from pretending that a renderer is connected.

## Output validation

A successful UI render is not inferred from a button click. The workspace waits for a terminal backend job state, requests the job artifact list, and only reveals the video player/download link when an MP4 artifact ID is returned. A failed job or missing MP4 remains a visible failure.

The upstream API supports `mp4_animation`, `glb_model`, `png_preview`, and metadata outputs. Its API uses an in-process FIFO scheduler with one active Blender job; Redis/Celery, authentication, cloud deployment, and distributed recovery are outside its current scope. Flamenco is therefore not claimed as connected in this first integration.

## References

- [Upstream Blender AI Agent](https://github.com/ahmedsayed1911/Blender-AI-Agent)
- [Upstream backend API contract](https://github.com/ahmedsayed1911/Blender-AI-Agent/blob/main/docs/backend_api.md)
- [Blender background rendering manual](https://docs.blender.org/manual/en/latest/advanced/command_line/render.html)
- [Blender free/open-source and Cycles overview](https://www.blender.org/)
