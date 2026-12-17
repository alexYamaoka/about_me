// Original ten-note phrase in D major, at a lively 142 BPM.
// An upbeat opening, a one-eighth breath, then a bright answer. Not a store melody.
const BPM = 142;
const EIGHTH = 60 / BPM / 2;
const SIXTEENTH = EIGHTH / 2;

const A5 = 880;
const B5 = 987.77;
const CS6 = 1108.73;
const D6 = 1174.66;

const PHRASE: readonly { hz: number; at: number; decay: number; level: number }[] = [
  { hz: A5, at: 0, decay: 0.42, level: 1 },
  { hz: B5, at: EIGHTH, decay: 0.42, level: 0.92 },
  { hz: A5, at: EIGHTH * 2, decay: 0.4, level: 0.78 },
  { hz: D6, at: EIGHTH * 2 + SIXTEENTH, decay: 0.44, level: 1 },
  { hz: B5, at: EIGHTH * 3, decay: 0.48, level: 0.96 },
  { hz: D6, at: EIGHTH * 5, decay: 0.42, level: 1 },
  { hz: CS6, at: EIGHTH * 6, decay: 0.4, level: 0.9 },
  { hz: A5, at: EIGHTH * 7, decay: 0.4, level: 0.86 },
  { hz: B5, at: EIGHTH * 8, decay: 0.4, level: 0.94 },
  { hz: D6, at: EIGHTH * 8 + SIXTEENTH, decay: 0.52, level: 1.08 },
];

const ATTACK = 0.004;

const PARTIALS: readonly { type: OscillatorType; ratio: number; mix: number; life: number; glide?: boolean }[] = [
  { type: 'sine', ratio: 1, mix: 0.5, life: 1, glide: true },
  { type: 'triangle', ratio: 1, mix: 0.16, life: 0.68 },
  { type: 'sine', ratio: 1.0028, mix: 0.09, life: 0.9 },
  { type: 'sine', ratio: 2.003, mix: 0.15, life: 0.4 },
  { type: 'sine', ratio: 3.007, mix: 0.07, life: 0.22 },
];

type Voice = {
  oscs: OscillatorNode[];
  gain: GainNode;
  start: number;
  timers: number[];
  halted: boolean;
};

type NotePlan = { hz: number; when: number; decay: number; level: number; armed: boolean };

type Phrase = {
  bus: GainNode;
  wet: GainNode;
  feedback: GainNode;
  nodes: AudioNode[];
  voices: Voice[];
  arm: number;
  cancelled: boolean;
  dead: boolean;
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let active: Phrase | null = null;

function context(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = window.AudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0.42;
  const air = ctx.createBiquadFilter();
  air.type = 'lowpass';
  air.frequency.value = 5400;
  air.Q.value = 0.4;
  master.connect(air);
  air.connect(ctx.destination);
  return ctx;
}

function fade(param: AudioParam, at: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(at);
  else param.cancelScheduledValues(at);
  const level = Math.max(0.0001, Math.min(1, param.value || 0.0001));
  param.setValueAtTime(level, at);
  param.exponentialRampToValueAtTime(0.0001, at + 0.05);
}

function halt(voice: Voice, at?: number) {
  if (voice.halted) return;
  voice.halted = true;
  for (const timer of voice.timers) window.clearTimeout(timer);
  voice.timers.length = 0;
  const when = at === undefined ? undefined : Math.max(at, voice.start);
  for (const osc of voice.oscs) {
    try {
      if (when === undefined) osc.stop();
      else osc.stop(when);
    } catch {
      /* already stopped */
    }
  }
}

function dispose(phrase: Phrase) {
  if (phrase.dead) return;
  phrase.dead = true;
  phrase.cancelled = true;
  window.clearTimeout(phrase.arm);
  for (const voice of phrase.voices) {
    if (!voice.halted) halt(voice);
    try {
      voice.gain.disconnect();
    } catch {
      /* already disconnected */
    }
    for (const osc of voice.oscs) {
      try {
        osc.disconnect();
      } catch {
        /* already disconnected */
      }
    }
  }
  for (const node of phrase.nodes) {
    try {
      node.disconnect();
    } catch {
      /* already disconnected */
    }
  }
}

function release(at: number) {
  const phrase = active;
  if (!phrase || phrase.cancelled) return;
  active = null;
  phrase.cancelled = true;
  window.clearTimeout(phrase.arm);
  fade(phrase.bus.gain, at);
  fade(phrase.wet.gain, at);
  fade(phrase.feedback.gain, at);
  const stopAt = at + 0.06;
  for (const voice of phrase.voices) {
    if (voice.start > at + 0.025) {
      try {
        voice.gain.disconnect();
      } catch {
        /* already disconnected */
      }
      halt(voice, voice.start);
    } else halt(voice, stopAt);
  }
  window.setTimeout(() => dispose(phrase), 200);
}

function strike(audio: AudioContext, dest: AudioNode, hz: number, when: number, decay: number, level: number, voices: Voice[]) {
  const gain = audio.createGain();
  const peak = 0.48 * level * Math.pow(880 / hz, 0.4);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + ATTACK);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + ATTACK + decay);
  gain.connect(dest);

  const oscs: OscillatorNode[] = [];
  const mixes: GainNode[] = [];
  for (const partial of PARTIALS) {
    const osc = audio.createOscillator();
    osc.type = partial.type;
    const freq = hz * partial.ratio;
    if (partial.glide) {
      osc.frequency.setValueAtTime(freq * 1.008, when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.018);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.996, when + ATTACK + decay);
    } else osc.frequency.setValueAtTime(freq, when);
    const mix = audio.createGain();
    const life = Math.max(0.05, decay * partial.life);
    mix.gain.setValueAtTime(partial.mix, when);
    mix.gain.exponentialRampToValueAtTime(0.0001, when + life);
    osc.connect(mix);
    mix.connect(gain);
    osc.start(when);
    oscs.push(osc);
    mixes.push(mix);
  }
  const voice: Voice = { oscs, gain, start: when, timers: [], halted: false };
  const endAt = when + ATTACK + decay + 0.03;
  voice.timers.push(window.setTimeout(() => halt(voice), Math.max(0, (endAt - audio.currentTime) * 1000)));
  oscs[0]!.onended = () => {
    for (const node of [gain, ...mixes, ...oscs]) {
      try {
        node.disconnect();
      } catch {
        /* already disconnected */
      }
    }
  };
  voices.push(voice);
}

function arm(audio: AudioContext, phrase: Phrase, notes: NotePlan[]) {
  if (phrase.cancelled || phrase.dead) return;
  const horizon = audio.currentTime + 0.16;
  for (const note of notes) {
    if (note.armed || note.when > horizon) continue;
    note.armed = true;
    strike(audio, phrase.bus, note.hz, note.when, note.decay, note.level, phrase.voices);
  }
  if (notes.some((note) => !note.armed)) phrase.arm = window.setTimeout(() => arm(audio, phrase, notes), 32);
}

function startPhrase(audio: AudioContext, when: number): Phrase {
  const bus = audio.createGain();
  bus.gain.value = 1;
  bus.gain.setValueAtTime(1, when);
  const dry = audio.createGain();
  dry.gain.value = 0.84;
  bus.connect(dry);
  dry.connect(master!);

  const delay = audio.createDelay(0.25);
  delay.delayTime.setValueAtTime(0.086, when);
  const damp = audio.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 1750;
  damp.Q.value = 0.5;
  const feedback = audio.createGain();
  feedback.gain.value = 0.2;
  feedback.gain.setValueAtTime(0.2, when);
  const wet = audio.createGain();
  wet.gain.value = 0.24;
  wet.gain.setValueAtTime(0.24, when);
  bus.connect(delay);
  delay.connect(damp);
  damp.connect(feedback);
  feedback.connect(delay);
  damp.connect(wet);
  wet.connect(master!);

  return {
    bus,
    wet,
    feedback,
    nodes: [bus, dry, delay, damp, feedback, wet],
    voices: [],
    arm: 0,
    cancelled: false,
    dead: false,
  };
}

export function primeChime() {
  const audio = context();
  if (audio && audio.state === 'suspended') void audio.resume();
}

export function playKonbiniChime() {
  const audio = context();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume();
  const now = audio.currentTime;
  release(now);
  const phrase = startPhrase(audio, now);
  active = phrase;
  const notes: NotePlan[] = PHRASE.map((note) => ({
    hz: note.hz,
    when: now + note.at,
    decay: note.decay,
    level: note.level,
    armed: false,
  }));
  arm(audio, phrase, notes);
  const tail = PHRASE[PHRASE.length - 1]!;
  window.setTimeout(() => {
    if (phrase.cancelled) return;
    if (active === phrase) active = null;
    dispose(phrase);
  }, (tail.at + ATTACK + tail.decay + 0.7) * 1000);
}
