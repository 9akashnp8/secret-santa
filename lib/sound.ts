/**
 * The globe's sounds, made in code with the Web Audio API, so there are no
 * audio files to load. Everything here is safe to call at any time: with sound
 * off, no audio support, or a browser still waiting for a first tap, it does
 * nothing.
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

/** One tine of a music box: a pure note with a quick, glassy strike on top. */
function tine(ctx: BaseAudioContext, out: AudioNode, t: number, pitch: number, peak: number) {
  tone(ctx, out, t, { from: pitch, peak, decay: 1.6 });
  tone(ctx, out, t, { from: pitch * 2, peak: peak * 0.25, decay: 0.7 });
  tone(ctx, out, t, { from: pitch * 5.4, peak: peak * 0.12, decay: 0.12 });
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
  /** The name is engraved: a few notes from the music box in the globe's base. */
  chime: (ctx, out, t) => {
    // G5, C6, E6, D6, G6, then a low C to land on.
    [783.99, 1046.5, 1318.51, 1174.66, 1567.98].forEach((pitch, i) => tine(ctx, out, t + i * 0.15, pitch, 0.24));
    tine(ctx, out, t + 0.95, 1046.5, 0.2);
    tine(ctx, out, t + 0.95, 523.25, 0.2);
  },
} satisfies Record<string, Voice>;

/** Snow swirling behind glass. `level` follows the hold, 0 to 1. */
export function swirl(ctx: BaseAudioContext, out: AudioNode, t: number) {
  const source = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(700, t);

  // Swishes in time with the globe's wobble: one per 0.14s swing.
  const sway = ctx.createGain();
  sway.gain.value = 0.65;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 1 / 0.14;
  const depth = ctx.createGain();
  depth.gain.value = 0.35;
  lfo.connect(depth).connect(sway.gain);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  source.connect(filter).connect(sway).connect(gain).connect(out);
  source.start(t);
  lfo.start(t);

  return {
    level(p: number, at: number) {
      gain.gain.setTargetAtTime(0.12 + 0.43 * p, at, 0.08);
      filter.frequency.setTargetAtTime(800 + 1900 * p, at, 0.08);
      // The glass rattles more as the shake builds.
      if (Math.random() < 0.1 + 0.25 * p) {
        tone(ctx, gain, at, { from: 2600 + Math.random() * 2200, peak: 0.16, decay: 0.07 });
      }
    },
    stop(at: number, fade: number) {
      gain.gain.cancelScheduledValues(at);
      gain.gain.setTargetAtTime(0, at, fade / 4);
      source.stop(at + fade * 2);
      lfo.stop(at + fade * 2);
    },
  };
}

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

/** Plays a sound, `delay` seconds from now. */
export function playSound(name: keyof typeof VOICES, delay = 0) {
  if (!audio || !isSoundOn()) return;
  const { ctx, master } = audio;
  const start = () => VOICES[name](ctx, master, ctx.currentTime + delay);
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

let shake: ReturnType<typeof swirl> | null = null;

/** Call as the hold builds, 0 to 1. Joins in late if audio wakes up mid-hold. */
export function shakeSound(progress: number) {
  if (!audio || !isSoundOn() || audio.ctx.state !== "running") return;
  const { ctx, master } = audio;
  shake ??= swirl(ctx, master, ctx.currentTime);
  shake.level(progress, ctx.currentTime);
}

/** Ends the shake, fading out over `fade` seconds. */
export function stopShakeSound(fade: number) {
  if (!audio || !shake) return;
  shake.stop(audio.ctx.currentTime, fade);
  shake = null;
}
