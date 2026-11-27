export type VisualAnalysis = {
  brightness: number;
  contrast: number;
  detail: number;
  saturation: number;
  aspect: number;
  composition: number;
  quality: number;
  histogram: number[];
  role: "establishing" | "portrait" | "detail" | "versatile";
};

export type AnalysedPhoto<T> = {
  asset: T;
  originalIndex: number;
  analysis: VisualAnalysis;
  duplicateOf: number | null;
};

type PixelSource = { width: number; height: number };

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

/** Analyses measurable visual properties only; it does not claim to recognise people or scene meaning. */
export function analyseImage(bitmap: PixelSource & CanvasImageSource): VisualAnalysis {
  const width = 64;
  const height = 64;
  const canvas = typeof OffscreenCanvas !== "undefined"
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!context) throw new Error("Image analysis is unavailable in this browser.");
  context.drawImage(bitmap, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const histogram = new Array<number>(12).fill(0);
  let luminanceSum = 0;
  let luminanceSquared = 0;
  let saturationSum = 0;
  let edgeSum = 0;
  let centerEnergy = 0;
  let outerEnergy = 0;
  let centerCount = 0;
  let outerCount = 0;
  let count = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const r = pixels[offset] / 255;
      const g = pixels[offset + 1] / 255;
      const b = pixels[offset + 2] / 255;
      const luma = r * .2126 + g * .7152 + b * .0722;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      luminanceSum += luma;
      luminanceSquared += luma * luma;
      saturationSum += max === 0 ? 0 : (max - min) / max;
      histogram[Math.min(11, Math.floor(luma * 12))] += 1;
      if (x > 0) {
        const left = offset - 4;
        const leftLuma = (pixels[left] * .2126 + pixels[left + 1] * .7152 + pixels[left + 2] * .0722) / 255;
        edgeSum += Math.abs(luma - leftLuma);
      }
      if (y > 0) {
        const above = offset - width * 4;
        const aboveLuma = (pixels[above] * .2126 + pixels[above + 1] * .7152 + pixels[above + 2] * .0722) / 255;
        edgeSum += Math.abs(luma - aboveLuma);
      }
      const radial = Math.hypot((x + .5 - width / 2) / (width / 2), (y + .5 - height / 2) / (height / 2));
      if (radial < .58) { centerEnergy += luma; centerCount += 1; }
      else { outerEnergy += luma; outerCount += 1; }
      count += 1;
    }
  }

  for (let i = 0; i < histogram.length; i += 1) histogram[i] /= count;
  const brightness = luminanceSum / count;
  const contrast = Math.sqrt(Math.max(0, luminanceSquared / count - brightness * brightness));
  const detail = clamp(edgeSum / (count * .55));
  const saturation = saturationSum / count;
  const centerMean = centerCount ? centerEnergy / centerCount : brightness;
  const outerMean = outerCount ? outerEnergy / outerCount : brightness;
  const composition = clamp(.65 + Math.abs(centerMean - outerMean) * .7 - Math.abs(brightness - .5) * .25);
  const exposure = clamp(1 - Math.abs(brightness - .48) / .58);
  const quality = Math.round((exposure * .34 + clamp(contrast * 3) * .2 + detail * .24 + composition * .22) * 1000) / 1000;
  const aspect = bitmap.width / bitmap.height;
  const role = aspect > 1.28 ? "establishing" : aspect < .78 ? "portrait" : detail > .42 ? "detail" : "versatile";

  return { brightness, contrast, detail, saturation, aspect, composition, quality, histogram, role };
}

function histogramDistance(a: number[], b: number[]): number {
  return a.reduce((sum, value, index) => sum + Math.abs(value - (b[index] ?? 0)), 0) / 2;
}

/** Recommends an editorial arc using image quality, shot shape and tonal similarity; user order remains recoverable. */
export function recommendStoryOrder<T>(
  items: Array<{ asset: T; analysis: VisualAnalysis }>,
): AnalysedPhoto<T>[] {
  const analysed = items.map((item, originalIndex) => ({
    ...item,
    originalIndex,
    duplicateOf: null as number | null,
  }));

  for (let i = 0; i < analysed.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      if (histogramDistance(analysed[i].analysis.histogram, analysed[j].analysis.histogram) < .035) {
        analysed[i].duplicateOf = j;
        break;
      }
    }
  }
  if (analysed.length < 3) return analysed;

  const distinct = analysed.filter((item) => item.duplicateOf === null);
  const hasEnoughDistinctShots = distinct.length >= 3;
  const pool = hasEnoughDistinctShots ? distinct : analysed;
  const byQuality = [...pool].sort((a, b) => b.analysis.quality - a.analysis.quality);
  const opening = byQuality.find((item) => item.analysis.role === "establishing") ?? byQuality[0];
  const remaining = pool.filter((item) => item !== opening);
  const closing = [...remaining].sort((a, b) => {
    const aScore = a.analysis.quality + (a.analysis.role === "portrait" ? .12 : 0) + a.analysis.composition * .08;
    const bScore = b.analysis.quality + (b.analysis.role === "portrait" ? .12 : 0) + b.analysis.composition * .08;
    return bScore - aScore;
  })[0];
  const middle = remaining.filter((item) => item !== closing).sort((a, b) => {
    const roleOrder = { detail: 0, versatile: 1, portrait: 2, establishing: 3 };
    return roleOrder[a.analysis.role] - roleOrder[b.analysis.role];
  });
  const ordered = [opening, ...middle, ...(closing ? [closing] : [])];
  // When there are too few distinct shots, `pool` already contains every photo;
  // appending duplicates again would inflate the collection (e.g. 3 identical photos -> 5).
  const duplicates = hasEnoughDistinctShots
    ? analysed.filter((item) => item.duplicateOf !== null)
    : [];
  return [...ordered, ...duplicates];
}
