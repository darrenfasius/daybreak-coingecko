import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const RATE = 44_100;
const OUT = path.resolve("public/audio");

type Stereo = [Float32Array, Float32Array];

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const seconds = (s: number) => Math.round(s * RATE);
const stereo = (n: number): Stereo => [new Float32Array(n), new Float32Array(n)];

function writeWav(name: string, [left, right]: Stereo) {
  const frames = left.length;
  const data = Buffer.alloc(frames * 4);
  for (let i = 0; i < frames; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(path.join(OUT, `${name}.wav`), Buffer.concat([header, data]));
  console.log(`wrote ${name}.wav (${(frames / RATE).toFixed(2)}s, stereo)`);
}

function biquad(x: Float32Array, type: "lowpass" | "highpass", freq: number, q = Math.SQRT1_2): Float32Array {
  const w = (2 * Math.PI * freq) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const b1 = type === "lowpass" ? 1 - cos : -(1 + cos);
  const b0 = type === "lowpass" ? b1 / 2 : (1 + cos) / 2;
  const b2 = b0;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const out = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
const SPREAD = 23;

function reverbChannel(input: Float32Array, offset: number, room: number, damp: number): Float32Array {
  const out = new Float32Array(input.length);
  const combs = COMBS.map((len) => ({ buf: new Float32Array(len + offset), i: 0, store: 0 }));
  const passes = ALLPASSES.map((len) => ({ buf: new Float32Array(len + offset), i: 0 }));
  for (let n = 0; n < input.length; n++) {
    const x = input[n] * 0.015;
    let sum = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.store = y * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * room;
      c.i = (c.i + 1) % c.buf.length;
      sum += y;
    }
    for (const p of passes) {
      const b = p.buf[p.i];
      p.buf[p.i] = sum + b * 0.5;
      p.i = (p.i + 1) % p.buf.length;
      sum = b - sum;
    }
    out[n] = sum;
  }
  return out;
}

function reverb(input: Float32Array, room = 0.86, damp = 0.35): Stereo {
  return [reverbChannel(input, 0, room, damp), reverbChannel(input, SPREAD, room, damp)];
}

function smoothStep(t: number, len: number): number {
  if (t >= len) return 1;
  return 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, t)) / len);
}

interface Note {
  at: number;
  note: number;
  vel: number;
  len: number;
  gain: number;
}

function keys(dest: Float32Array, { at, note, vel, len, gain }: Note) {
  const f = midi(note);
  const decay = 1.9 * (261.6 / f) ** 0.35;
  const release = 0.35;
  const start = seconds(at);
  const end = Math.min(dest.length, start + seconds(len + release * 6));
  for (let i = start; i < end; i++) {
    const t = (i - start) / RATE;
    const index = 0.3 + 1.5 * vel * Math.exp(-t / 0.4);
    const body = Math.sin(2 * Math.PI * f * t + index * Math.sin(2 * Math.PI * f * t));
    const tine = 0.1 * vel * Math.exp(-t / 0.08) * Math.sin(2 * Math.PI * 5 * f * t);
    const amp = smoothStep(t, 0.006) * (0.75 * Math.exp(-t / decay) + 0.25 * Math.exp(-t / (decay * 3)));
    const off = t > len ? Math.exp(-(t - len) / release) : 1;
    dest[i] += (body + tine) * amp * off * vel * gain;
  }
}

function pad(dest: Stereo, at: number, notes: number[], len: number, gain: number) {
  const attack = 2.2;
  const release = 2.4;
  const start = seconds(at);
  const detune = [-0.07, 0, 0.07];
  for (const note of notes) {
    const f = midi(note);
    detune.forEach((cents, v) => {
      const fv = f * 2 ** (cents / 12);
      const pan = v / (detune.length - 1);
      const gl = Math.cos((pan * Math.PI) / 2);
      const gr = Math.sin((pan * Math.PI) / 2);
      const end = Math.min(dest[0].length, start + seconds(len + release));
      for (let i = start; i < end; i++) {
        const t = (i - start) / RATE;
        let wave = 0;
        for (let k = 1; k <= 5; k++) wave += (Math.sin(2 * Math.PI * k * fv * t + v) * 0.7 ** k) / k;
        const env = smoothStep(t, attack) * (t > len ? 1 - smoothStep(t - len, release) : 1);
        const s = wave * env * gain;
        dest[0][i] += s * gl;
        dest[1][i] += s * gr;
      }
    });
  }
}

function bass(dest: Float32Array, at: number, note: number, len: number, gain: number) {
  const f = midi(note);
  const start = seconds(at);
  const end = Math.min(dest.length, start + seconds(len + 0.6));
  for (let i = start; i < end; i++) {
    const t = (i - start) / RATE;
    const tone = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t / 0.4);
    const env = smoothStep(t, 0.03) * (0.55 + 0.45 * Math.exp(-t / 1.2)) * (t > len ? 1 - smoothStep(t - len, 0.6) : 1);
    dest[i] += tone * env * gain;
  }
}

function mix(dry: Stereo, keysBus: Float32Array, wet: Stereo, wetGain: number) {
  const n = dry[0].length;
  const out = stereo(n);
  for (let i = 0; i < n; i++) {
    out[0][i] = dry[0][i] + keysBus[i] + wet[0][i] * wetGain;
    out[1][i] = dry[1][i] + keysBus[i] + wet[1][i] * wetGain;
  }
  return out;
}

function peakNormalize(x: Stereo, peak: number): Stereo {
  let max = 0;
  for (const ch of x) for (const v of ch) max = Math.max(max, Math.abs(v));
  const g = max > 0 ? peak / max : 1;
  for (const ch of x) for (let i = 0; i < ch.length; i++) ch[i] *= g;
  return x;
}

function fadeEdges(x: Stereo, fadeIn: number, fadeOut: number): Stereo {
  const n = x[0].length;
  const fi = seconds(fadeIn);
  const fo = seconds(fadeOut);
  for (const ch of x) {
    for (let i = 0; i < fi; i++) ch[i] *= smoothStep(i, fi);
    for (let i = 0; i < fo; i++) ch[n - 1 - i] *= smoothStep(i, fo);
  }
  return x;
}

const BPM = 70;
const BEAT = 60 / BPM;
const CHORD = 8 * BEAT;

const CHORDS = [
  { voicing: [57, 60, 64, 67], root: 41, melody: [[0.5, 76], [3, 72], [5.5, 74]] },
  { voicing: [55, 59, 62, 64], root: 40, melody: [[0.5, 74], [3, 71], [5, 67]] },
  { voicing: [53, 57, 60, 64], root: 38, melody: [[0.5, 72], [3, 69], [5.5, 76]] },
  { voicing: [52, 55, 59, 62], root: 36, melody: [[0.5, 74], [3, 71], [6, 79]] },
] as const;

const COMP: [beat: number, vel: number, top: number][] = [
  [0, 0.75, 4],
  [2.5, 0.38, 2],
  [4, 0.55, 4],
  [6.5, 0.32, 2],
];

function music(): Stereo {
  const loop = CHORDS.length * CHORD;
  const tail = 6;
  const n = seconds(loop + tail);
  const keysBus = new Float32Array(n);
  const padBus = stereo(n);
  const bassBus = new Float32Array(n);

  CHORDS.forEach((chord, c) => {
    const at = c * CHORD;
    for (const [beat, vel, top] of COMP) {
      const notes = chord.voicing.slice(chord.voicing.length - top);
      notes.forEach((note, k) => keys(keysBus, { at: at + beat * BEAT + k * 0.028, note, vel, len: BEAT * 1.6, gain: 0.16 }));
    }
    for (const [beat, note] of chord.melody) keys(keysBus, { at: at + beat * BEAT, note, vel: 0.6, len: BEAT * 1.8, gain: 0.2 });
    pad(padBus, at, chord.voicing.map((v) => v + 12), CHORD, 0.0055);
    bass(bassBus, at, chord.root, CHORD - 0.1, 0.075);
  });

  const L = seconds(loop);
  const fold = (x: Float32Array) => {
    const out = x.slice(0, L);
    for (let i = L; i < n; i++) out[i - L] += x[i];
    return out;
  };
  const twice = (x: Float32Array) => {
    const out = new Float32Array(L * 2);
    out.set(x, 0);
    out.set(x, L);
    return out;
  };
  const second = (x: Float32Array) => x.slice(L);

  const keysLoop = twice(fold(keysBus));
  const padLoop: Stereo = [biquad(twice(fold(padBus[0])), "lowpass", 1400), biquad(twice(fold(padBus[1])), "lowpass", 1400)];
  const bassLoop = biquad(twice(fold(bassBus)), "highpass", 45);
  const send = new Float32Array(L * 2);
  for (let i = 0; i < send.length; i++) send[i] = keysLoop[i] + 0.5 * (padLoop[0][i] + padLoop[1][i]);
  const wet = reverb(send);
  const dry: Stereo = [new Float32Array(L * 2), new Float32Array(L * 2)];
  for (let i = 0; i < L * 2; i++) {
    dry[0][i] = padLoop[0][i] + bassLoop[i];
    dry[1][i] = padLoop[1][i] + bassLoop[i];
  }
  const full = mix(dry, keysLoop, wet, 0.32);
  const master: Stereo = [second(biquad(full[0], "highpass", 40)), second(biquad(full[1], "highpass", 40))];
  return peakNormalize(master, 0.85);
}

function intro(): Stereo {
  const len = 3.4;
  const n = seconds(len + 1);
  const keysBus = new Float32Array(n);
  const padBus = stereo(n);
  [57, 60, 64, 67, 72].forEach((note, k) => keys(keysBus, { at: 0.05 + k * 0.16, note, vel: 0.5 + k * 0.06, len: 1.6, gain: 0.2 }));
  pad(padBus, 0, [69, 72, 76], 1.2, 0.006);
  const padF: Stereo = [biquad(padBus[0], "lowpass", 1600), biquad(padBus[1], "lowpass", 1600)];
  const send = new Float32Array(n);
  for (let i = 0; i < n; i++) send[i] = keysBus[i] + 0.5 * (padF[0][i] + padF[1][i]);
  const out = mix(padF, keysBus, reverb(send, 0.88), 0.45);
  const trimmed: Stereo = [out[0].slice(0, seconds(len)), out[1].slice(0, seconds(len))];
  return peakNormalize(fadeEdges(trimmed, 0.01, 1.2), 0.6);
}

function chime(): Stereo {
  const len = 4;
  const n = seconds(len + 1);
  const keysBus = new Float32Array(n);
  keys(keysBus, { at: 0.02, note: 72, vel: 0.5, len: 2.4, gain: 0.18 });
  keys(keysBus, { at: 0.02, note: 77, vel: 0.7, len: 2.4, gain: 0.18 });
  keys(keysBus, { at: 0.34, note: 84, vel: 0.45, len: 2.4, gain: 0.22 });
  const out = mix(stereo(n), keysBus, reverb(keysBus, 0.88), 0.5);
  const trimmed: Stereo = [out[0].slice(0, seconds(len)), out[1].slice(0, seconds(len))];
  return peakNormalize(fadeEdges(trimmed, 0.01, 1.5), 0.6);
}

mkdirSync(OUT, { recursive: true });
writeWav("music", music());
writeWav("swell", intro());
writeWav("chime", chime());
