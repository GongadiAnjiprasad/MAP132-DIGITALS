export type ReelSlot = {
  index: number;
  start: number;
  duration: number;
  end: number;
};

export type ReelFrameState = {
  current: number;
  progress: number;
  incoming: number | null;
  incomingProgress: number;
  blend: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function buildTimeline(
  itemCount: number,
  totalSeconds: number,
  requestedTransition = 0.38,
): { slots: ReelSlot[]; transition: number; total: number } {
  if (!Number.isInteger(itemCount) || itemCount < 1) {
    throw new Error("Add at least one photo to create a reel.");
  }
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    throw new Error("Reel duration must be greater than zero.");
  }

  const transition = itemCount > 1
    ? clamp(requestedTransition, 0, Math.min(0.8, totalSeconds / itemCount * 0.42))
    : 0;
  const perItem = (totalSeconds + transition * (itemCount - 1)) / itemCount;
  const slots: ReelSlot[] = [];
  let start = 0;

  for (let index = 0; index < itemCount; index += 1) {
    const duration = perItem;
    slots.push({ index, start, duration, end: start + duration });
    start += duration - (index < itemCount - 1 ? transition : 0);
  }

  return { slots, transition, total: slots.at(-1)?.end ?? 0 };
}

export function stateAt(
  time: number,
  slots: ReelSlot[],
  transition: number,
): ReelFrameState {
  if (!slots.length) throw new Error("Cannot preview an empty reel.");

  const total = slots[slots.length - 1].end;
  const t = clamp(time, 0, Math.max(0, total - 0.000001));
  let index = slots.findIndex((slot) => t < slot.end);
  if (index < 0) index = slots.length - 1;

  const current = slots[index];
  const progress = clamp((t - current.start) / current.duration, 0, 1);

  if (index + 1 < slots.length && transition > 0) {
    const next = slots[index + 1];
    if (t >= next.start) {
      return {
        current: index,
        progress,
        incoming: index + 1,
        incomingProgress: clamp((t - next.start) / next.duration, 0, 1),
        blend: clamp((t - next.start) / transition, 0, 1),
      };
    }
  }

  return { current: index, progress, incoming: null, incomingProgress: 0, blend: 0 };
}

export function frameCount(totalSeconds: number, fps = 30): number {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    throw new Error("Duration must be greater than zero.");
  }
  if (!Number.isInteger(fps) || fps < 1) throw new Error("FPS must be a positive integer.");
  return Math.max(1, Math.round(totalSeconds * fps));
}
