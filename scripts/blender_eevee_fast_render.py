"""MAP132 DIGITALS — Blender fast render preset: EEVEE @ 1280x720.

Why: Cycles path-traces every light bounce, so it is slow (especially on
CPU / without denoising). EEVEE rasterizes in real time on the GPU, and
1280x720 has 55.6% fewer pixels than 1920x1080, so draft/preview renders
finish much faster. Use Cycles only for the final photoreal frames.

Usage (GUI): open your .blend, open this file in the Scripting tab, Run Script.
Usage (CLI, single frame / animation):
    blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render
    blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render --single-frame
    blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --render --format VIDEO --output /tmp/out.mp4
    blender -b scene.blend --python scripts/blender_eevee_fast_render.py -- --save scene_eevee_720p.blend

Options after `--`: --width --height --samples --engine {eevee,cycles}
--output --format {PNG,JPEG,VIDEO} --render --single-frame --frame --save --fastest
"""

import argparse
import sys

try:
    import bpy
except ImportError:  # allowing `python -m py_compile` / import outside Blender
    bpy = None

DEFAULT_WIDTH = 1280
DEFAULT_HEIGHT = 720
DEFAULT_SAMPLES = 32  # EEVEE TAA samples; 64 is Blender's default, 32 is plenty at 720p


def _engine_ids():
    """Return the engine identifiers this Blender build actually supports."""
    try:
        prop = bpy.types.Scene.bl_rna.properties["engine"]
        return [item.identifier for item in prop.enum_items]
    except Exception:
        return []


def _pick_engine(want):
    ids = _engine_ids()
    if want == "cycles":
        return "CYCLES" if not ids or "CYCLES" in ids else ids[0]
    # EEVEE first: Blender 4.2+ renamed it to BLENDER_EEVEE_NEXT, older builds use BLENDER_EEVEE.
    for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        if not ids or candidate in ids:
            return candidate
    return ids[0] if ids else "BLENDER_EEVEE_NEXT"


def _set(obj, name, value):
    """Set a property only if this Blender version has it and accepts the value."""
    if obj is None or not hasattr(obj, name):
        return False
    try:
        setattr(obj, name, value)
        return True
    except (TypeError, ValueError, AttributeError):
        return False


def apply_fast_preset(scene, width=DEFAULT_WIDTH, height=DEFAULT_HEIGHT,
                     samples=DEFAULT_SAMPLES, engine="eevee", fastest=False):
    """Apply EEVEE (default) @ 1280x720 to `scene`. Returns a summary dict."""
    scene.render.engine = _pick_engine(engine)
    scene.render.resolution_x = int(width)
    scene.render.resolution_y = int(height)
    scene.render.resolution_percentage = 100
    _set(scene.render, "use_persistent_data", True)  # reuse data between animation frames

    eevee = getattr(scene, "eevee", None)
    if scene.render.engine != "CYCLES" and eevee is not None:
        _set(eevee, "taa_render_samples", int(samples))
        _set(eevee, "taa_reprojection_iterations", 8 if not fastest else 4)
        # Cheaper ray-traced reflections/ shadows on EEVEE Next (4.2+), ignored on old builds.
        _set(eevee, "use_raytracing", not fastest)
        _set(eevee, "raytracing_resolution", "full" if not fastest else "quarter")
        _set(eevee, "shadow_pool_size", "1024" if fastest else "2048")
        # EEVEE Legacy (<=4.1) only — harmless no-ops on new builds.
        _set(eevee, "use_bloom", False)
        _set(eevee, "use_soft_shadows", not fastest)
        _set(eevee, "use_ssr", not fastest)
        _set(eevee, "use_gtao", True)
        _set(eevee, "shadow_cube_size", "512" if fastest else "1024")
        _set(eevee, "shadow_cascade_size", "512" if fastest else "1024")

    if scene.render.engine == "CYCLES":  # only if the user explicitly asked for Cycles
        cycles = getattr(scene, "cycles", None)
        _set(cycles, "samples", 32)
        _set(cycles, "use_denoising", True)
        _set(cycles, "denoiser", "OPENIMAGEDENOISE")
        _set(cycles, "use_adaptive_sampling", True)
        _set(cycles, "adaptive_threshold", 0.05)
        _set(cycles, "max_bounces", 4)

    return {
        "engine": scene.render.engine,
        "width": scene.render.resolution_x,
        "height": scene.render.resolution_y,
        "pixels": scene.render.resolution_x * scene.render.resolution_y,
    }


def _parse_args(argv):
    parser = argparse.ArgumentParser(description="EEVEE fast render preset (default 1280x720)")
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH)
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT)
    parser.add_argument("--samples", type=int, default=DEFAULT_SAMPLES)
    parser.add_argument("--engine", choices=("eevee", "cycles"), default="eevee")
    parser.add_argument("--format", choices=("PNG", "JPEG", "VIDEO"), default="PNG")
    parser.add_argument("--output", default=None, help="Render output path/prefix")
    parser.add_argument("--frame", type=int, default=1)
    parser.add_argument("--render", action="store_true", help="Render after applying the preset")
    parser.add_argument("--single-frame", action="store_true", help="Render one frame instead of the animation")
    parser.add_argument("--fastest", action="store_true", help="Lower shadow/reflection quality for max speed")
    parser.add_argument("--save", default=None, help="Save the preset-applied .blend to this path")
    args, _unknown = parser.parse_known_args(argv)
    return args


def main(argv=None):
    if bpy is None:
        print("blender_eevee_fast_render: `bpy` not available — run this inside Blender.")
        return 1
    if argv is None:
        argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = _parse_args(argv)

    scene = bpy.context.scene
    summary = apply_fast_preset(
        scene, width=args.width, height=args.height,
        samples=args.samples, engine=args.engine, fastest=args.fastest,
    )

    if args.output:
        scene.render.filepath = args.output
    if args.format == "VIDEO":
        scene.render.image_settings.file_format = "FFMPEG"
        ffmpeg = getattr(scene.render, "ffmpeg", None)
        _set(ffmpeg, "format", "MPEG4")
        _set(ffmpeg, "codec", "H264")
    else:
        scene.render.image_settings.file_format = args.format

    full_hd = 1920 * 1080
    print(
        "[MAP132 fast render] engine={engine} resolution={width}x{height} "
        "({pixels}px, {pct:.1f}% fewer pixels than 1920x1080)".format(
            pct=100.0 * (1 - summary["pixels"] / full_hd), **summary
        )
    )

    if args.save:
        bpy.ops.wm.save_as_mainfile(filepath=args.save)
        print(f"[MAP132 fast render] saved preset .blend -> {args.save}")

    if args.render:
        if args.single_frame:
            scene.frame_set(args.frame)
            bpy.ops.render.render(write_still=True)
        else:
            bpy.ops.render.render(animation=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
