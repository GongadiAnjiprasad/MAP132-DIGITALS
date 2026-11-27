import type { PhotoAsset } from "./engine";
function clamp(value: number, min: number, max: number): number { return Math.min(max, Math.max(min, value)); }

export type FlipStrip = { x: number; scaleX: number; curveY: number; shade: number; backside: boolean };

/** Geometry for a paper strip rotating around a travelling fold line. */
export function flipStripGeometry(stripIndex: number, stripCount: number, progress: number, width: number): FlipStrip {
  const p = clamp(progress, 0, 1);
  const u = (stripIndex + 0.5) / stripCount;
  const left = stripIndex / stripCount;
  const angle = p * Math.PI;
  const fold = width * (1 - p);
  const scaleX = Math.cos(angle);
  const x = fold + (left * width - width) * scaleX;
  return {
    x,
    scaleX,
    curveY: Math.sin(angle) * width * 0.105 * Math.sin(u * Math.PI),
    shade: Math.abs(Math.sin(angle)) * (0.18 + 0.22 * Math.sin(u * Math.PI)),
    backside: p > 0.5,
  };
}

export function pageTurnTimes(slots: Array<{ start: number }>, duration: number): number[] {
  return [0.34, ...slots.slice(1).map((slot) => slot.start), Math.max(0.1, duration - 1.35)]
    .filter((time, index, all) => time > 0 && time < duration && all.indexOf(time) === index)
    .sort((a, b) => a - b);
}

function drawCoverImage(ctx: CanvasRenderingContext2D, image: CanvasImageSource, sw: number, sh: number, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPage(ctx: CanvasRenderingContext2D, asset: PhotoAsset, x: number, y: number, w: number, h: number, width: number) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.52)";
  ctx.shadowBlur = width * .028;
  ctx.shadowOffsetX = width * .008;
  ctx.shadowOffsetY = width * .014;
  ctx.fillStyle = "#f4eee2";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  const margin = width * .026;
  ctx.fillStyle = "#f7f1e7";
  ctx.fillRect(x + margin, y + margin, w - margin * 2, h - margin * 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + margin * 1.2, y + margin * 1.2, w - margin * 2.4, h - margin * 2.4);
  ctx.clip();
  drawCoverImage(ctx, asset.bitmap, asset.width, asset.height, x + margin * 1.2, y + margin * 1.2, w - margin * 2.4, h - margin * 2.4);
  ctx.restore();
  ctx.strokeStyle = "rgba(126,94,49,.28)";
  ctx.lineWidth = Math.max(1, width / 1080);
  ctx.strokeRect(x + margin, y + margin, w - margin * 2, h - margin * 2);
}

export function drawAlbumFlipFrame(
  ctx: CanvasRenderingContext2D,
  assets: PhotoAsset[],
  current: number,
  incoming: number | null,
  progress: number,
  time: number,
  duration: number,
) {
  if (!assets.length) return;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const p = clamp(progress, 0, 1);
  const pageX = width * .085;
  const pageY = height * .075;
  const pageW = width * .83;
  const pageH = height * .85;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  const desk = ctx.createLinearGradient(0, 0, width, height);
  desk.addColorStop(0, "#18120d");
  desk.addColorStop(.52, "#33261a");
  desk.addColorStop(1, "#110e0b");
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * .5, height * .48, 0, width * .5, height * .48, width * .7);
  glow.addColorStop(0, "rgba(222,183,117,.12)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Incoming sheet sits below the turning page, with a realistic album gutter.
  const nextIndex = incoming ?? Math.min(current + 1, assets.length - 1);
  drawPage(ctx, assets[nextIndex], pageX, pageY, pageW, pageH, width);
  ctx.fillStyle = "rgba(32,22,12,.16)";
  ctx.fillRect(width * .49, pageY, width * .02, pageH);
  const active = assets[current];
  const strips = Math.max(28, Math.min(72, Math.round(width / 20)));
  const stripW = pageW / strips;
  for (let i = 0; i < strips; i += 1) {
    const geo = flipStripGeometry(i, strips, p, pageW);
    const sx = i * stripW;
    const destX = pageX + geo.x;
    const destY = pageY + geo.curveY;
    const visibleW = Math.max(.25, Math.abs(stripW * geo.scaleX));
    if (!geo.backside) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.28)";
      ctx.shadowBlur = width * .008;
      ctx.fillStyle = "#f6f0e5";
      ctx.fillRect(destX, destY, visibleW, pageH);
      const inset = width * .025;
      const innerW = pageW - inset * 2.4;
      const innerH = pageH - width * .04;
      const imageAspect = active.width / active.height;
      const pageAspect = innerW / innerH;
      const cropW = imageAspect > pageAspect ? active.height * pageAspect : active.width;
      const cropH = imageAspect > pageAspect ? active.height : active.width / pageAspect;
      const cropX = (active.width - cropW) / 2;
      const cropY = (active.height - cropH) / 2;
      const sourceX = cropX + (i / strips) * cropW;
      const sourceW = cropW / strips;
      ctx.beginPath();
      ctx.rect(destX, destY, visibleW, pageH);
      ctx.clip();
      ctx.translate(destX, destY);
      ctx.scale(geo.scaleX < 0 ? -1 : 1, 1);
      const imageX = geo.scaleX < 0 ? -visibleW : 0;
      ctx.drawImage(active.bitmap, sourceX, cropY, sourceW, cropH, imageX, width * .02, visibleW, pageH - width * .04);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = "#eee6d7";
      ctx.fillRect(destX, destY, visibleW, pageH);
      const paper = ctx.createLinearGradient(destX, 0, destX + visibleW, 0);
      paper.addColorStop(0, "rgba(88,60,30,.2)");
      paper.addColorStop(.45, "rgba(255,255,255,.08)");
      paper.addColorStop(1, "rgba(90,60,35,.15)");
      ctx.fillStyle = paper;
      ctx.fillRect(destX, destY, visibleW, pageH);
      ctx.restore();
    }
    if (geo.shade > .02) {
      ctx.fillStyle = "rgba(0,0,0," + geo.shade.toFixed(3) + ")";
      ctx.fillRect(destX, destY, visibleW, pageH);
    }
  }

  // Moving fold shadow and subtle page-stack edge.
  const foldX = pageX + pageW * (1 - p);
  const foldShadow = ctx.createLinearGradient(foldX - width * .025, 0, foldX + width * .025, 0);
  foldShadow.addColorStop(0, "rgba(0,0,0,0)");
  foldShadow.addColorStop(.5, "rgba(0,0,0,.38)");
  foldShadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = foldShadow;
  ctx.fillRect(foldX - width * .025, pageY, width * .05, pageH);
  ctx.restore();

  // Opening and closing use a hinged cover overlay rather than a dissolve.
  const opening = clamp(1 - time / 1.65, 0, 1);
  const closing = clamp((time - (duration - 1.9)) / 1.9, 0, 1);
  const cover = Math.max(opening, closing);
  if (cover > 0) {
    ctx.save();
    const panelW = pageW * cover;
    const panelX = closing > 0 ? pageX + pageW - panelW : pageX;
    ctx.fillStyle = "#24180e";
    ctx.fillRect(panelX, pageY, panelW, pageH);
    const leather = ctx.createLinearGradient(panelX, pageY, panelX + panelW, pageY + pageH);
    leather.addColorStop(0, "#68472b");
    leather.addColorStop(.45, "#302014");
    leather.addColorStop(1, "#8c6740");
    ctx.fillStyle = leather;
    ctx.fillRect(panelX, pageY, panelW, pageH);
    ctx.strokeStyle = "rgba(239,207,151,.55)";
    ctx.lineWidth = Math.max(1, width * .003);
    ctx.strokeRect(panelX + width * .028, pageY + width * .028, Math.max(0, panelW - width * .056), pageH - width * .056);
    ctx.strokeStyle = "rgba(239,207,151,.28)";
    ctx.lineWidth = Math.max(1, width * .0012);
    ctx.strokeRect(panelX + width * .04, pageY + width * .04, Math.max(0, panelW - width * .08), pageH - width * .08);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f2ddb0";
    ctx.font = "600 " + Math.round(width * .042) + "px Georgia, serif";
    ctx.fillText("A STORY TO REMEMBER", panelX + panelW / 2, height * .47, panelW * .85);
    ctx.font = "italic 500 " + Math.round(width * .027) + "px Georgia, serif";
    ctx.fillText("MAP132 · CINEMATIC ALBUM", panelX + panelW / 2, height * .54, panelW * .85);
    const edge = ctx.createLinearGradient(panelX + panelW - width * .025, 0, panelX + panelW, 0);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,.48)");
    ctx.fillStyle = edge;
    ctx.fillRect(panelX + panelW - width * .025, pageY, width * .025, pageH);
    ctx.restore();
  }
}

/** Mix a short, locally synthesized paper-rustle sweep at each page turn into the chosen/generated score. */
export function mixPageTurnSfx(buffer: AudioBuffer, times: number[], volume = 0.16): void {
  const sampleRate = buffer.sampleRate;
  const length = Math.min(Math.round(sampleRate * 0.34), buffer.length);
  const channels = Math.min(2, buffer.numberOfChannels);
  const cueSamples = times.map((time) => Math.round(time * sampleRate));
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (const start of cueSamples) {
      if (start >= data.length || start < 0) continue;
      let filtered = 0;
      let seed = 712367 + start + channel * 197;
      const attack = 0.018;
      for (let i = 0; i < length && start + i < data.length; i += 1) {
        seed = (seed * 16807) % 2147483647;
        const noise = seed / 1073741823.5 - 1;
        const t = i / sampleRate;
        const envelope = Math.pow(Math.sin(Math.PI * Math.min(1, t / .34)), 1.15) * Math.exp(-t * 2.8);
        filtered += (noise - filtered) * (0.16 + 0.08 * Math.sin(t * 19));
        const sweep = Math.sin(2 * Math.PI * (210 + 460 * Math.exp(-t * 8)) * t) * 0.13;
        const click = t < attack ? Math.sin(2 * Math.PI * 980 * t) * (1 - t / attack) * 0.08 : 0;
        data[start + i] += (filtered * 0.72 + sweep + click) * envelope * volume;
      }
    }
  }
}
