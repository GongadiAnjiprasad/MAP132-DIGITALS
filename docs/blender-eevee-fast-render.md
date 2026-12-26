# Blender fast render — EEVEE @ 1280×720 (Cycles ki badulu)

> **Short answer:** Avunu, EEVEE vadei + 720p lo render chesthe chaala speed avuthundi.
> Cycles path-traced ga light bounces anni calculate chestundi kabatti slow;
> EEVEE GPU meeda real-time rasterize chestundi.

## Enduku speed vastundi?

| | Cycles (old setting) | EEVEE + 720p (new default) |
| --- | --- | --- |
| Engine | `CYCLES` — path tracing, per-sample bounce cost | `BLENDER_EEVEE_NEXT` (Blender 4.2+) / `BLENDER_EEVEE` (older) — GPU rasterizer |
| Resolution | 1920×1080 = 2,073,600 px | **1280×720 = 921,600 px (55.6% fewer pixels, ~2.25× less work per frame)** |
| Samples | 64–128+ typical, denoising kuda time | TAA 32 samples default (script lo set avuthundi) |
| Best for | Final photoreal close-ups, caustics, glass/transmission | Preview, draft, reels/shorts, web/social export, motion/graphics |

## Ekkada apply chesanu?

`scripts/blender_eevee_fast_render.py` — oka reusable preset script.
Repo lo `.blend` file ledu, andukani scene ni marchadam badulu ee script
scene ni open chesinappudu EEVEE + 1280×720 automatic ga apply chestundi.

Script chestundi:

- Engine → EEVEE (`BLENDER_EEVEE_NEXT` lekapothe `BLENDER_EEVEE`, build ni batti)
- Resolution → **1280×720, 100%**
- EEVEE TAA samples → 32
- Versions ki sambandham lekunda safe ga set ayye properties matrame
  (`shadow_pool_size`, `raytracing_resolution`, legacy `use_bloom`/`use_ssr` lantivi try chesi, lekapothe skip)
- `--fastest` isthe shadows/reflections inka thagginchi max speed

## Ela vadali

### Blender GUI lone (easiest)

1. Mee `.blend` scene open cheyyandi.
2. **Scripting** tab → `scripts/blender_eevee_fast_render.py` open cheyyandi.
3. **Run Script** click cheyyandi — engine EEVEE ki, resolution 1280×720 ki maruthundi.
4. Render → Render Image / Render Animation.

### Command line nunchi

```bash
# Animation render (EEVEE, 720p)
blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render

# Single frame test render
blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render --single-frame

# Video output
blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render --format VIDEO --output /tmp/out.mp4

# Max speed kavali ante
blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render --fastest

# Preset apply chesi vere .blend ga save cheyyali ante
blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --save scene_eevee_720p.blend
```

Options: `--width --height --samples --engine {eevee,cycles} --output
--format {PNG,JPEG,VIDEO} --frame --single-frame --fastest --save`

`--engine cycles` isthe matrame Cycles ki maruthundi — appudu script
32 samples + OpenImageDenoise + adaptive sampling set chestundi, adi kuda speed kosam.

## Eppudu Cycles ki vellali?

EEVEE lo true global illumination, caustics, heavy glass transmission
accurate ga ravu. Final delivery photoreal ga kavali, close-up realistic
shadows/reflections kavali ante appudu matrame Cycles + 1080p final pass
teeskondi. Rojuvari preview, cut-downs, reels ki EEVEE 720p saripothundi —
720p nunchi 1080p ki upscale chesthe loss minimal untundi social platforms meeda.

## Trade-off summary

- **Speed:** EEVEE + 720p >> Cycles + 1080p (GPU real-time + 55.6% thakkuva pixels)
- **Quality:** EEVEE lo shadows/reflections approximation; Cycles lo accurate kaani slow
- **Rule of thumb:** Preview/draft = EEVEE 720p; Final photoreal = Cycles 1080p
