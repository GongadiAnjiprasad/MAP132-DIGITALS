import type { AnalysedPhoto, VisualAnalysis } from "./story-analysis";

export type StoryBeat = "Opening" | "Build-up" | "Highlight" | "Climax" | "Closing";
export type StoryPhoto<T> = AnalysedPhoto<T> & { storyBeat: StoryBeat; storyScore: number };

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const tonalDistance = (a: VisualAnalysis, b: VisualAnalysis) =>
  a.histogram.reduce((sum, value, index) => sum + Math.abs(value - (b.histogram[index] ?? 0)), 0) / 2;

function beatAt(position: number, count: number): StoryBeat {
  if (count <= 1) return "Highlight";
  const p = position / (count - 1);
  if (p <= 0.12) return "Opening";
  if (p <= 0.38) return "Build-up";
  if (p <= 0.62) return "Highlight";
  if (p <= 0.86) return "Climax";
  return "Closing";
}

/** Stage-aware editorial scoring from measurable image properties only (no semantic/face AI). */
export function scoreForBeat(analysis: VisualAnalysis, beat: StoryBeat): number {
  const portrait = analysis.role === "portrait" ? 1 : 0;
  const establishing = analysis.role === "establishing" ? 1 : 0;
  const detail = analysis.role === "detail" ? 1 : 0;
  const versatility = analysis.role === "versatile" ? 1 : 0;
  const contrast = clamp(analysis.contrast * 3);
  const exposure = clamp(1 - Math.abs(analysis.brightness - 0.48) / 0.58);
  const quality = clamp(analysis.quality);
  const composition = clamp(analysis.composition);
  const saturation = clamp(analysis.saturation);

  switch (beat) {
    case "Opening":
      return quality * .24 + composition * .24 + establishing * .28 + versatility * .12 + exposure * .12;
    case "Build-up":
      return quality * .2 + detail * .3 + versatility * .22 + contrast * .14 + saturation * .14 - portrait * .18 - saturation * .18;
    case "Highlight":
      return quality * .2 + portrait * .24 + saturation * .2 + composition * .2 + contrast * .16;
    case "Climax":
      return quality * .28 + contrast * .24 + saturation * .18 + composition * .2 + portrait * .1;
    case "Closing":
      return quality * .3 + portrait * .24 + composition * .24 + exposure * .16 + versatility * .06;
  }
}

/**
 * Selects each image once, creating an editorial arc and balancing visual contrast.
 * Duplicate-looking images are deferred until distinct shots are exhausted.
 * This is heuristic visual analysis; it cannot understand events, emotions or identities.
 */
export function buildCinematicStory<T>(
  photos: AnalysedPhoto<T>[],
): StoryPhoto<T>[] {
  if (photos.length <= 1) return photos.map((photo) => ({ ...photo, storyBeat: "Highlight", storyScore: scoreForBeat(photo.analysis, "Highlight") }));

  const distinct = photos.filter((photo) => photo.duplicateOf === null);
  const pool = distinct.length >= 3 ? distinct : photos;
  const unused = [...pool];
  const ordered: StoryPhoto<T>[] = [];
  for (let position = 0; position < photos.length; position += 1) {
    const beat = beatAt(position, photos.length);
    if (!unused.length) break;
    const previous = ordered.at(-1);
    const candidate = unused
      .map((photo) => {
        const base = scoreForBeat(photo.analysis, beat);
        const continuity = previous ? tonalDistance(previous.analysis, photo.analysis) : .3;
        // Small contrast reward prevents adjacent near-identical tonal frames without jarring cuts.
        const score = base + (previous ? clamp(continuity) * .1 : 0) - (previous && continuity > .72 ? (continuity - .72) * .12 : 0);
        return { photo, score };
      })
      .sort((a, b) => b.score - a.score)[0];
    if (!candidate) break;
    unused.splice(unused.indexOf(candidate.photo), 1);
    ordered.push({ ...candidate.photo, storyBeat: beat, storyScore: Math.round(candidate.score * 1000) / 1000 });
  }

  // Append visually redundant frames only after the distinct-shot arc; their original
  // relative order is retained, and all selected photos remain represented.
  if (pool !== photos) {
    const duplicates = photos.filter((photo) => photo.duplicateOf !== null);
    for (const photo of duplicates) {
      const beat = beatAt(ordered.length, photos.length);
      ordered.push({ ...photo, storyBeat: beat, storyScore: scoreForBeat(photo.analysis, beat) });
    }
  }
  return ordered;
}
