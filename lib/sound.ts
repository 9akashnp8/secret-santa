/**
 * The globe's sounds: small ones made in code with the Web Audio API, and one
 * recorded tune for the shake. Everything here is safe to call at any time:
 * with sound off, no audio support, or a browser still waiting for a first
 * tap, it does nothing.
 *
 * A sound must never give anything away: every PIN digit makes the same one,
 * and so does every reveal.
 */

/** Draws one sound into `out`, starting at time `t`. */
type Voice = (ctx: BaseAudioContext, out: AudioNode, t: number) => void;

const STORAGE_KEY = "ss-sound";
const VOLUME = 0.6;
/** A tap's sound is dropped if audio takes longer than this to wake up. */
const TOO_LATE_MS = 400;

/* ---------- Building blocks ---------- */

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Two seconds of white noise, made once per context. */
function noise(ctx: BaseAudioContext): AudioBufferSourceNode {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

/** A gain that jumps to `peak` over `attack` seconds, then rings out over `decay`. */
function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, peak: number, attack: number, decay: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  gain.connect(out);
  return gain;
}

/** A struck tone, optionally sliding down to `to`. */
function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  { from, to = from, peak, decay, type = "sine" }: { from: number; to?: number; peak: number; decay: number; type?: OscillatorType },
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6);
  osc.connect(envelope(ctx, out, t, peak, 0.003, decay));
  osc.start(t);
  osc.stop(t + decay + 0.05);
}

/** A short burst of filtered noise, sliding from one pitch to another. */
function burst(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  { from, to = from, q = 1, peak, attack = 0.002, decay }: { from: number; to?: number; q?: number; peak: number; attack?: number; decay: number },
) {
  const source = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  source.connect(filter).connect(envelope(ctx, out, t, peak, attack, decay));
  source.start(t, Math.random());
  source.stop(t + attack + decay + 0.05);
}

/* ---------- The sounds ---------- */

export const VOICES = {
  /** A PIN digit pressed into the brass. */
  stamp: (ctx, out, t) => {
    burst(ctx, out, t, { from: 2400, to: 900, peak: 0.5, decay: 0.035 });
    tone(ctx, out, t, { from: 420, to: 240, peak: 0.35, decay: 0.07, type: "triangle" });
    tone(ctx, out, t, { from: 2150, peak: 0.07, decay: 0.14 });
  },
  /** The PIN is in: a bolt slides, then lands with a small ring. */
  locked: (ctx, out, t) => {
    burst(ctx, out, t, { from: 1400, to: 2600, q: 2, peak: 0.35, attack: 0.05, decay: 0.06 });
    burst(ctx, out, t + 0.14, { from: 1800, to: 500, peak: 0.8, decay: 0.07 });
    tone(ctx, out, t + 0.14, { from: 330, to: 150, peak: 0.55, decay: 0.16, type: "triangle" });
    tone(ctx, out, t + 0.14, { from: 1244.5, peak: 0.1, decay: 0.7 });
    tone(ctx, out, t + 0.14, { from: 1864.7, peak: 0.06, decay: 0.5 });
  },
  /** Wrong PIN: two dull knocks, in step with the slots' nudge. */
  wrong: (ctx, out, t) => {
    for (const [at, peak] of [[0, 0.5], [0.13, 0.4]]) {
      tone(ctx, out, t + at, { from: 230, to: 130, peak, decay: 0.12, type: "triangle" });
      burst(ctx, out, t + at, { from: 500, to: 300, peak: peak * 0.7, decay: 0.05 });
    }
  },
  /** A mitten across frosted glass: there, back, and a tiny squeak. */
  wipe: (ctx, out, t) => {
    burst(ctx, out, t, { from: 1800, to: 4200, q: 0.8, peak: 0.42, attack: 0.07, decay: 0.12 });
    burst(ctx, out, t + 0.17, { from: 4000, to: 2200, q: 0.8, peak: 0.36, attack: 0.06, decay: 0.16 });
    const squeak = ctx.createOscillator();
    squeak.type = "sine";
    squeak.frequency.setValueAtTime(1250, t + 0.18);
    squeak.frequency.exponentialRampToValueAtTime(1900, t + 0.32);
    squeak.connect(envelope(ctx, out, t + 0.18, 0.07, 0.05, 0.1));
    squeak.start(t + 0.18);
    squeak.stop(t + 0.4);
  },
} satisfies Record<string, Voice>;

/* ---------- On or off, remembered on this phone ---------- */

const listeners = new Set<() => void>();
let on: boolean | null = null;

export function isSoundOn(): boolean {
  if (on === null) {
    try {
      on = window.localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      on = true;
    }
  }
  return on;
}

export function subscribeToSound(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call from a tap: turning sound on also wakes the audio up. */
export function setSoundOn(next: boolean) {
  on = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  if (audio) audio.master.gain.setTargetAtTime(next ? VOLUME : 0, audio.ctx.currentTime, 0.01);
  if (next) unlockSound();
  for (const listener of listeners) listener();
}

/* ---------- Playing ---------- */

let audio: { ctx: AudioContext; master: GainNode } | null = null;

/**
 * Browsers only let sound start from a tap or key press, and phones count the
 * finger lifting, not landing. Phones also pause audio after a call or an app
 * switch, so this runs on every tap rather than just the first.
 */
export function unlockSound() {
  if (!isSoundOn()) return;
  try {
    if (!audio) {
      // Mix with whatever's playing and stay quiet on silent mode (Safari).
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = VOLUME;
      master.connect(ctx.destination);
      audio = { ctx, master };
    }
    if (audio.ctx.state !== "running") audio.ctx.resume().catch(() => {});
  } catch {
    // No Web Audio here: the app just stays quiet.
  }
}

/** Plays one of the small sounds. */
export function playSound(name: keyof typeof VOICES) {
  if (!audio || !isSoundOn()) return;
  const { ctx, master } = audio;
  const start = () => VOICES[name](ctx, master, ctx.currentTime);
  if (ctx.state === "running") {
    start();
    return;
  }
  // The tap that asked for this may also be the one waking the audio up.
  const asked = performance.now();
  ctx
    .resume()
    .then(() => {
      if (performance.now() - asked < TOO_LATE_MS) start();
    })
    .catch(() => {});
}

/* ---------- The shake's tune ---------- */

/**
 * Sleigh bells and a music box playing "Jingle Bells" (credits are in
 * public/sounds/LICENSE.txt). It runs from the start of the hold through the
 * reveal: the hold lasts "Jingle bells, jingle bells", and "way" lands at 3.2s,
 * as the name is engraved. Changing the hold or settle time breaks that match.
 */
const TUNE_URL = "/sounds/jingle-bells.mp3";

let tuneFile: Promise<ArrayBuffer> | null = null;
let tuneBuffer: Promise<AudioBuffer> | null = null;
let tune: { stop: (fade: number) => void } | null = null;

/** Fetches the tune ahead of the hold. */
export function preloadTune() {
  if (!isSoundOn()) return;
  tuneFile ??= fetch(TUNE_URL).then((response) => {
    if (!response.ok) throw new Error(`${TUNE_URL}: ${response.status}`);
    return response.arrayBuffer();
  });
  tuneFile.catch(() => {
    // Try again on the next hold.
    tuneFile = null;
  });
}

/**
 * Starts the tune from the top. If the audio is still waking up or the file is
 * still loading, it joins in at the point it would have reached by then.
 */
export function startTune() {
  stopTune(0.1);
  unlockSound();
  preloadTune();
  if (!audio || !tuneFile || !isSoundOn()) return;
  const { ctx, master } = audio;
  const began = performance.now();
  let stopped = false;
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  tune = {
    stop(fade) {
      stopped = true;
      if (!playing) return;
      playing.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
      playing.source.stop(ctx.currentTime + fade * 2);
    },
  };

  tuneBuffer ??= tuneFile.then((file) => ctx.decodeAudioData(file));
  tuneBuffer.catch(() => {
    tuneFile = null;
    tuneBuffer = null;
  });
  Promise.all([tuneBuffer, ctx.resume()])
    .then(([buffer]) => {
      const late = (performance.now() - began) / 1000;
      if (stopped || late >= buffer.duration) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      // Joining partway: ease in rather than click.
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1, ctx.currentTime + (late > 0.1 ? 0.15 : 0.005));
      source.connect(gain).connect(master);
      source.start(0, late);
      playing = { source, gain };
    })
    .catch(() => {});
}

/** Fades the tune out over `fade` seconds. */
export function stopTune(fade: number) {
  tune?.stop(fade);
  tune = null;
}
