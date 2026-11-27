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
import { buildTimeline, frameCount } from "./timeline";

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error("Missing page element: " + id);
  return element as T;
};

const photoInput = byId<HTMLInputElement>("reelPhotos");
const musicInput = byId<HTMLInputElement>("reelMusic");
const durationSelect = byId<HTMLSelectElement>("reelDuration");
const customDuration = byId<HTMLInputElement>("reelCustomDuration");
const aspectSelect = byId<HTMLSelectElement>("reelAspect");
const qualitySelect = byId<HTMLSelectElement>("reelQuality");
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
let musicFile: File | null = null;
let outputUrl: string | null = null;
let loading = false;

function getDuration(): number {
  if (durationSelect.value === "custom") {
    const value = Number(customDuration.value);
    if (!Number.isFinite(value) || value < 5 || value > 300) {
      throw new Error("Choose a custom duration between 5 and 300 seconds.");
    }
    return value;
  }
  return Number(durationSelect.value);
}

function getDimensions(): { width: number; height: number } {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const profile = qualitySelect.value === "auto"
    ? ((memory && memory <= 4) || window.innerWidth < 700 ? 720 : 1080)
    : Number(qualitySelect.value);
  const base = profile === 720 ? 720 : 1080;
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
  };
}

function drawPreview(time = Number(scrubber.value || 0)): void {
  if (!assets.length) return;
  const duration = getDuration();
  const timeline = buildTimeline(assets.length, duration, 0.38);
  const width = 360;
  const height = aspectSelect.value === "16:9" ? 203
    : aspectSelect.value === "1:1" ? 360
      : aspectSelect.value === "4:5" ? 450 : 640;
  previewCanvas.width = width;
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
  customDuration.hidden = durationSelect.value !== "custom";
  customDuration.parentElement?.toggleAttribute("hidden", durationSelect.value !== "custom");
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
      loaded.push(await loadPhoto(selected[index]));
      setStatus("Analysing photos… " + (index + 1) + " of " + selected.length);
      if (index % 4 === 0) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    closePhotoAssets(assets);
    assets = loaded;
    photoGrid.replaceChildren();
    for (const asset of assets) {
      const card = document.createElement("div");
      card.className = "photo-thumb";
      const image = document.createElement("img");
      image.src = asset.url;
      image.alt = asset.file.name;
      const label = document.createElement("span");
      label.textContent = asset.file.name;
      card.append(image, label);
      photoGrid.append(card);
    }
    setStatus(assets.length + " photos analysed. Original upload order is preserved; processing stays in this browser.", "success");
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
        const fade = seconds > fadeStart ? Math.max(0, (duration - seconds) / fadeSeconds) : 1;
        target[index] = sourceSample * 0.88 * fade;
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
    const timeline = buildTimeline(assets.length, duration, 0.38);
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

    const audioCodec = musicFile ? await getFirstEncodableAudioCodec(["aac", "opus"]) : null;
    if (musicFile && !audioCodec) {
      throw new Error("This browser cannot encode the selected music track. Try a current version of Chrome or render without music.");
    }

    const target = new BufferTarget();
    const output = new Output({ format, target });
    videoSource = new CanvasSource(renderCanvas, {
      codec: videoCodec,
      quality: new Quality("high"),
      transform: { frameRate: fps },
    });
    output.addVideoTrack(videoSource);

    if (musicFile && audioCodec) {
      audioSource = new AudioBufferSource({ codec: audioCodec, quality: new Quality("high") });
      output.addAudioTrack(audioSource);
    }

    await output.start();

    if (musicFile && audioSource) {
      const audioBuffer = await prepareMusic(musicFile, duration);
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
    setStatus("Your " + duration + "-second reel is ready. The file was rendered locally in your browser.", "success");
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

durationSelect.addEventListener("change", () => {
  try { updateControls(); } catch (error) {
    setStatus(error instanceof Error ? error.message : "Check your duration.", "error");
  }
});

for (const control of [customDuration, aspectSelect, themeSelect, titleInput, endingInput]) {
  control.addEventListener("input", () => {
    try { updateControls(); } catch (error) {
      setStatus(error instanceof Error ? error.message : "Check your reel settings.", "error");
    }
  });
}

qualitySelect.addEventListener("change", () => {
  setStatus("Export quality updated. Rendering uses your device's supported encoder.", "normal");
});
scrubber.addEventListener("input", () => drawPreview(Number(scrubber.value)));
generateButton.addEventListener("click", () => void renderReel());

window.addEventListener("beforeunload", () => {
  closePhotoAssets(assets);
  if (outputUrl) URL.revokeObjectURL(outputUrl);
});

updateControls();
