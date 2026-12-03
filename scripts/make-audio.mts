import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const RATE = 44_100;
const OUT = path.resolve("public/audio");

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

function writeWav(name: string, samples: Float32Array) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(path.join(OUT, `${name}.wav`), Buffer.concat([header, data]));
  console.log(`wrote ${name}.wav (${(samples.length / RATE).toFixed(2)}s)`);
}

function normalize(x: Float32Array, peak: number) {
  let max = 0;
  for (const v of x) max = Math.max(max, Math.abs(v));
  const g = max > 0 ? peak / max : 1;
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g * 1.1) / Math.tanh(1.1);
  return x;
}

function bandpass(input: Float32Array, cutoff: (t: number) => number, q: number) {
  const out = new Float32Array(input.length);
  let low = 0;
  let band = 0;
  for (let i = 0; i < input.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(cutoff(i / RATE), RATE / 6)) / RATE);
    low += f * band;
    const high = input[i] - low - q * band;
    band += f * high;
    out[i] = band;
  }
  return out;
}

function music(): Float32Array {
  const bpm = 96;
  const beat = 60 / bpm;
  const bar = beat * 4;
  const chords = [
    [57, 60, 64, 67, 71],
    [53, 57, 60, 64, 69],
    [48, 52, 55, 59, 64],
    [55, 59, 62, 64, 69],
  ];
  const roots = [45, 41, 36, 43];
  const loop = chords.length * 2 * bar;
  const tail = 3;
  const n = Math.ceil((loop + tail) * RATE);
  const buf = new Float32Array(n);
  const noise = rng(7);
  const add = (start: number, len: number, voice: (t: number) => number) => {
    const s = Math.round(start * RATE);
    const e = Math.min(n, s + Math.round(len * RATE));
    for (let i = s; i < e; i++) buf[i] += voice((i - s) / RATE);
  };

  chords.forEach((notes, c) => {
    const start = c * 2 * bar;
    const len = 2 * bar;
    for (const note of notes) {
      for (const detune of [-0.07, 0.07]) {
        const f = midi(note) * 2 ** (detune / 12);
        add(start, len + 1.6, (t) => {
          const attack = Math.min(1, t / 0.9);
          const release = t > len ? Math.max(0, 1 - (t - len) / 1.6) : 1;
          let v = 0;
          for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t) / h ** 1.8;
          return v * attack * release * 0.045 * (1 + 0.12 * Math.sin(2 * Math.PI * 0.21 * t));
        });
      }
    }
    for (let b = 0; b < 8; b += 2) {
      const f = midi(roots[c] - 12);
      add(start + b * beat, 1.4, (t) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.4) * Math.min(1, t / 0.01) * 0.32);
    }
    for (let b = 0; b < 8; b += 2) {
      add(start + b * beat, 0.4, (t) => {
        const f = 45 + 75 * Math.exp(-t * 28);
        return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9) * 0.38;
      });
    }
    for (let e = 0; e < 16; e++) {
      if (e % 2 === 0) continue;
      add(start + e * (beat / 2), 0.06, (t) => (noise() * 2 - 1) * Math.exp(-t * 90) * 0.05);
    }
    const arp = [...notes.slice(0, 4), notes[4], notes[2], notes[3], notes[1]].map((x) => x + 12);
    arp.forEach((note, k) => {
      const f = midi(note);
      add(start + bar + k * (beat / 2), 0.9, (t) => {
        let v = 0;
        for (let h = 1; h <= 7; h += 2) v += Math.sin(2 * Math.PI * f * h * t) / (h * h);
        return v * Math.exp(-t * 6) * Math.min(1, t / 0.004) * 0.07;
      });
    });
  });

  const L = Math.round(loop * RATE);
  const out = buf.slice(0, L);
  for (let i = L; i < n; i++) out[i - L] += buf[i];
  return normalize(out, 0.8);
}

function whoosh(): Float32Array {
  const len = 0.75;
  const noise = rng(11);
  const raw = Float32Array.from({ length: Math.round(len * RATE) }, () => noise() * 2 - 1);
  const swept = bandpass(raw, (t) => 350 + 2600 * Math.sin((Math.PI * t) / len) ** 2, 0.35);
  for (let i = 0; i < swept.length; i++) {
    const t = i / RATE;
    swept[i] *= Math.min(1, t / 0.28) * Math.max(0, 1 - Math.max(0, t - 0.28) / (len - 0.28)) ** 2;
  }
  return normalize(swept, 0.55);
}

function rise(): Float32Array {
  const len = 1.6;
  const noise = rng(23);
  const n = Math.round(len * RATE);
  const raw = Float32Array.from({ length: n }, () => noise() * 2 - 1);
  const air = bandpass(raw, (t) => 300 + 3200 * (t / len) ** 2, 0.5);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const p = t / len;
    phase += (2 * Math.PI * (196 + 392 * p * p)) / RATE;
    const env = p ** 1.6 * Math.max(0, 1 - Math.max(0, t - len + 0.12) / 0.12);
    out[i] = (air[i] * 0.6 + Math.sin(phase) * 0.35 + Math.sin(phase * 1.5) * 0.12) * env;
  }
  return normalize(out, 0.6);
}

function chime(): Float32Array {
  const len = 2.2;
  const n = Math.round(len * RATE);
  const out = new Float32Array(n);
  const partials: [number, number, number][] = [
    [1, 1, 2.2],
    [2.76, 0.42, 3.4],
    [5.4, 0.2, 5.2],
    [1.5, 0.35, 2.6],
  ];
  for (const base of [midi(76), midi(83)]) {
    for (const [ratio, amp, decay] of partials) {
      for (let i = 0; i < n; i++) {
        const t = i / RATE;
        out[i] += Math.sin(2 * Math.PI * base * ratio * t) * amp * Math.exp(-t * decay) * Math.min(1, t / 0.003);
      }
    }
  }
  return normalize(out, 0.5);
}

function pop(): Float32Array {
  const len = 0.12;
  const n = Math.round(len * RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * (520 + 640 * Math.exp(-t * 60))) / RATE;
    out[i] = Math.sin(phase) * Math.exp(-t * 38) * Math.min(1, t / 0.002);
  }
  return normalize(out, 0.45);
}

mkdirSync(OUT, { recursive: true });
writeWav("music", music());
writeWav("whoosh", whoosh());
writeWav("rise", rise());
writeWav("chime", chime());
writeWav("pop", pop());
