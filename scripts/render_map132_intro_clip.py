"""Render a MAP132 DIGITALS 5-second intro clip (1280x720, 30fps, MP4).

Fast-path equivalent of an EEVEE preview render: frames are drawn with
Pillow and encoded with libx264 (imageio-ffmpeg), so a 5s 720p clip
finishes in seconds instead of a Cycles render. Defaults match
scripts/blender_eevee_fast_render.py: 1280x720.

Requires: Pillow, imageio, imageio-ffmpeg, numpy
    pip install Pillow imageio imageio-ffmpeg

Usage:
    python3 scripts/render_map132_intro_clip.py
    python3 scripts/render_map132_intro_clip.py --output artifacts/map132-5s-intro-720p.mp4
    python3 scripts/render_map132_intro_clip.py --duration 5 --fps 30 --width 1280 --height 720 --silent
"""

import argparse
import math
import os
import random
import subprocess
import sys
import time

FONT_SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
FONT_SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_SANS_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
GOLD = (212, 175, 55, 255)
GOLD_LIGHT = (240, 214, 130, 255)
CREAM = (238, 234, 222, 255)


def clamp01(x):
    return max(0.0, min(1.0, x))


def smooth(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def load_font(path, size):
    from PIL import ImageFont

    candidates = [path, FONT_SERIF, FONT_SANS, FONT_SANS_REG]
    for candidate in candidates:
        if candidate and os.path.exists(candidate):
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def make_gradient(w, h):
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (w, h))
    draw = ImageDraw.Draw(img)
    top, bottom = (4, 6, 12), (16, 21, 34)
    for y in range(h):
        f = y / max(h - 1, 1)
        draw.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * f) for i in range(3)))
    return img.convert("RGBA")


def make_glow(w, h):
    from PIL import Image, ImageDraw, ImageFilter

    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.ellipse([w * 0.28, h * 0.26, w * 0.72, h * 0.68], fill=(212, 175, 55, 46))
    return layer.filter(ImageFilter.GaussianBlur(90))


def make_vignette(w, h):
    import numpy as np
    from PIL import Image

    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    alpha = np.clip((dist - 0.62) * 190, 0, 165).astype("uint8")
    black = np.zeros((h, w, 4), dtype="uint8")
    black[..., 3] = alpha
    return Image.fromarray(black, "RGBA")


def tracked_text_layer(text, font, fill, tracking):
    """Transparent layer holding `text` with extra letter-spacing, cropped to content."""
    from PIL import Image, ImageDraw

    probe = ImageDraw.Draw(Image.new("RGBA", (4, 4)))
    widths = [probe.textlength(ch, font=font) for ch in text]
    total_w = int(sum(widths) + tracking * (len(text) - 1)) + 8
    ascent, descent = font.getmetrics()
    layer = Image.new("RGBA", (total_w, ascent + descent + 8), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    x = 4
    for ch, chw in zip(text, widths):
        draw.text((x, 4), ch, font=font, fill=fill)
        x += chw + tracking
    bbox = layer.getbbox()
    return layer.crop(bbox) if bbox else layer


def fade_layer(layer, alpha):
    out = layer.copy()
    if alpha < 1.0:
        a = out.getchannel("A").point(lambda v: int(v * alpha))
        out.putalpha(a)
    return out


def paste_center(frame, layer, center_x, center_y):
    frame.alpha_composite(layer, (int(center_x - layer.width / 2), int(center_y - layer.height / 2)))


def make_audio_wav(path, duration, sample_rate=44100):
    """Soft synthesized pad (C major) so the MP4 is not silent. Fades in/out."""
    import numpy as np

    t = np.arange(int(duration * sample_rate)) / sample_rate
    env = np.minimum(1.0, t / 0.9) * np.minimum(1.0, np.maximum(0.0, (duration - t) / 1.2))
    env = env * env  # smooth
    signal = np.zeros_like(t)
    for freq, gain in [(130.81, 0.30), (196.00, 0.22), (261.63, 0.18), (329.63, 0.12)]:
        signal += gain * np.sin(2 * np.pi * freq * t)
    # gentle sparkle arpeggio around 2.0s
    for start, freq in [(2.0, 659.25), (2.35, 783.99), (2.7, 1046.5)]:
        local = t - start
        pluck = np.where(local >= 0, np.exp(-local * 4.0) * np.sin(2 * np.pi * freq * np.maximum(local, 0)), 0.0)
        signal += 0.10 * pluck
    signal *= env * 0.5
    stereo = np.column_stack([signal, signal])
    pcm = (np.clip(stereo, -1, 1) * 32767).astype("<i2")
    import wave

    with wave.open(path, "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(pcm.tobytes())


def render(args):
    import imageio_ffmpeg
    import numpy as np
    from PIL import Image, ImageDraw

    started = time.time()
    w, h = args.width, args.height
    total_frames = int(args.duration * args.fps)
    rng = random.Random(132)
    particles = [
        (rng.uniform(0, w), rng.uniform(0, h), rng.uniform(9, 26), rng.uniform(1, 3.2), rng.uniform(0, 6.28), rng.random() < 0.7)
        for _ in range(90)
    ]

    background = make_gradient(w, h)
    glow = make_glow(w, h)
    vignette = make_vignette(w, h)

    title_font = load_font(FONT_SERIF, int(h * 0.21))
    sub_font = load_font(FONT_SANS, int(h * 0.075))
    tag_font = load_font(FONT_SANS_REG, int(h * 0.034))

    title = tracked_text_layer("MAP132", title_font, GOLD_LIGHT, tracking=int(h * 0.012))
    subtitle = tracked_text_layer("DIGITALS", sub_font, CREAM, tracking=int(h * 0.045))
    tagline = tracked_text_layer("EVERY FRAME. PURE CINEMA.", tag_font, (176, 170, 152, 255), tracking=int(h * 0.014))

    title_cy = h * 0.40
    subtitle_cy = title_cy + title.height / 2 + h * 0.055 + subtitle.height / 2
    line_y = subtitle_cy + subtitle.height * 0.72 + h * 0.02
    tagline_cy = line_y + h * 0.075

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    tmp_video = args.output + ".video.mp4"
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{w}x{h}", "-r", str(args.fps), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", tmp_video,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    for frame_no in range(total_frames):
        t = frame_no / args.fps
        frame = background.copy()
        glow_alpha = 0.55 + 0.45 * smooth((t - 0.3) / 1.5)
        frame.alpha_composite(fade_layer(glow, glow_alpha))

        draw = ImageDraw.Draw(frame, "RGBA")
        appear = smooth((t - 0.2) / 1.2)
        for px, py, speed, size, phase, is_gold in particles:
            y = (py - t * speed) % h
            x = px + math.sin(t * 0.7 + phase) * 7
            twinkle = 0.35 + 0.65 * abs(math.sin(t * 1.6 + phase))
            alpha = int(165 * twinkle * max(appear, 0.25))
            color = (232, 197, 102, alpha) if is_gold else (220, 224, 235, alpha)
            r = size
            draw.ellipse([x - r, y - r, x + r, y + r], fill=color)

        # MAP132 title: fade in + scale 0.94 -> 1.0, then a gentle settle zoom
        title_p = smooth((t - 0.4) / 1.3)
        if title_p > 0:
            settle = 1.0 + 0.02 * smooth((t - 3.4) / 1.6)
            scale = (0.94 + 0.06 * title_p) * settle
            scaled = title.resize((max(1, int(title.width * scale)), max(1, int(title.height * scale))), Image.LANCZOS)
            paste_center(frame, fade_layer(scaled, title_p), w / 2, title_cy)

        # DIGITALS: reveal sweeps left -> right
        sub_p = smooth((t - 1.3) / 1.1)
        if sub_p > 0:
            reveal_w = max(1, int(subtitle.width * sub_p))
            visible = subtitle.crop((0, 0, reveal_w, subtitle.height))
            paste_center(frame, fade_layer(visible, min(1.0, sub_p * 1.4)), w / 2 - subtitle.width / 2 + reveal_w / 2, subtitle_cy)

        # gold divider line expands from centre
        line_p = smooth((t - 1.9) / 0.8)
        if line_p > 0:
            half = subtitle.width * 0.42 * line_p
            draw.line([(w / 2 - half, line_y), (w / 2 + half, line_y)], fill=(212, 175, 55, int(230 * line_p)), width=max(2, h // 240))
            draw.ellipse([w / 2 - 4, line_y - 4, w / 2 + 4, line_y + 4], fill=(240, 214, 130, int(230 * line_p)))

        # tagline fades in
        tag_p = smooth((t - 3.0) / 0.9)
        if tag_p > 0:
            paste_center(frame, fade_layer(tagline, tag_p), w / 2, tagline_cy)

        # light sweep across the whole frame
        sweep_p = (t - 2.2) / 1.2
        if 0 <= sweep_p <= 1:
            sx = -0.25 * w + 1.5 * w * sweep_p
            band_w = w * 0.16
            draw.polygon(
                [(sx, 0), (sx + band_w, 0), (sx - band_w * 0.55, h), (sx - band_w * 1.55, h)],
                fill=(255, 238, 190, 13),
            )

        frame.alpha_composite(vignette)

        fade_out = smooth((t - (args.duration - 0.45)) / 0.45) if t > args.duration - 0.45 else 0.0
        if fade_out > 0:
            black = Image.new("RGBA", (w, h), (0, 0, 0, int(255 * fade_out)))
            frame.alpha_composite(black)

        proc.stdin.write(frame.convert("RGB").tobytes())

    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg video encode failed with exit code {proc.returncode}")

    final_cmd = [ffmpeg_exe, "-y", "-i", tmp_video]
    wav_path = None
    if not args.silent:
        wav_path = tmp_video + ".wav"
        make_audio_wav(wav_path, args.duration)
        final_cmd += ["-i", wav_path]
    final_cmd += ["-c:v", "copy"]
    if not args.silent:
        final_cmd += ["-c:a", "aac", "-b:a", "128k", "-shortest"]
    else:
        final_cmd += ["-an"]
    final_cmd += ["-movflags", "+faststart", args.output]
    subprocess.run(final_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    os.remove(tmp_video)
    if wav_path and os.path.exists(wav_path):
        os.remove(wav_path)

    elapsed = time.time() - started
    size_mb = os.path.getsize(args.output) / (1024 * 1024)
    print(f"Done: {args.output} | {w}x{h} @ {args.fps}fps | {total_frames} frames | {args.duration}s | {size_mb:.2f} MB | render+encode {elapsed:.1f}s")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description="Render MAP132 5-second intro clip (720p MP4)")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--duration", type=float, default=5.0)
    parser.add_argument("--output", default="artifacts/map132-5s-intro-720p.mp4")
    parser.add_argument("--silent", action="store_true")
    args = parser.parse_args(argv)
    return render(args)


if __name__ == "__main__":
    sys.exit(main())
