import { buildTimeline, stateAt, type ReelSlot } from "./timeline";
import { analyseImage, type VisualAnalysis } from "./story-analysis";
import { drawAlbumFlipFrame } from "./album-flip";

export type PhotoAsset = {
  file: File;
  bitmap: ImageBitmap;
  url: string;
  width: number;
  height: number;
  score: number;
  analysis: VisualAnalysis;
  originalIndex: number;
};

export type ReelTheme = "eternal" | "royal" | "memories" | "mono";

export type FrameSettings = {
  width: number;
  height: number;
  duration: number;
  transition: number;
  theme: ReelTheme;
  title: string;
  ending: string;
  mode?: "cinematic" | "album";
};

function sampleCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function scorePhoto(bitmap: ImageBitmap): number {
  const sample = sampleCanvas(48, 48);
  const context = sample.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!context) return 0.5;

  context.drawImage(bitmap, 0, 0, 48, 48);
  const pixels = context.getImageData(0, 0, 48, 48).data;
  let sum = 0;
  let sumSquared = 0;
  let edge = 0;
  let count = 0;

  for (let y = 0; y < 48; y += 1) {
    for (let x = 0; x < 48; x += 1) {
      const offset = (y * 48 + x) * 4;
      const luminance = (pixels[offset] * 0.2126 + pixels[offset + 1] * 0.7152 + pixels[offset + 2] * 0.0722) / 255;
      sum += luminance;
      sumSquared += luminance * luminance;
      if (x > 0) {
        const left = offset - 4;
        edge += Math.abs(luminance - (pixels[left] * 0.2126 + pixels[left + 1] * 0.7152 + pixels[left + 2] * 0.0722) / 255);
      }
      if (y > 0) {
        const above = offset - 48 * 4;
        edge += Math.abs(luminance - (pixels[above] * 0.2126 + pixels[above + 1] * 0.7152 + pixels[above + 2] * 0.0722) / 255);
      }
      count += 1;
    }
  }

  const mean = sum / count;
  const variance = Math.max(0, sumSquared / count - mean * mean);
  const exposure = 1 - Math.min(1, Math.abs(mean - 0.52) / 0.52);
  const detail = Math.min(1, (edge / (count * 2)) * 5);
  const contrast = Math.min(1, Math.sqrt(variance) * 2.4);
  return Math.round((exposure * 0.45 + detail * 0.35 + contrast * 0.2) * 1000) / 1000;
}

export async function loadPhoto(file: File, originalIndex = 0): Promise<PhotoAsset> {
  if (!file.type.startsWith("image/")) {
    throw new Error(file.name + " is not a supported image.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }

  const analysis = analyseImage(bitmap);
  return {
    file,
    bitmap,
    url: URL.createObjectURL(file),
    width: bitmap.width,
    height: bitmap.height,
    score: analysis.quality,
    analysis,
    originalIndex,
  };
}

export function closePhotoAssets(assets: PhotoAsset[]): void {
  for (const asset of assets) {
    asset.bitmap.close();
    URL.revokeObjectURL(asset.url);
  }
}

export function getTimeline(assets: PhotoAsset[], duration: number, transition: number) {
  return buildTimeline(assets.length, duration, transition);
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
): void {
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawPhotoLayer(
  context: CanvasRenderingContext2D,
  asset: PhotoAsset,
  progress: number,
  settings: FrameSettings,
  sceneIndex: number,
): void {
  const width = settings.width;
  const height = settings.height;
  const theme = settings.theme;
  const p = Math.min(1, Math.max(0, progress));
  const eased = p * p * (3 - 2 * p);
  context.save();
  context.clearRect(0, 0, width, height);

  // Blurred, darkened image fill keeps portrait and landscape photos edge-to-edge.
  context.save();
  context.filter = "blur(26px) brightness(.56) saturate(.82)";
  drawCover(context, asset.bitmap, asset.width, asset.height, width + 56, height + 56);
  context.restore();

  const fit = Math.min(width / asset.width, height / asset.height);
  const direction = sceneIndex % 6;
  const push = eased * eased * (3 - 2 * eased);
  const zoom = direction === 1 ? 1.19 - push * 0.16
    : direction === 2 ? 1.04 + push * 0.13
      : direction === 3 ? 1.16 - push * 0.10
        : direction === 4 ? 1.02 + push * 0.17
          : 1.045 + push * 0.12;
  const drawWidth = asset.width * fit * zoom;
  const drawHeight = asset.height * fit * zoom;
  const driftX = direction === 2 ? (0.5 - eased) * width * 0.075
    : direction === 4 ? Math.sin(eased * Math.PI) * width * 0.045
      : (eased - 0.5) * width * 0.018;
  const driftY = direction === 3 ? (0.5 - eased) * height * 0.065
    : direction === 5 ? Math.sin(eased * Math.PI) * height * 0.035
      : (0.5 - eased) * height * 0.018;
  const roll = direction === 5 ? Math.sin(eased * Math.PI) * 0.006 : 0;

  context.save();
  context.shadowColor = "rgba(0,0,0,.48)";
  context.shadowBlur = Math.max(18, width * 0.025);
  context.filter = theme === "mono" ? "grayscale(1) contrast(1.08)"
    : theme === "royal" ? "saturate(1.16) contrast(1.06)"
      : theme === "memories" ? "saturate(.88) sepia(.12) contrast(1.02)"
        : "saturate(1.08) contrast(1.04)";
  context.translate(width / 2 + driftX, height / 2 + driftY);
  context.rotate(roll);
  context.drawImage(asset.bitmap, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  context.filter = "none";
  context.restore();

  const tint = theme === "mono" ? "rgba(16,18,22,.14)"
    : theme === "royal" ? "rgba(93,59,19,.13)"
      : theme === "memories" ? "rgba(115,76,45,.12)"
        : "rgba(184,126,48,.10)";
  context.fillStyle = tint;
  context.fillRect(0, 0, width, height);

  const vignette = context.createRadialGradient(width / 2, height / 2, height * 0.12, width / 2, height / 2, height * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,.48)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
  context.restore();
}

function drawCinematicFinish(
  context: CanvasRenderingContext2D,
  time: number,
  settings: FrameSettings,
  sceneIndex: number,
): void {
  const { width, height, theme } = settings;
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.72 + sceneIndex * 0.8);

  // Soft top and bottom falloff keeps typography readable without hiding the photograph.
  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(0,0,0,.34)");
  shade.addColorStop(.18, "rgba(0,0,0,0)");
  shade.addColorStop(.72, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,.46)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);

  // Restrained champagne light leak, animated slowly across scene changes.
  if (theme !== "mono") {
    const leak = context.createRadialGradient(width * (.08 + pulse * .14), height * .12, 0, width * .08, height * .12, width * .72);
    leak.addColorStop(0, theme === "royal" ? "rgba(255,190,91,.13)" : "rgba(255,218,157,.12)");
    leak.addColorStop(1, "rgba(255,190,91,0)");
    context.fillStyle = leak;
    context.fillRect(0, 0, width, height);
  }

  // Fine film grain is deterministic per scene and kept deliberately subtle.
  let seed = (sceneIndex + 1) * 7919 + Math.floor(time * 12) * 104729;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  context.save();
  context.globalAlpha = .075;
  context.fillStyle = "#fff4dc";
  for (let i = 0; i < 170; i += 1) {
    const x = random() * width;
    const y = random() * height;
    context.fillRect(x, y, Math.max(1, width / 1200), Math.max(1, height / 1800));
  }
  context.restore();

  // Thin editorial frame and corner details.
  const inset = Math.max(18, width * .035);
  context.save();
  context.strokeStyle = theme === "mono" ? "rgba(255,255,255,.34)" : "rgba(244,218,166,.42)";
  context.lineWidth = Math.max(1, width / 1080);
  context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  const corner = width * .055;
  context.lineWidth = Math.max(1.2, width / 720);
  for (const x of [inset, width - inset]) {
    for (const y of [inset, height - inset]) {
      context.beginPath();
      context.moveTo(x, y + (y === inset ? corner : -corner));
      context.lineTo(x, y);
      context.lineTo(x + (x === inset ? corner : -corner), y);
      context.stroke();
    }
  }
  context.restore();
}

function drawEditorialText(
  context: CanvasRenderingContext2D,
  time: number,
  settings: FrameSettings,
): void {
  const width = settings.width;
  const height = settings.height;
  const duration = settings.duration;
  const title = settings.title;
  const ending = settings.ending;
  const titleFont = settings.theme === "royal" ? "Cinzel, Georgia, serif" : "Cormorant Garamond, Georgia, serif";
  const introOpacity = Math.max(0, 1 - time / 2.8);
  if (time < 2.8 && title.trim()) {
    context.save();
    context.globalAlpha = introOpacity;
    context.textAlign = "center";
    context.fillStyle = "#f8e8c4";
    context.shadowColor = "rgba(0,0,0,.65)";
    context.shadowBlur = width * 0.018;
    context.font = "600 " + Math.round(width * 0.066) + "px " + titleFont;
    const reveal = Math.min(1, Math.max(0, (2.8 - time) / 1.15));
    const titleY = height * (0.79 + (1 - reveal) * 0.018);
    context.globalAlpha = introOpacity * reveal;
    context.font = "500 " + Math.round(width * 0.016) + 'px "DM Sans", sans-serif';
    context.letterSpacing = Math.max(3, width * 0.006) + "px";
    context.fillText("M A P 1 3 2   C I N E M A", width / 2, height * 0.735, width * 0.8);
    context.font = "600 " + Math.round(width * 0.066) + "px " + titleFont;
    context.fillText(title.trim().toUpperCase(), width / 2, titleY, width * 0.86);
    context.strokeStyle = "rgba(248,232,196,.72)";
    context.lineWidth = Math.max(1, width * .0015);
    context.beginPath();
    context.moveTo(width * .32, height * .805);
    context.lineTo(width * .68, height * .805);
    context.stroke();
    context.font = "500 " + Math.round(width * 0.018) + 'px "DM Sans", sans-serif';
    context.letterSpacing = Math.max(2, width * 0.004) + "px";
    context.fillText("A STORY OF TWO HEARTS", width / 2, height * 0.825, width * 0.8);
    context.restore();
  }

  const outroStart = Math.max(0, duration - 3);
  if (time >= outroStart && ending.trim()) {
    const outroOpacity = Math.min(1, (time - outroStart) / 0.6);
    context.save();
    context.globalAlpha = outroOpacity;
    context.textAlign = "center";
    context.fillStyle = "#f8e8c4";
    context.shadowColor = "rgba(0,0,0,.7)";
    context.shadowBlur = width * 0.02;
    context.font = "italic 600 " + Math.round(width * 0.074) + "px " + titleFont;
    context.fillText(ending.trim(), width / 2, height * 0.86, width * 0.88);
    context.restore();
  }
}

export function drawReelFrame(
  canvas: HTMLCanvasElement,
  overlayCanvas: HTMLCanvasElement,
  assets: PhotoAsset[],
  slots: ReelSlot[],
  transition: number,
  time: number,
  settings: FrameSettings,
): void {
  if (!assets.length) return;
  const context = canvas.getContext("2d");
  const overlay = overlayCanvas.getContext("2d");
  if (!context || !overlay) throw new Error("Canvas rendering is unavailable.");

  // Keep transition geometry in this renderer scope; drawPhotoLayer has its own locals.
  const width = settings.width;
  const height = settings.height;
  const frame = stateAt(time, slots, transition);
  if (settings.mode === "album") {
    drawAlbumFlipFrame(context, assets, frame.current, frame.incoming, frame.incoming === null ? 0 : frame.blend, time, settings.duration);
  } else {
    drawPhotoLayer(context, assets[frame.current], frame.progress, settings, frame.current);
  }

  if (settings.mode !== "album" && frame.incoming !== null && frame.blend > 0) {
    if (overlayCanvas.width !== settings.width || overlayCanvas.height !== settings.height) {
      overlayCanvas.width = settings.width;
      overlayCanvas.height = settings.height;
    }
    drawPhotoLayer(overlay, assets[frame.incoming], frame.incomingProgress, settings, frame.incoming);
    context.save();
    const transitionStyle = frame.current % 3;
    if (transitionStyle === 0) {
      context.globalAlpha = frame.blend;
      context.drawImage(overlayCanvas, 0, 0);
    } else if (transitionStyle === 1) {
      context.beginPath();
      context.rect(width * (1 - frame.blend), 0, width * frame.blend, height);
      context.clip();
      context.drawImage(overlayCanvas, 0, 0);
    } else {
      const radius = Math.hypot(width, height) * frame.blend;
      context.beginPath();
      context.arc(width * .5, height * .48, radius, 0, Math.PI * 2);
      context.clip();
      context.drawImage(overlayCanvas, 0, 0);
    }
    context.restore();
  }

  drawCinematicFinish(context, time, settings, frame.current);
  drawEditorialText(context, time, settings);
}
