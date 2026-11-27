import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
} from "mediabunny";
import "./auto-reel.css";
import { closePhotoAssets, drawReelFrame, loadPhoto, type FrameSettings, type PhotoAsset, type ReelTheme } from "./engine";
import { buildBeatAlignedTimeline, buildTimeline, frameCount } from "./timeline";
import { recommendStoryOrder } from "./story-analysis";
import { buildCinematicStory } from "./story-engine";
import { generateCinematicScore, type ScoreMood } from "./soundtrack";
import { mixPageTurnSfx, pageTurnTimes } from "./album-flip";

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error("Missing page element: " + id);
  return element as T;
};

const photoInput = byId<HTMLInputElement>("reelPhotos");
const musicInput = byId<HTMLInputElement>("reelMusic");
const soundtrackMode = byId<HTMLSelectElement>("reelSoundtrackMode");
const scoreMood = byId<HTMLSelectElement>("reelScoreMood");
const scoreMoodField = byId<HTMLDivElement>("scoreMoodField");
const uploadMusicField = byId<HTMLDivElement>("uploadMusicField");
const durationSelect = byId<HTMLSelectElement>("reelDuration");
const aspectSelect = byId<HTMLSelectElement>("reelAspect");
const qualitySelect = byId<HTMLSelectElement>("reelQuality");
const modeSelect = byId<HTMLSelectElement>("reelMode");
const themeSelect = byId<HTMLSelectElement>("reelTheme");
const titleInput = byId<HTMLInputElement>("reelTitle");
const endingInput = byId<HTMLInputElement>("reelEnding");
const photoGrid = byId<HTMLDivElement>("photoGrid");
const photoCount = byId<HTMLElement>("photoCount");
const musicName = byId<HTMLElement>("musicName");
const previewCanvas = byId<HTMLCanvasElement>("reelPreview");
const previewLayer = document.createElement("canvas");
const scrubber = byId<HTMLInputElement>("reelScrubber");
const scrubTime = byId<HTMLElement>("scrubTime");
const generateButton = byId<HTMLButtonElement>("generateReel");
const progress = byId<HTMLDivElement>("renderProgress");
const progressFill = byId<HTMLDivElement>("renderProgressFill");
const progressLabel = byId<HTMLElement>("renderProgressLabel");
const status = byId<HTMLElement>("reelStatus");
const outputPanel = byId<HTMLDivElement>("reelOutput");
const outputVideo = byId<HTMLVideoElement>("reelOutputVideo");
const downloadLink = byId<HTMLAnchorElement>("downloadReel");

let assets: PhotoAsset[] = [];
let storyBeatByAsset = new Map<PhotoAsset, string>();
let musicFile: File | null = null;
let outputUrl: string | null = null;
let loading = false;

function getDuration(): number {
  const duration = Number(durationSelect.value);
  if (![30, 60, 90, 120].includes(duration)) {
    throw new Error("Choose a reel duration of 30, 60, 90 or 120 seconds.");
  }
  return duration;
}

function getDimensions(): { width: number; height: number } {
  const base = qualitySelect.value === "720" ? 720 : 1080;
  if (aspectSelect.value === "16:9") return { width: base === 720 ? 1280 : 1920, height: base };
  if (aspectSelect.value === "1:1") return { width: base, height: base };
  if (aspectSelect.value === "4:5") return { width: base, height: Math.round(base * 1.25) };
  return { width: base, height: Math.round(base * 16 / 9) };
}

function frameSettings(width: number, height: number, duration: number): FrameSettings {
  return {
    width,
    height,
    duration,
    transition: 0.38,
    theme: themeSelect.value as ReelTheme,
    title: titleInput.value || "Eternal Love",
    ending: endingInput.value || "Together, Forever.",
    mode: modeSelect.value as "album" | "cinematic",
  };
}

function drawPreview(time = Number(scrubber.value || 0)): void {
  if (!assets.length) return;
  const duration = getDuration();
  const requestedTransition = modeSelect.value === "album" ? 0.72 : 0.38;
  const timeline = soundtrackMode.value === "generate"
    ? buildBeatAlignedTimeline(assets.length, duration, scoreMood.value === "epic" ? 92 : scoreMood.value === "dreamy" ? 76 : 84, requestedTransition)
    : buildTimeline(assets.length, duration, requestedTransition);
  const width = 360;
  const height = aspectSelect.value === "16:9" ? 203
    : aspectSelect.value === "1:1" ? 360
      : aspectSelect.value === "4:5" ? 450 : 640;
  previewCanvas.dataset.mode = modeSelect.value;\n  previewCanvas.width = width;
  previewCanvas.height = height;
  previewCanvas.style.aspectRatio = width + " / " + height;
  previewLayer.width = width;
  previewLayer.height = height;
  drawReelFrame(
    previewCanvas,
    previewLayer,
    assets,
    timeline.slots,
    timeline.transition,
    time,
    frameSettings(width, height, duration),
  );
  scrubTime.textContent = time.toFixed(1) + "s / " + duration.toFixed(1) + "s";
}

function setStatus(message: string, kind: "normal" | "error" | "success" = "normal"): void {
  status.textContent = message;
  status.dataset.kind = kind;
}

function updateControls(): void {
  generateButton.disabled = !assets.length || loading;
  photoCount.textContent = assets.length
    ? assets.length + " photo" + (assets.length === 1 ? "" : "s") + " ready"
    : "No photos added yet";
  const duration = getDuration();
  scrubber.max = String(duration);
  scrubber.value = "0";
  drawPreview(0);
}

async function acceptPhotos(files: FileList | File[]): Promise<void> {
  const selected = Array.from(files).filter((file) => file.type.startsWith("image/"));
  if (!selected.length) {
    setStatus("Choose image files such as JPG, PNG or WebP.", "error");
    return;
  }

  loading = true;
  generateButton.disabled = true;
  setStatus("Analysing " + selected.length + " selected photos locally…");
  const loaded: PhotoAsset[] = [];
  try {
    for (let index = 0; index < selected.length; index += 1) {
      loaded.push(await loadPhoto(selected[index], index));
      setStatus("Analysing photos… " + (index + 1) + " of " + selected.length);
      if (index % 4 === 0) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    closePhotoAssets(assets);
    const analysed = recommendStoryOrder(loaded.map((asset) => ({ asset, analysis: asset.analysis })));
    const story = buildCinematicStory(analysed);
    assets = story.map((item) => item.asset);
    storyBeatByAsset = new Map(story.map((item) => [item.asset, item.storyBeat]));
    photoGrid.replaceChildren();
    for (const asset of assets) {
      const card = document.createElement("div");
      card.className = "photo-thumb";
      const image = document.createElement("img");
      image.src = asset.url;
      image.alt = asset.file.name;
      const label = document.createElement("span");
      const role = asset.analysis.role.charAt(0).toUpperCase() + asset.analysis.role.slice(1);
      label.textContent = (storyBeatByAsset.get(asset) ?? role) + " · " + asset.file.name + " · " + role + " · " + Math.round(asset.analysis.quality * 100) + "%";
      card.append(image, label);
      photoGrid.append(card);
    }
    setStatus(assets.length + " photos analysed locally and arranged into an Opening → Build-up → Highlight → Climax → Closing arc using composition, exposure, contrast, saturation, detail and tonal variety. No semantic/face AI is used; this is a heuristic editorial suggestion.", "success");
    updateControls();
  } catch (error) {
    for (const asset of loaded) closePhotoAssets([asset]);
    setStatus(error instanceof Error ? error.message : "Could not read the selected photos.", "error");
  } finally {
    loading = false;
    generateButton.disabled = !assets.length;
  }
}

async function prepareMusic(file: File, duration: number): Promise<AudioBuffer> {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) throw new Error("This browser does not support audio processing.");
  const context = new AudioContextClass();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    const channels = Math.min(2, decoded.numberOfChannels);
    const length = Math.ceil(duration * decoded.sampleRate);
    const result = context.createBuffer(channels, length, decoded.sampleRate);
    const fadeSeconds = Math.min(2.8, duration * 0.18);
    const fadeStart = Math.max(0, duration - fadeSeconds);

    for (let channel = 0; channel < channels; channel += 1) {
      const source = decoded.getChannelData(Math.min(channel, decoded.numberOfChannels - 1));
      const target = result.getChannelData(channel);
      for (let index = 0; index < length; index += 1) {
        const sourceSample = source[index % source.length] ?? 0;
        const seconds = index / decoded.sampleRate;
        const fadeOut = seconds > fadeStart ? Math.max(0, (duration - seconds) / fadeSeconds) : 1;
        const fadeIn = Math.min(1, seconds / Math.min(1.25, duration * 0.12));
        target[index] = sourceSample * 0.88 * fadeIn * fadeOut;
      }
    }
    return result;
  } finally {
    await context.close();
  }
}

async function renderReel(): Promise<void> {
  if (!assets.length || loading) return;
  let duration: number;
  try {
    duration = getDuration();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Invalid duration.", "error");
    return;
  }

  loading = true;
  generateButton.disabled = true;
  outputPanel.hidden = true;
  progress.hidden = false;
  progressFill.style.width = "0%";
  progressLabel.textContent = "Checking browser encoding support…";
  setStatus("Preparing your cinematic reel. Keep this tab open while rendering.");

  let videoSource: CanvasSource | null = null;
  let audioSource: AudioBufferSource | null = null;

  try {
    const dimensions = getDimensions();
    const width = dimensions.width;
    const height = dimensions.height;
    const fps = 30;
    const totalFrames = frameCount(duration, fps);
    const requestedTransition = modeSelect.value === "album" ? 0.72 : 0.38;
    const timeline = soundtrackMode.value === "generate"
      ? buildBeatAlignedTimeline(assets.length, duration, scoreMood.value === "epic" ? 92 : scoreMood.value === "dreamy" ? 76 : 84, requestedTransition)
      : buildTimeline(assets.length, duration, requestedTransition);
    const settings = frameSettings(width, height, duration);
    const renderCanvas = document.createElement("canvas");
    renderCanvas.width = width;
    renderCanvas.height = height;
    const renderLayer = document.createElement("canvas");
    renderLayer.width = width;
    renderLayer.height = height;

    const format = new Mp4OutputFormat();
    const videoCodec = await getFirstEncodableVideoCodec(
      ["avc", "vp9"],
      { width, height, frameRate: fps, quality: new Quality("high") },
    );
    if (!videoCodec) {
      throw new Error("This browser cannot encode a compatible MP4 video at this resolution. Try 720p or a current version of Chrome.");
    }

    const useGeneratedScore = soundtrackMode.value === "generate";
    const albumMode = modeSelect.value === "album";
    const hasAudio = useGeneratedScore || Boolean(musicFile) || albumMode;
    const audioCodec = hasAudio ? await getFirstEncodableAudioCodec(["aac", "opus"]) : null;
    if (hasAudio && !audioCodec) {
      throw new Error("This browser cannot encode audio. Try a current version of Chrome or render without a soundtrack.");
    }

    const target = new BufferTarget();
    const output = new Output({ format, target });
    videoSource = new CanvasSource(renderCanvas, {
      codec: videoCodec,
      quality: new Quality("high"),
      transform: { frameRate: fps },
    });
    output.addVideoTrack(videoSource);

    if (hasAudio && audioCodec) {
      audioSource = new AudioBufferSource({ codec: audioCodec, quality: new Quality("high") });
      output.addAudioTrack(audioSource);
    }

    await output.start();

    if (audioSource) {
      setStatus(useGeneratedScore ? "Composing an original soundtrack locally…" : "Preparing your selected music track…");
      let audioBuffer: AudioBuffer;
      if (useGeneratedScore) audioBuffer = await generateCinematicScore(duration, scoreMood.value as ScoreMood);
      else if (musicFile) audioBuffer = await prepareMusic(musicFile, duration);
      else {
        const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) throw new Error("Audio processing is unavailable for page-turn effects.");
        const silenceContext = new AudioContextClass();
        audioBuffer = silenceContext.createBuffer(2, Math.ceil(duration * silenceContext.sampleRate), silenceContext.sampleRate);
        await silenceContext.close();
      }
      if (albumMode) mixPageTurnSfx(audioBuffer, pageTurnTimes(timeline.slots, duration));
      await audioSource.add(audioBuffer);
      audioSource.close();
      if (audioCodec === "opus") {
        setStatus("AAC is unavailable on this device; using Opus audio in the MP4 container. Playback compatibility may vary.");
      }
    }

    for (let frame = 0; frame < totalFrames; frame += 1) {
      const time = frame / fps;
      drawReelFrame(renderCanvas, renderLayer, assets, timeline.slots, timeline.transition, time, settings);
      await videoSource.add(time, 1 / fps);

      if (frame % 6 === 0 || frame === totalFrames - 1) {
        const percent = Math.round(((frame + 1) / totalFrames) * 100);
        progressFill.style.width = percent + "%";
        progressLabel.textContent = "Rendering " + percent + "% · frame " + (frame + 1) + " of " + totalFrames;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }

    videoSource.close();
    await output.finalize();
    const buffer = target.buffer;
    if (!buffer) throw new Error("The MP4 renderer returned an empty file.");

    const blob = new Blob([buffer], { type: "video/mp4" });
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputUrl = URL.createObjectURL(blob);
    outputVideo.src = outputUrl;
    downloadLink.href = outputUrl;
    downloadLink.download = "MAP132-Eternal-Love-" + Date.now() + ".mp4";
    outputPanel.hidden = false;
    progressLabel.textContent = "Finished · MP4 ready";
    progressFill.style.width = "100%";
    setStatus("Your " + duration + "-second " + (albumMode ? "cinematic album flip" : "reel") + " is ready with " + (useGeneratedScore ? "an original locally synthesized score" : musicFile ? "your selected soundtrack" : albumMode ? "synchronized paper-turn sound effects" : "no soundtrack") + ". Rendered locally in your browser.", "success");
    outputPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    try { videoSource?.close(); } catch { /* already closed */ }
    try { audioSource?.close(); } catch { /* already closed */ }
    setStatus(error instanceof Error ? error.message : "Video rendering failed.", "error");
    progressLabel.textContent = "Rendering stopped";
  } finally {
    loading = false;
    generateButton.disabled = !assets.length;
  }
}

photoInput.addEventListener("change", () => {
  if (photoInput.files) void acceptPhotos(photoInput.files);
});

musicInput.addEventListener("change", () => {
  musicFile = musicInput.files?.[0] ?? null;
  musicName.textContent = musicFile ? musicFile.name : "No music selected";
});

soundtrackMode.addEventListener("change", () => {
  const generated = soundtrackMode.value === "generate";
  scoreMoodField.hidden = !generated;
  uploadMusicField.hidden = generated;
  setStatus(generated ? "An original instrumental score will be synthesized locally during rendering." : "Choose an audio file you have permission to use.");
});

durationSelect.addEventListener("change", () => {
  try { updateControls(); } catch (error) {
    setStatus(error instanceof Error ? error.message : "Check your duration.", "error");
  }
});

for (const control of [aspectSelect, themeSelect, titleInput, endingInput, modeSelect]) {
  control.addEventListener("input", () => {
    try { updateControls(); } catch (error) {
      setStatus(error instanceof Error ? error.message : "Check your reel settings.", "error");
    }
  });
}

qualitySelect.addEventListener("change", () => {
  setStatus("Export profile updated. Full HD is selected by default.", "normal");
});
scrubber.addEventListener("input", () => drawPreview(Number(scrubber.value)));
generateButton.addEventListener("click", () => void renderReel());

window.addEventListener("beforeunload", () => {
  closePhotoAssets(assets);
  if (outputUrl) URL.revokeObjectURL(outputUrl);
});

updateControls();
