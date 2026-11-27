export type ScoreMood = "romantic" | "epic" | "dreamy";

const PROGRESSIONS: Record<ScoreMood, number[][]> = {
  romantic: [[0, 4, 7, 11], [9, 0, 4, 7], [5, 9, 0, 4], [7, 11, 2, 5]],
  epic: [[0, 7, 12, 19], [5, 12, 17, 21], [3, 10, 15, 19], [7, 14, 19, 22]],
  dreamy: [[0, 3, 7, 10], [8, 0, 3, 7], [5, 8, 0, 3], [10, 2, 5, 8]],
};

function midiFrequency(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** Creates an original, locally synthesized instrumental score. No model, samples, network or API is used. */
export async function generateCinematicScore(
  duration: number,
  mood: ScoreMood,
  sampleRate = 44100,
): Promise<AudioBuffer> {
  const OfflineContext = window.OfflineAudioContext
    || (window as typeof window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error("This browser does not support local soundtrack synthesis.");

  const frames = Math.ceil(duration * sampleRate);
  const context = new OfflineContext(2, frames, sampleRate);
  const master = context.createGain();
  const compressor = context.createDynamicsCompressor();
  master.gain.value = 0.72;
  compressor.threshold.value = -18;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.24;
  master.connect(compressor);
  compressor.connect(context.destination);

  const bpm = mood === "epic" ? 92 : mood === "dreamy" ? 76 : 84;
  const beat = 60 / bpm;
  const bar = beat * 4;
  const root = mood === "epic" ? 45 : mood === "dreamy" ? 53 : 57;
  const progression = PROGRESSIONS[mood];

  const addTone = (frequency: number, start: number, length: number, options: {
    type?: OscillatorType; gain?: number; attack?: number; release?: number;
    detune?: number; filter?: number; pan?: number;
  } = {}) => {
    if (start >= duration) return;
    const end = Math.min(duration, start + length);
    const actualLength = Math.max(0.02, end - start);
    const osc = context.createOscillator();
    const amp = context.createGain();
    const filter = context.createBiquadFilter();
    const panner = context.createStereoPanner();
    osc.type = options.type ?? "sine";
    osc.frequency.setValueAtTime(frequency, start);
    if (options.detune) osc.detune.setValueAtTime(options.detune, start);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(options.filter ?? 4200, start);
    panner.pan.setValueAtTime(options.pan ?? 0, start);
    const peak = options.gain ?? 0.06;
    const attack = Math.min(options.attack ?? 0.3, actualLength * 0.45);
    const release = Math.min(options.release ?? 0.65, actualLength * 0.5);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(peak, start + attack);
    amp.gain.setValueAtTime(peak, Math.max(start + attack, end - release));
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(filter);
    filter.connect(amp);
    amp.connect(panner);
    panner.connect(master);
    osc.start(start);
    osc.stop(end + 0.015);
  };

  const addKick = (start: number, strength: number) => {
    if (start >= duration) return;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(105, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.16);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(0.22 * strength, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, Math.min(duration, start + 0.24));
    osc.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(Math.min(duration, start + 0.25));
  };

  const addNoise = (start: number, length: number, level: number, highpass: number) => {
    if (start >= duration) return;
    const size = Math.max(1, Math.floor(Math.min(length, duration - start) * sampleRate));
    const buffer = context.createBuffer(1, size, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) {
      const fade = Math.min(1, i / (sampleRate * 0.025), (size - i) / (sampleRate * 0.18));
      data[i] = (Math.random() * 2 - 1) * Math.max(0, fade);
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const amp = context.createGain();
    filter.type = "highpass";
    filter.frequency.value = highpass;
    amp.gain.setValueAtTime(level, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + size / sampleRate);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(start);
  };

  const bars = Math.ceil(duration / bar);
  for (let index = 0; index < bars; index += 1) {
    const start = index * bar;
    const chord = progression[index % progression.length];
    const section = start / duration;
    const swell = section < 0.18 ? 0.48 + section * 1.8 : section > 0.82 ? 0.92 - (section - 0.82) * 2.8 : 0.82;
    chord.forEach((interval, voice) => {
      const note = root + interval + (voice === 3 ? 12 : 0);
      addTone(midiFrequency(note), start, bar * 1.9, {
        type: voice === 0 ? "triangle" : "sine",
        gain: (mood === "epic" ? 0.045 : 0.032) * swell,
        attack: 0.8, release: 1.2, detune: voice % 2 ? -5 : 5,
        filter: mood === "dreamy" ? 1900 : 2800,
        pan: (voice - 1.5) * 0.28,
      });
    });

    // Soft arpeggio gives the score a musical pulse instead of a static chord pad.
    for (let step = 0; step < 8; step += 1) {
      const noteIndex = [0, 2, 1, 3, 2, 1, 3, 2][step];
      const note = root + chord[noteIndex] + 12;
      const at = start + step * beat / 2;
      addTone(midiFrequency(note), at, beat * 0.42, {
        type: "triangle", gain: 0.025 * swell, attack: 0.012, release: 0.2,
        filter: 3600, pan: step % 2 ? 0.24 : -0.24,
      });
    }

    // Restrained cinematic low percussion and airy accents.
    for (let beatIndex = 0; beatIndex < 4; beatIndex += 1) {
      const at = start + beatIndex * beat;
      if (mood === "epic" || beatIndex === 0 || beatIndex === 2) addKick(at, beatIndex === 0 ? 1 : 0.58);
      if (beatIndex === 2) addNoise(at, 0.16, mood === "epic" ? 0.018 : 0.009, 5200);
    }
    if (index > 0 && index % 2 === 0) addNoise(start, 0.9, mood === "epic" ? 0.028 : 0.014, 1100);
  }

  // Intro/outro swells and a clean fade prevent abrupt starts and endings.
  for (let index = 0; index < duration; index += 8) {
    addTone(midiFrequency(root + 24), index, 7.5, {
      type: "sine", gain: 0.012, attack: 2.4, release: 2.2, filter: 1700,
    });
  }
  master.gain.setValueAtTime(0.0001, 0);
  master.gain.linearRampToValueAtTime(0.72, Math.min(2.2, duration * 0.16));
  master.gain.setValueAtTime(0.72, Math.max(0.1, duration - Math.min(3.2, duration * 0.18)));
  master.gain.linearRampToValueAtTime(0.0001, duration);

  return context.startRendering();
}
