// Original six-note bell phrase. A warm major arpeggio, not a store's melody.
const PHRASE: readonly { hz: number; at: number; hold: number }[] = [
  { hz: 392.0, at: 0, hold: 0.78 },
  { hz: 493.88, at: 0.15, hold: 0.74 },
  { hz: 587.33, at: 0.3, hold: 0.72 },
  { hz: 739.99, at: 0.46, hold: 0.7 },
  { hz: 880.0, at: 0.64, hold: 0.78 },
  { hz: 659.25, at: 0.86, hold: 1.12 },
];

const PARTIALS: readonly { ratio: number; mix: number; life: number }[] = [
  { ratio: 1, mix: 0.74, life: 1 },
  { ratio: 2.01, mix: 0.16, life: 0.48 },
  { ratio: 3.97, mix: 0.06, life: 0.18 },
];

type Ring = { oscs: OscillatorNode[]; gain: GainNode };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let warm: BiquadFilterNode | null = null;
const rings: Ring[] = [];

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
  master.gain.value = 0.16;
  warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 2600;
  warm.Q.value = 0.35;
  master.connect(warm);
  warm.connect(ctx.destination);
  return ctx;
}

function fade(param: AudioParam, at: number) {
  param.cancelScheduledValues(at);
  const level = Math.min(0.5, Math.max(0.0001, param.value || 0.0001));
  param.setValueAtTime(level, at);
  param.exponentialRampToValueAtTime(0.0001, at + 0.04);
}

function release(at: number) {
  const fading = rings.splice(0);
  for (const ring of fading) fade(ring.gain.gain, at);
}

function strike(audio: AudioContext, dest: AudioNode, hz: number, when: number, hold: number) {
  const gain = audio.createGain();
  gain.gain.value = 0.0001;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.32, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + hold);
  gain.connect(dest);

  const oscs: OscillatorNode[] = [];
  const mixes: GainNode[] = [];
  for (const partial of PARTIALS) {
    const osc = audio.createOscillator();
    osc.type = 'sine';
    const freq = hz * partial.ratio;
    osc.frequency.value = freq;
    osc.frequency.setValueAtTime(freq, when);
    if (partial.ratio === 1) osc.frequency.exponentialRampToValueAtTime(freq * 0.988, when + hold);
    const mix = audio.createGain();
    const life = Math.max(0.05, hold * partial.life);
    mix.gain.setValueAtTime(partial.mix, when);
    mix.gain.exponentialRampToValueAtTime(0.0001, when + life);
    osc.connect(mix);
    mix.connect(gain);
    const stopAt = when + hold + 0.03;
    osc.start(when);
    osc.stop(stopAt);
    oscs.push(osc);
    mixes.push(mix);
  }
  const ring: Ring = { oscs, gain };
  oscs[0]!.onended = () => {
    const at = rings.indexOf(ring);
    if (at >= 0) rings.splice(at, 1);
    for (const node of [gain, ...mixes, ...oscs]) {
      try {
        node.disconnect();
      } catch {
        /* already disconnected */
      }
    }
  };
  rings.push(ring);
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
  for (const note of PHRASE) strike(audio, master, note.hz, now + note.at, note.hold);
}
