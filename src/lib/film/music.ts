// A short original score made on the fly. Chords, plucks and the soft pulse follow the same beat grid as the cuts,
// so every transition lands on the music.

import type { Film } from "./render";
import type { FilmMood } from "./types";
import { rng } from "./draw";

type Chord = { root: number; tones: number[] };
const MIN = [0, 3, 7];
const MAJ = [0, 4, 7];
const MIN7 = [0, 3, 7, 10];
const MAJ7 = [0, 4, 7, 11];

const PROG: Record<FilmMood, Chord[]> = {
  calm: [{ root: 57, tones: MIN7 }, { root: 53, tones: MAJ7 }, { root: 48, tones: MAJ7 }, { root: 55, tones: MAJ }],
  sad: [{ root: 57, tones: MIN7 }, { root: 50, tones: MIN7 }, { root: 53, tones: MAJ7 }, { root: 52, tones: MIN7 }],
  joy: [{ root: 48, tones: MAJ }, { root: 55, tones: MAJ }, { root: 57, tones: MIN }, { root: 53, tones: MAJ }],
  love: [{ root: 53, tones: MAJ7 }, { root: 52, tones: MIN7 }, { root: 50, tones: MIN7 }, { root: 48, tones: MAJ7 }],
  hope: [{ root: 50, tones: MAJ }, { root: 57, tones: MAJ }, { root: 59, tones: MIN }, { root: 55, tones: MAJ }],
  storm: [{ root: 50, tones: MIN }, { root: 58, tones: MAJ }, { root: 48, tones: MAJ }, { root: 57, tones: MIN }],
};
const MINOR_MOODS: FilmMood[] = ["calm", "sad", "storm"];
const PENTA_MAJ = [0, 2, 4, 7, 9];
const PENTA_MIN = [0, 3, 5, 7, 10];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function impulse(ac: AudioContext, secs: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * secs);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

function noise(ac: AudioContext, secs: number): AudioBufferSourceNode {
  const len = Math.floor(ac.sampleRate * secs);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource();
  s.buffer = buf;
  return s;
}

/**
 * Schedules the whole score starting at `startAt` (AudioContext time). Returns a function that silences it.
 * `out` is where the sound goes (the recorder's destination, and the speakers if you also connect them).
 */
export function scheduleScore(ac: AudioContext, out: AudioNode, film: Film, startAt: number): () => void {
  const nodes: AudioScheduledSourceNode[] = [];
  const r = rng(film.seed + 77);
  const mood = film.board.mood;
  const beat = film.beat;
  const bar = beat * 4;
  const total = film.total;

  const master = ac.createGain();
  master.gain.setValueAtTime(0, startAt);
  master.gain.linearRampToValueAtTime(0.9, startAt + 0.5);
  master.gain.setValueAtTime(0.9, startAt + total - 1.8);
  master.gain.linearRampToValueAtTime(0, startAt + total);
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  master.connect(comp).connect(out);

  const dry = ac.createGain();
  dry.gain.value = 0.85;
  dry.connect(master);
  const verb = ac.createConvolver();
  verb.buffer = impulse(ac, 2.6);
  const wet = ac.createGain();
  wet.gain.value = 0.55;
  verb.connect(wet).connect(master);
  const echo = ac.createDelay(1);
  echo.delayTime.value = beat * 0.75;
  const fb = ac.createGain();
  fb.gain.value = 0.32;
  const echoLp = ac.createBiquadFilter();
  echoLp.type = "lowpass";
  echoLp.frequency.value = 2600;
  echo.connect(echoLp).connect(fb).connect(echo);
  echoLp.connect(verb);
  echoLp.connect(dry);

  const tone = (type: OscillatorType, f: number, at: number, len: number, gain: number, dest: AudioNode, opts: { attack?: number; detune?: number; decay?: boolean } = {}) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    if (opts.detune) o.detune.value = opts.detune;
    const g = ac.createGain();
    const a = opts.attack ?? 0.01;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + a);
    if (opts.decay) g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    else {
      g.gain.setValueAtTime(gain, Math.max(at + a, at + len - 0.5));
      g.gain.linearRampToValueAtTime(0.0001, at + len);
    }
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + len + 0.05);
    nodes.push(o);
  };

  const padBus = ac.createBiquadFilter();
  padBus.type = "lowpass";
  padBus.frequency.value = 1100;
  padBus.connect(dry);
  padBus.connect(verb);
  const pluckBus = ac.createGain();
  pluckBus.connect(dry);
  pluckBus.connect(echo);
  pluckBus.connect(verb);

  const prog = PROG[mood];
  const penta = MINOR_MOODS.includes(mood) ? PENTA_MIN : PENTA_MAJ;
  const bars = Math.ceil(total / bar);
  const strong = mood === "storm" ? 1 : 0.55;
  const lively = mood === "joy" || mood === "hope" || mood === "storm";

  for (let b = 0; b < bars; b++) {
    const ch = prog[b % prog.length];
    const t0 = startAt + b * bar;
    const left = total - b * bar;
    if (left <= 0) break;
    // pad: a warm chord that swells through the bar
    for (const iv of ch.tones) {
      const f = mtof(ch.root + 12 + iv);
      tone("triangle", f, t0, bar + 0.6, 0.045, padBus, { attack: 0.7, detune: -5 });
      tone("sine", f * 2, t0, bar + 0.6, 0.018, padBus, { attack: 0.9, detune: 6 });
    }
    // bass on beats 1 and 3
    tone("sine", mtof(ch.root - 12), t0, beat * 1.7, 0.2, dry, { attack: 0.02 });
    tone("sine", mtof(ch.root - 12 + (ch.tones[2] ?? 7)), t0 + beat * 2, beat * 1.2, 0.14, dry, { attack: 0.02 });
    // a soft heartbeat
    for (let i = 0; i < 4; i++) {
      if (strong < 1 && i % 2 === 1) continue;
      const at = t0 + i * beat;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.setValueAtTime(130, at);
      o.frequency.exponentialRampToValueAtTime(42, at + 0.2);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.22 * strong, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      o.connect(g).connect(dry);
      o.start(at);
      o.stop(at + 0.35);
      nodes.push(o);
    }
    // arpeggio plucks on the eighths
    const pool = [...ch.tones.map((iv) => ch.root + 12 + iv), ...ch.tones.map((iv) => ch.root + 24 + iv)];
    const pattern = [0, 2, 4, 2, 1, 3, 5, 3];
    for (let i = 0; i < 8; i++) {
      if (r() > 0.88) continue;
      const m = pool[pattern[i] % pool.length];
      tone("triangle", mtof(m), t0 + i * beat * 0.5, 0.7, 0.07, pluckBus, { decay: true });
    }
    // a little melody on the offbeats
    for (const i of [1, 3]) {
      if (r() < (lively ? 0.5 : 0.65)) continue;
      const m = ch.root + 24 + penta[Math.floor(r() * penta.length)];
      tone("sine", mtof(m), t0 + i * beat + beat * 0.5, beat * 1.6, 0.075, pluckBus, { attack: 0.04, decay: true });
    }
    // bright shaker for the lively moods
    if (lively) {
      for (let i = 0; i < 8; i++) {
        if (i % 2 === 0) continue;
        const at = t0 + i * beat * 0.5;
        const n = noise(ac, 0.12);
        const hp = ac.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 6500;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.03, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
        n.connect(hp).connect(g).connect(dry);
        n.start(at);
        nodes.push(n);
      }
    }
  }

  // each cut gets a swell into it and a soft landing on the beat
  for (let i = 0; i < film.shots.length; i++) {
    const at = startAt + film.shots[i].start;
    const sw = noise(ac, 1.2);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(300, at - 0.9);
    bp.frequency.exponentialRampToValueAtTime(3200, at);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at - 0.9);
    g.gain.linearRampToValueAtTime(i === 0 ? 0.04 : 0.09, at - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    sw.connect(bp).connect(g).connect(verb);
    sw.start(Math.max(startAt, at - 0.9));
    nodes.push(sw);
    if (i > 0) {
      tone("sine", 74, at, 0.7, 0.3, dry, { attack: 0.005, decay: true });
      tone("sine", 1760, at, 1.4, 0.03, pluckBus, { attack: 0.005, decay: true });
    }
  }

  return () => {
    for (const n of nodes) {
      try { n.stop(); } catch { /* already stopped */ }
    }
    try { master.disconnect(); } catch { /* gone */ }
  };
}
