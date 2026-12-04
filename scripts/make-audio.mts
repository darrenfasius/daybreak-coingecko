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

function lowpass(x: Float32Array, cutoffHz: number): Float32Array {
  const a = 1 - Math.exp((-2 * Math.PI * cutoffHz) / RATE);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y += a * (x[i] - y);
    x[i] = y;
  }
  return x;
}

function music(): Float32Array {
  const bpm = 66;
  const bar = (60 / bpm) * 4;
  const chords = [
    [53, 57, 60, 64, 67],
    [52, 55, 59, 62],
    [50, 53, 57, 60, 64],
    [48, 52, 55, 59, 62],
  ];
  const roots = [41, 40, 38, 36];
  const chordLen = 2 * bar;
  const loop = chords.length * chordLen;
  const tail = 4;
  const n = Math.ceil((loop + tail) * RATE);
  const buf = new Float32Array(n);
  const add = (start: number, len: number, voice: (t: number) => number) => {
    const s0 = Math.round(start * RATE);
    const e = Math.min(n, s0 + Math.round(len * RATE));
    for (let i = s0; i < e; i++) buf[i] += voice((i - s0) / RATE);
  };
  const release = 2.8;

  chords.forEach((notes, c) => {
    const start = c * chordLen;
    notes.forEach((note, k) => {
      const f = midi(note);
      const offset = k * 0.06;
      add(start + offset, chordLen + release, (t) => {
        const attack = Math.min(1, t / 1.4);
        const body = 0.65 + 0.35 * Math.exp(-t / 3);
        const fade = t > chordLen ? Math.max(0, 1 - (t - chordLen) / release) : 1;
        const tremolo = 1 + 0.06 * Math.sin(2 * Math.PI * 4.2 * t);
        const tone = Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(2 * Math.PI * 2 * f * t) + 0.06 * Math.sin(2 * Math.PI * 3 * f * t);
        return tone * attack * body * fade * tremolo * 0.05;
      });
    });
    const rf = midi(roots[c] - 12);
    add(start, chordLen + release, (t) => {
      const attack = Math.min(1, t / 0.9);
      const fade = t > chordLen ? Math.max(0, 1 - (t - chordLen) / release) : 1;
      return Math.sin(2 * Math.PI * rf * t) * attack * fade * 0.11;
    });
    const bellNote = notes[(c * 2 + 1) % notes.length] + 24;
    const bf = midi(bellNote);
    add(start + bar * 1.5, 3.5, (t) => {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 1.3);
      return (Math.sin(2 * Math.PI * bf * t) + 0.3 * Math.sin(2 * Math.PI * bf * 2.76 * t) * Math.exp(-t * 2)) * env * 0.022;
    });
  });

  lowpass(buf, 2600);
  const L = Math.round(loop * RATE);
  const out = buf.slice(0, L);
  for (let i = L; i < n; i++) out[i - L] += buf[i];
  return normalize(out, 0.7);
}

function swell(): Float32Array {
  const len = 2.6;
  const n = Math.round(len * RATE);
  const noise = rng(5);
  const air = lowpass(Float32Array.from({ length: n }, () => noise() * 2 - 1), 900);
  const out = new Float32Array(n);
  const notes = [72, 76, 79].map(midi);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = Math.sin((Math.PI * Math.min(t, len)) / len) ** 2;
    let v = air[i] * 0.25;
    for (const f of notes) v += Math.sin(2 * Math.PI * f * t) * 0.12;
    out[i] = v * env;
  }
  return normalize(lowpass(out, 3000), 0.32);
}

function chime(): Float32Array {
  const len = 3.2;
  const n = Math.round(len * RATE);
  const out = new Float32Array(n);
  const strike = (at: number, note: number, gain: number) => {
    const f = midi(note);
    for (let i = Math.round(at * RATE); i < n; i++) {
      const t = i / RATE - at;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 1.6);
      out[i] += (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 3)) * env * gain;
    }
  };
  strike(0, 76, 1);
  strike(0.32, 83, 0.8);
  return normalize(lowpass(out, 4500), 0.34);
}

mkdirSync(OUT, { recursive: true });
writeWav("music", music());
writeWav("swell", swell());
writeWav("chime", chime());
