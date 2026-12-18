// Synthesized on click. No audio file, so nothing is fetched on first load.

const COOLDOWN_S = 0.16;
const PITCH = [1, 1.055, 0.95, 1.03, 0.97];

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let bus: GainNode | null = null;
let nextAt = 0;
let lastWall = 0;
let barkN = 0;

function audioContext(): AudioContext | null {
  const legacy = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? legacy.webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx || ctx.state === 'closed') {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    bus = null;
    noiseBuffer = null;
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

/** Call from the pointer gesture so mobile browsers will start the context. */
export function armAudio(): void {
  audioContext();
}

function output(audio: AudioContext): GainNode {
  if (bus) return bus;
  const trim = audio.createGain();
  trim.gain.value = 0.85;
  const comp = audio.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 8;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.08;
  trim.connect(comp);
  comp.connect(audio.destination);
  bus = trim;
  return trim;
}

function noise(audio: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === audio.sampleRate) return noiseBuffer;
  const n = Math.floor(audio.sampleRate * 0.04);
  const buffer = audio.createBuffer(1, n, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const env = 1 - i / n;
    data[i] = (Math.random() * 2 - 1) * env * env;
  }
  noiseBuffer = buffer;
  return buffer;
}

function formant(audio: AudioContext, master: GainNode, freq: number, q: number, amount: number): BiquadFilterNode {
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = audio.createGain();
  gain.gain.value = amount;
  filter.connect(gain);
  gain.connect(master);
  return filter;
}

export function playSheltieBark(): void {
  const wall = performance.now();
  if (wall - lastWall < COOLDOWN_S * 1000) return;
  const audio = audioContext();
  if (!audio) return;
  const t = audio.currentTime;
  if (t < nextAt) return;
  lastWall = wall;
  nextAt = t + COOLDOWN_S;

  const drift = PITCH[barkN % PITCH.length] ?? 1;
  barkN += 1;
  const f0 = 760 * drift;

  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.exponentialRampToValueAtTime(0.1, t + 0.012);
  master.gain.exponentialRampToValueAtTime(0.0001, t + 0.145);
  master.connect(output(audio));

  const tone = audio.createOscillator();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(f0 * 0.86, t);
  tone.frequency.exponentialRampToValueAtTime(f0 * 1.16, t + 0.026);
  tone.frequency.exponentialRampToValueAtTime(f0 * 0.64, t + 0.13);
  tone.connect(formant(audio, master, 1050, 6.5, 0.82));
  tone.connect(formant(audio, master, 2750, 7.2, 0.38));

  const air = audio.createOscillator();
  air.type = 'sine';
  air.frequency.setValueAtTime(f0 * 2.02, t);
  air.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.11);
  air.connect(formant(audio, master, 3200, 5, 0.16));

  const puff = audio.createBufferSource();
  puff.buffer = noise(audio);
  const high = audio.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 1700;
  const puffGain = audio.createGain();
  puffGain.gain.setValueAtTime(0.14, t);
  puffGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
  puff.connect(high);
  high.connect(puffGain);
  puffGain.connect(master);

  const stop = t + 0.16;
  tone.start(t);
  air.start(t);
  puff.start(t);
  tone.stop(stop);
  air.stop(stop);
  puff.stop(t + 0.045);
  tone.onended = () => {
    tone.disconnect();
    air.disconnect();
    puff.disconnect();
    master.disconnect();
  };
}
