import { buildTimeline, stateAt, type ReelSlot } from "./timeline";

export type PhotoAsset = {
  file: File;
  bitmap: ImageBitmap;
  url: string;
  width: number;
  height: number;
  score: number;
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

export async function loadPhoto(file: File): Promise<PhotoAsset> {
  if (!file.type.startsWith("image/")) {
    throw new Error(file.name + " is not a supported image.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }

  return {
    file,
    bitmap,
    url: URL.createObjectURL(file),
    width: bitmap.width,
    height: bitmap.height,
    score: scorePhoto(bitmap),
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
  const zoom = 0.94 + eased * 0.09;
  const drawWidth = asset.width * fit * zoom;
  const drawHeight = asset.height * fit * zoom;
  const driftX = Math.sin(eased * Math.PI) * width * 0.012;
  const driftY = Math.cos(eased * Math.PI) * height * 0.009;

  context.save();
  context.shadowColor = "rgba(0,0,0,.48)";
  context.shadowBlur = Math.max(18, width * 0.025);
  context.drawImage(
    asset.bitmap,
    (width - drawWidth) / 2 + driftX,
    (height - drawHeight) / 2 + driftY,
    drawWidth,
    drawHeight,
  );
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
    context.fillText(title.trim().toUpperCase(), width / 2, height * 0.79, width * 0.86);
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

  const frame = stateAt(time, slots, transition);
  drawPhotoLayer(context, assets[frame.current], frame.progress, settings);

  if (frame.incoming !== null && frame.blend > 0) {
    if (overlayCanvas.width !== settings.width || overlayCanvas.height !== settings.height) {
      overlayCanvas.width = settings.width;
      overlayCanvas.height = settings.height;
    }
    drawPhotoLayer(overlay, assets[frame.incoming], frame.incomingProgress, settings);
    context.save();
    context.globalAlpha = frame.blend;
    context.drawImage(overlayCanvas, 0, 0);
    context.restore();
  }

  drawEditorialText(context, time, settings);
}
