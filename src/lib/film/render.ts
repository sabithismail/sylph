// Puts the places and the cast together into frames: shots with camera moves, transitions that land on the beat,
// weather, a film grade, and lyrics that arrive word by word.

import { PLACES, PLACE_META, drawClouds, drawSky, palette, type Env, type Pal } from "./art";
import { drawAnimal, drawPerson, drawThing, type Actor, type Look3 } from "./actors";
import { VH, VW, clamp, easeOut, ease, glow, mix, rgba, rng, type Ctx } from "./draw";
import { isAnimal, isPerson, type Camera, type FilmMood, type Kind, type Look, type Shot, type Storyboard, type Subject } from "./types";

/* --------------------------------- camera and layers -------------------------------- */

type Cam = { x: number; y: number; zoom: number };

export function camAt(kind: Camera, u: number, focusX: number): Cam {
  const e = ease(clamp(u));
  const fx = (focusX - 0.5) * 60;
  switch (kind) {
    case "push_in": return { x: fx * e, y: -10 * e, zoom: 1.02 + 0.13 * e };
    case "pull_out": return { x: fx * (1 - e), y: -10 * (1 - e), zoom: 1.15 - 0.12 * e };
    case "pan_left": return { x: 36 - 72 * e, y: 0, zoom: 1.08 };
    case "pan_right": return { x: -36 + 72 * e, y: 0, zoom: 1.08 };
    case "rise": return { x: 0, y: 46 - 92 * e, zoom: 1.08 };
    default: return { x: Math.sin(u * 3) * 14, y: Math.cos(u * 2.4) * 8, zoom: 1.05 + Math.sin(u * 2) * 0.01 };
  }
}

function layer(c: Ctx, cam: Cam, f: number, fn: () => void) {
  c.save();
  const z = 1 + (cam.zoom - 1) * (0.35 + f * 0.65);
  c.translate(VW / 2, VH * 0.62);
  c.scale(z, z);
  c.translate(-VW / 2 - cam.x * f, -VH * 0.62 - cam.y * f);
  fn();
  c.restore();
}

/* ------------------------------------- subjects ------------------------------------- */

const DEPTH = { near: { s: 1.06, f: 1.2 }, mid: { s: 0.84, f: 1.0 }, far: { s: 0.58, f: 0.88 } } as const;
const KIND_SCALE: Partial<Record<Kind, number>> = {
  tree: 1.25, cherry_tree: 1.25, house: 1.45, lantern: 1.3, candle: 1.4, boat: 1.25, lamppost: 1.15,
  bench: 1.05, deer: 1.35, fox: 1.5, rabbit: 1.6, cat: 1.5, dog: 1.35, owl: 1.6, bird: 1.35, fish: 1.5,
  butterfly: 1.7, heart: 1.2, book: 1.2, letter: 1.2, flowers: 1.3, umbrella: 1.1, bicycle: 1.3, swing: 1.1,
};

function lookFor(pal: Pal, time: string, idx: number, mood: FilmMood): Look3 {
  return { ink: pal.ink, rim: pal.light, light: pal.light, tint: pal.tints[idx % pal.tints.length], haze: pal.haze };
  void mood; void time;
}

function drawSubject(e: Env, s: Subject, idx: number, place: Look["place"], shot: Look, others: Subject[], cam: Cam) {
  const { c, pal, t } = e;
  const meta = PLACE_META[place];
  const d = DEPTH[s.depth];
  const night = e.time === "night";
  let baseY = meta.base[s.depth];
  const onWater = !!meta.water && (s.kind === "boat" || s.kind === "fish");
  if (onWater) baseY = meta.water! + (s.depth === "far" ? -6 : s.depth === "mid" ? 26 : 60);
  let x = s.x * VW;
  const sc = d.s * (KIND_SCALE[s.kind] ?? 1);
  let y = baseY;

  // things that move through the frame
  if (s.action === "walk" && (isPerson(s.kind) || isAnimal(s.kind))) x += s.facing * ((t * 16) % 120) - s.facing * 40;
  if (s.action === "run") x += s.facing * ((t * 40) % 220) - s.facing * 80;
  if (s.kind === "bird" && s.action === "fly") {
    x = ((x + t * 46 * s.facing) % (VW + 200) + VW + 200) % (VW + 200) - 100;
    y = baseY - 460 - idx * 30 + Math.sin(t * 1.4 + idx) * 22;
  }
  if (s.kind === "butterfly") {
    x += Math.sin(t * 1.1 + idx) * 50;
    y = baseY - 200 - idx * 20 + Math.sin(t * 2.3 + idx) * 26;
  }
  if (s.kind === "fish") y += Math.sin(t * 1.2 + idx) * 8;

  // a person who sits needs somewhere to sit
  let benchNear: Subject | undefined;
  if (isPerson(s.kind) && (s.action === "sit" || s.action === "sleep")) {
    benchNear = others.find((o) => o.kind === "bench");
    if (benchNear) { x = benchNear.x * VW; y = meta.base[benchNear.depth]; }
  }
  const useScale = benchNear ? DEPTH[benchNear.depth].s * (KIND_SCALE.bench ?? 1) : sc;

  const k = lookFor(pal, e.time, idx, shot.mood);
  const rimAmt = e.time === "day" ? 0.3 : e.time === "night" ? 0.5 : 0.75;
  const side = e.lightX > x ? 1 : -1;

  layer(c, cam, d.f, () => {
    // contact shadow
    if (!(s.kind === "bird" && s.action === "fly") && s.kind !== "butterfly" && !["balloon", "kite", "star", "heart", "letter", "book"].includes(s.kind)) {
      c.fillStyle = rgba(pal.ink, 0.28);
      c.beginPath();
      c.ellipse(x, y + 4, 54 * sc, 9 * sc, 0, 0, 6.283);
      c.fill();
    }
    const run = (flat: string | undefined, dx: number, dy: number) => {
      c.save();
      c.translate(x + dx, y + dy);
      c.scale(s.facing * useScale, useScale);
      const a: Actor = { c, t: t + idx * 0.7, k, action: s.action, weather: e.weather, night, seed: e.seed + idx, flat };
      if (isPerson(s.kind)) {
        // a stump to sit on when there is no bench
        if ((s.action === "sit" || s.action === "sleep") && !benchNear) {
          c.fillStyle = flat ?? pal.ink;
          c.beginPath();
          c.ellipse(0, -26, 30, 30, 0, 0, 6.283);
          c.fill();
        }
        drawPerson(a, s.kind);
      } else if (isAnimal(s.kind)) drawAnimal(a, s.kind);
      else drawThing(a, s.kind, { x, y });
      c.restore();
    };
    // rim of light on the side nearest the light, then the figure itself
    run(rgba(mix(pal.light, "#ffffff", 0.2), rimAmt), side * 2.6 * useScale, -1.5);
    run(undefined, 0, 0);
  });
}

/* ------------------------------------- weather -------------------------------------- */

function weatherFx(e: Env, cast: Kind[], cam: Cam) {
  const { c, t, pal } = e;
  const r = rng(e.seed + 91);

  const draw = (fn: () => void, f: number) => layer(c, cam, f, fn);

  if (e.weather === "fog") {
    draw(() => {
      for (let i = 0; i < 5; i++) {
        const y = 640 + i * 90;
        const x = ((r() * 900 + t * (10 + i * 3)) % (VW + 600)) - 300;
        const g = c.createRadialGradient(x, y, 0, x, y, 420);
        g.addColorStop(0, rgba(pal.haze, 0.3));
        g.addColorStop(1, rgba(pal.haze, 0));
        c.save();
        c.translate(x, y); c.scale(1.6, 0.35); c.translate(-x, -y);
        c.fillStyle = g;
        c.fillRect(x - 420, y - 420, 840, 840);
        c.restore();
      }
    }, 0.6);
  }

  if (e.weather === "rain" || e.weather === "storm") {
    const n = e.weather === "storm" ? 190 : 120;
    c.strokeStyle = "rgba(215, 228, 240, 0.38)";
    c.lineWidth = 1.8;
    c.lineCap = "round";
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x0 = r() * (VW + 240) - 120;
      const sp = 800 + r() * 700;
      const len = 26 + r() * 34;
      const y = ((r() * VH + t * sp) % (VH + 120)) - 60;
      const x = x0 - (y / VH) * 110;
      c.moveTo(x, y);
      c.lineTo(x - 8, y + len);
    }
    c.stroke();
  }
  if (e.weather === "storm") {
    const f = Math.max(0, Math.sin(t * 1.15 + e.seed * 0.01) - 0.955) * 20;
    if (f > 0) {
      c.fillStyle = `rgba(236, 232, 255, ${Math.min(0.5, f * 0.5)})`;
      c.fillRect(0, 0, VW, VH);
    }
  }
  if (e.weather === "snow") {
    c.fillStyle = "rgba(248, 250, 252, 0.88)";
    for (let i = 0; i < 100; i++) {
      const rad = 1.5 + r() * 3.4;
      const sp = 30 + r() * 70;
      const y = ((r() * VH + t * sp) % (VH + 20)) - 10;
      const x = r() * VW + Math.sin(t * 0.8 + i) * 26;
      c.beginPath(); c.arc(x, y, rad, 0, 6.283); c.fill();
    }
  }
  if (e.weather === "wind") {
    for (let i = 0; i < 20; i++) {
      const sp = 140 + r() * 160;
      const y = r() * VH * 0.8 + 100 + Math.sin(t * 1.5 + i) * 30;
      const x = ((r() * (VW + 200) + t * sp) % (VW + 200)) - 100;
      c.fillStyle = rgba(pal.tints[i % pal.tints.length], 0.8);
      c.beginPath();
      c.ellipse(x, y, 9, 4.5, t * 3 + i, 0, 6.283);
      c.fill();
    }
  }
  const petals = cast.includes("cherry_tree") || (e.mood === "love" && (cast.includes("flowers") || cast.includes("heart")));
  if (petals) {
    for (let i = 0; i < 30; i++) {
      const sp = 36 + r() * 46;
      const y = ((r() * VH + t * sp) % (VH + 40)) - 20;
      const x = r() * VW + Math.sin(t * 0.9 + i) * 44 + t * 8 % 40;
      c.fillStyle = rgba(e.mood === "love" ? "#ffc9d8" : "#f9d7de", 0.85);
      c.beginPath();
      c.ellipse(x, y, 7, 4, t * 1.3 + i, 0, 6.283);
      c.fill();
    }
  }
  const warm = cast.some((k) => k === "lantern" || k === "candle");
  const fireflyPlace = ["meadow", "forest", "garden", "lake", "village"].includes("");
  void fireflyPlace;
  if (e.time === "night" && (warm || e.weather === "clear" || e.weather === "wind")) {
    layer(c, cam, 1.1, () => {
      for (let i = 0; i < 22; i++) {
        const x = r() * VW + Math.sin(t * 0.5 + i) * 40;
        const y = 640 + r() * 420 + Math.cos(t * 0.6 + i * 1.7) * 30;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + i * 2));
        glow(c, x, y, 26, pal.light, 0.6 * a);
        c.fillStyle = rgba(pal.light, a);
        c.beginPath(); c.arc(x, y, 2.2, 0, 6.283); c.fill();
      }
    });
  } else if (e.weather === "clear" || e.weather === "wind") {
    // dust in the light
    for (let i = 0; i < 26; i++) {
      const x = r() * VW + Math.sin(t * 0.4 + i) * 26;
      const y = (((r() * VH * 0.8 - t * (8 + r() * 14)) % (VH * 0.8)) + VH * 0.8) % (VH * 0.8) + 160;
      c.fillStyle = rgba(pal.light, 0.35 * (0.5 + 0.5 * Math.sin(t + i)));
      c.beginPath(); c.arc(x, y, 1.6 + r() * 1.4, 0, 6.283); c.fill();
    }
  }
}

/* --------------------------------------- scene -------------------------------------- */

function hash(n: number) {
  let h = n | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One complete picture of a look at time t (seconds), seen through the camera. */
export function drawScene(c: Ctx, look: Look, cam: Cam, t: number, seed: number) {
  const pal = palette(look.time, look.mood, look.weather);
  const lightX = VW * (0.22 + hash(seed + 3) * 0.56);
  const lightY = 190 + hash(seed + 5) * 110;
  const env: Env = { c, pal, t, seed, time: look.time, weather: look.weather, mood: look.mood, lightX, lightY };
  const P = PLACES[look.place];
  const cast = look.subjects.map((s) => s.kind);

  layer(c, cam, 0.05, () => drawSky(env, look.place));
  layer(c, cam, 0.1, () => drawClouds(env, look.place));
  if (P.far) layer(c, cam, 0.22, () => P.far!(env));
  if (P.mid) layer(c, cam, 0.45, () => P.mid!(env));
  if (P.near) layer(c, cam, 0.75, () => P.near!(env));
  layer(c, cam, 1, () => P.ground(env));

  const order = look.subjects.map((s, i) => ({ s, i })).sort((a, b) => ({ far: 0, mid: 1, near: 2 }[a.s.depth] - { far: 0, mid: 1, near: 2 }[b.s.depth]));
  for (const { s, i } of order) drawSubject(env, s, i, look.place, look, look.subjects, cam);

  if (P.fore) layer(c, cam, 1.45, () => P.fore!(env));
  weatherFx(env, cast, cam);
  return pal;
}

/* ----------------------------------- grading and grain ------------------------------ */

let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (grain) return grain;
  const g = document.createElement("canvas");
  g.width = g.height = 160;
  const x = g.getContext("2d")!;
  const img = x.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 26;
  }
  x.putImageData(img, 0, 0);
  grain = g;
  return g;
}

export function grade(c: Ctx, look: Look, t: number, pulse = 0) {
  // gentle colour wash by time of day, vignette and film grain
  const wash = { night: "#1a2a5a", dawn: "#ffb48a", day: "#ffe2a8", dusk: "#ff8a6a" }[look.time];
  c.fillStyle = rgba(wash, look.time === "night" ? 0.1 : 0.07);
  c.fillRect(0, 0, VW, VH);
  const v = c.createRadialGradient(VW / 2, VH * 0.5, VH * 0.28, VW / 2, VH * 0.5, VH * 0.78);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${0.48 + pulse * 0.1})`);
  c.fillStyle = v;
  c.fillRect(0, 0, VW, VH);
  const tile = grainTile();
  if (tile) {
    c.save();
    c.globalAlpha = 0.9;
    const pat = c.createPattern(tile, "repeat");
    if (pat) {
      c.translate(Math.floor(hash(Math.floor(t * 24)) * 160), Math.floor(hash(Math.floor(t * 24) + 9) * 160));
      c.fillStyle = pat;
      c.fillRect(-160, -160, VW + 320, VH + 320);
    }
    c.restore();
  }
}

/* ----------------------------------------- still ------------------------------------ */

/** The single image that holds the whole piece. No words on it. */
export function drawKeyArt(c: Ctx, board: Storyboard, seed: number, t = 5, mark = true) {
  const k = c.canvas.width / VW;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, VW, VH);
  const look = board.key;
  const lead = look.subjects.find((s) => isPerson(s.kind))?.x ?? 0.5;
  drawScene(c, look, camAt("push_in", 0.55, lead), t, seed);
  grade(c, look, t);
  if (mark) {
    c.font = '600 22px "Caveat", cursive';
    c.textAlign = "center";
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.fillText("sylph", VW / 2, VH - 30);
  }
}

/* ------------------------------------------ film ------------------------------------ */

export type Row = { words: { text: string; x: number; emph: boolean }[]; width: number };
export type TShot = {
  shot: Shot;
  start: number;
  dur: number;
  lines: { rows: Row[]; at: number; dur: number }[];
  rowsTotal: number;
};
export type Film = {
  board: Storyboard;
  lyrics: string[];
  title?: string;
  kind: string;
  shots: TShot[];
  intro: number;
  outro: number;
  total: number;
  bpm: number;
  beat: number;
  seed: number;
};

const BPM: Record<FilmMood, number> = { calm: 72, sad: 66, joy: 100, love: 78, hope: 88, storm: 96 };
const FONT = (n: number) => `600 ${n}px "Caveat", "Segoe Script", cursive`;
const FONT_EMPH = (n: number) => `700 ${n}px "Dancing Script", "Segoe Script", cursive`;
const LYRIC_SIZE = 58;

function layoutLine(m: Ctx, text: string, emphasis?: string): Row[] {
  const words = text.split(/\s+/).filter(Boolean);
  const maxW = VW * 0.8;
  const rows: Row[] = [];
  let cur: Row = { words: [], width: 0 };
  const em = emphasis?.toLowerCase().replace(/[^\p{L}'-]/gu, "");
  for (const w of words) {
    const isE = !!em && w.toLowerCase().replace(/[^\p{L}'-]/gu, "") === em;
    m.font = isE ? FONT_EMPH(LYRIC_SIZE * 1.12) : FONT(LYRIC_SIZE);
    const ww = m.measureText(w).width;
    const space = LYRIC_SIZE * 0.26;
    if (cur.words.length && cur.width + space + ww > maxW) {
      rows.push(cur);
      cur = { words: [], width: 0 };
    }
    cur.words.push({ text: w, x: cur.width ? cur.width + space : 0, emph: isE });
    cur.width = cur.width ? cur.width + space + ww : ww;
  }
  if (cur.words.length) rows.push(cur);
  return rows;
}

export function buildFilm(board: Storyboard, lyrics: string[], title: string | undefined, kind: string, seed: number): Film {
  const bpm = BPM[board.mood];
  const beat = 60 / bpm;
  const quantum = beat * 2;
  const m = document.createElement("canvas").getContext("2d")!;
  const intro = beat * 4;
  let cursor = intro;
  const shots: TShot[] = board.shots.map((shot, si) => {
    const texts = lyrics.slice(shot.from, shot.to + 1);
    const lines = texts.map((tx) => ({ rows: layoutLine(m, tx, shot.emphasis), at: 0, dur: 0 }));
    // each line is given time to be read: a breath plus a little per word
    let need = si === 0 ? 0.4 : 0.2;
    for (let i = 0; i < lines.length; i++) {
      const words = texts[i].split(/\s+/).length;
      lines[i].dur = 0.8 + words * 0.27;
      lines[i].at = need;
      need += lines[i].dur;
    }
    need += 0.9; // rest before the cut
    const dur = Math.max(quantum * 3, Math.ceil(need / quantum) * quantum);
    const rowsTotal = lines.reduce((s, l) => s + l.rows.length, 0);
    const t: TShot = { shot, start: cursor, dur, lines, rowsTotal };
    cursor += dur;
    return t;
  });
  const outro = beat * 4;
  return { board, lyrics, title, kind, shots, intro: 0, outro, total: cursor + outro, bpm, beat, seed };
}

/* ---- text ---- */

function drawLyrics(c: Ctx, f: Film, ts: TShot, local: number, fade: number, pal: Pal) {
  if (fade <= 0) return;
  const bottom = 1150;
  const rowH = 70;
  let rowIndex = 0;
  c.save();
  c.textBaseline = "alphabetic";
  c.shadowColor = "rgba(0,0,0,0.55)";
  c.shadowBlur = 12;
  for (const line of ts.lines) {
    const n = line.rows.length;
    let wi = 0;
    const totalWords = line.rows.reduce((s, r) => s + r.words.length, 0);
    const gap = Math.min(0.3, (line.dur * 0.55) / Math.max(1, totalWords));
    for (let ri = 0; ri < n; ri++) {
      const row = line.rows[ri];
      const y = bottom - (ts.rowsTotal - 1 - (rowIndex + ri)) * rowH;
      const x0 = (VW - row.width) / 2;
      for (const w of row.words) {
        const tw = line.at + wi * gap;
        const a = easeOut((local - tw) / 0.5) * fade;
        wi++;
        if (a <= 0.01) continue;
        c.globalAlpha = a;
        const rise = (1 - a / Math.max(fade, 0.001)) * 16;
        if (w.emph) {
          c.font = FONT_EMPH(LYRIC_SIZE * 1.12);
          c.fillStyle = mix(pal.tints[0], "#ffffff", 0.35);
          c.shadowColor = rgba(pal.tints[0], 0.9);
          c.shadowBlur = 22;
        } else {
          c.font = FONT(LYRIC_SIZE);
          c.fillStyle = "#f7f6ee";
          c.shadowColor = "rgba(0,0,0,0.6)";
          c.shadowBlur = 12;
        }
        c.textAlign = "left";
        c.fillText(w.text, x0 + w.x, y + rise);
      }
    }
    rowIndex += n;
  }
  c.restore();
}

/* ---- the frame ---- */

type Layer = { look: Look; cam: Cam; t: number; seed: number };

function shotLayer(f: Film, ts: TShot, global: number): Layer {
  const local = global - ts.start;
  const u = clamp(local / ts.dur);
  const lead = ts.shot.subjects.find((s) => isPerson(s.kind))?.x ?? ts.shot.subjects[0]?.x ?? 0.5;
  return {
    look: ts.shot,
    cam: camAt(ts.shot.camera, u, lead),
    t: Math.max(0, global) + f.seed * 0.001 * 0 + 0.7,
    seed: f.seed + ts.shot.from * 131,
  };
}

function paintLayer(c: Ctx, L: Layer) {
  drawScene(c, L.look, L.cam, L.t, L.seed);
}

/** Draw the film at global time T (seconds). */
export function drawFilm(c: Ctx, f: Film, T: number) {
  const k = c.canvas.width / VW;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = "#000";
  c.fillRect(0, 0, VW, VH);

  // which shot are we in?
  let idx = f.shots.findIndex((s) => T < s.start + s.dur);
  const outroT = T - (f.total - f.outro);
  const inOutro = idx === -1;
  if (inOutro) idx = f.shots.length - 1;
  const ts = f.shots[idx];
  const TR = 0.9; // transition length around the boundary
  const half = TR / 2;
  const nextTs = f.shots[idx + 1];
  const intoNext = !inOutro && nextTs && T > nextTs.start - half;
  const fromPrev = idx > 0 && T < ts.start + half;

  const beatPhase = (T / f.beat) % 1;
  const pulse = Math.pow(Math.max(0, 1 - beatPhase * 2.4), 3);
  c.save();
  // every beat the picture breathes in just a little
  const z = 1 + pulse * 0.006;
  c.translate(VW / 2, VH / 2);
  c.scale(z, z);
  c.translate(-VW / 2, -VH / 2);

  const pal: Pal = palette(ts.shot.time, ts.shot.mood, ts.shot.weather);
  const cur = shotLayer(f, ts, T);

  if (fromPrev) {
    const prev = f.shots[idx - 1];
    const u = clamp((T - (ts.start - half)) / TR);
    transition(c, ts.shot.transition, u, () => paintLayer(c, shotLayer(f, prev, T)), () => paintLayer(c, cur), f.seed + idx);
  } else if (intoNext) {
    const u = clamp((T - (nextTs.start - half)) / TR);
    transition(c, nextTs.shot.transition, u, () => paintLayer(c, cur), () => paintLayer(c, shotLayer(f, nextTs, T)), f.seed + idx + 1);
  } else {
    paintLayer(c, cur);
  }
  grade(c, ts.shot, T, pulse);

  // lyrics sit on a soft shade so they always read
  const local = T - ts.start;
  if (!inOutro) {
    const g = c.createLinearGradient(0, VH * 0.6, 0, VH);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.62)");
    c.fillStyle = g;
    c.fillRect(0, VH * 0.6, VW, VH * 0.4);
    if (fromPrev) {
      const prev = f.shots[idx - 1];
      const u = clamp((T - (ts.start - half)) / TR);
      drawLyrics(c, f, prev, T - prev.start, 1 - easeOut(u * 1.6), palette(prev.shot.time, prev.shot.mood, prev.shot.weather));
      drawLyrics(c, f, ts, local, 1, pal);
    } else if (intoNext) {
      const u = clamp((T - (nextTs.start - half)) / TR);
      drawLyrics(c, f, ts, local, 1 - easeOut(u * 1.6), pal);
    } else {
      drawLyrics(c, f, ts, local, 1, pal);
    }
  }

  // opening title over the first shot
  if (T < f.shots[0].start + 0.4) {
    const a = clamp(Math.min((T - 0.4) / 0.9, (f.shots[0].start - T + 0.4) / 0.8));
    if (a > 0 && f.title) {
      c.save();
      c.fillStyle = "rgba(0,0,0,0.28)";
      c.fillRect(0, 0, VW, VH);
      c.globalAlpha = a;
      c.textAlign = "center";
      c.shadowColor = "rgba(0,0,0,0.6)";
      c.shadowBlur = 18;
      c.fillStyle = "#f7f6ee";
      const words = f.title.split(/\s+/);
      const lines: string[] = [];
      let cur2 = "";
      c.font = FONT_EMPH(84);
      for (const w of words) {
        const next = cur2 ? cur2 + " " + w : w;
        if (cur2 && c.measureText(next).width > VW * 0.78) { lines.push(cur2); cur2 = w; } else cur2 = next;
      }
      lines.push(cur2);
      const y0 = VH * 0.42 - (lines.length - 1) * 48;
      lines.slice(0, 3).forEach((l, i) => c.fillText(l, VW / 2, y0 + i * 96 - (1 - a) * 14));
      c.font = '600 30px "Caveat", cursive';
      c.fillStyle = "rgba(247,246,238,0.8)";
      c.shadowBlur = 8;
      c.fillText(`a ${f.kind}`, VW / 2, y0 + Math.min(3, lines.length) * 96 + 10);
      c.restore();
    }
  }

  // end card
  if (inOutro) {
    const a = easeOut(outroT / 1.2);
    c.fillStyle = `rgba(6, 10, 8, ${0.6 * a})`;
    c.fillRect(0, 0, VW, VH);
    c.save();
    c.globalAlpha = a;
    c.textAlign = "center";
    c.fillStyle = "#f7f6ee";
    c.shadowColor = "rgba(0,0,0,0.5)";
    c.shadowBlur = 14;
    c.font = FONT_EMPH(110);
    c.fillText("Sylph", VW / 2, VH * 0.48);
    c.font = '600 32px "Caveat", cursive';
    c.fillStyle = "rgba(247,246,238,0.75)";
    c.fillText("written in the garden · sylphgarden.vercel.app", VW / 2, VH * 0.48 + 56);
    c.restore();
  }

  c.restore();

  // cinema bars slide in and out at the ends
  const barIn = 1 - easeOut(T / 1.4);
  const barOut = f.outro ? easeOut((T - (f.total - f.outro * 0.6)) / 1.2) : 0;
  const bar = Math.max(barIn, barOut) * 120;
  if (bar > 0.5) {
    c.fillStyle = "#000";
    c.fillRect(0, 0, VW, bar);
    c.fillRect(0, VH - bar, VW, bar);
  }
  // fade from and to black
  const black = Math.max(1 - clamp(T / 1.1), clamp((T - (f.total - 1.4)) / 1.2));
  if (black > 0.001) {
    c.fillStyle = `rgba(0,0,0,${black})`;
    c.fillRect(0, 0, VW, VH);
  }
}

/* ---- transitions ---- */

function transition(c: Ctx, kind: Shot["transition"], u: number, a: () => void, b: () => void, seed: number) {
  const e = ease(u);
  switch (kind) {
    case "cut":
      (u < 0.5 ? a : b)();
      break;
    case "wipe": {
      a();
      const dir = hash(seed) > 0.5 ? 1 : -1;
      const x = dir > 0 ? VW * e : VW * (1 - e);
      c.save();
      c.beginPath();
      if (dir > 0) c.rect(0, 0, x, VH); else c.rect(x, 0, VW - x, VH);
      c.clip();
      b();
      c.restore();
      const g = c.createLinearGradient(x - 40, 0, x + 40, 0);
      g.addColorStop(0, "rgba(255,240,200,0)");
      g.addColorStop(0.5, `rgba(255,240,200,${0.55 * Math.sin(u * Math.PI)})`);
      g.addColorStop(1, "rgba(255,240,200,0)");
      c.fillStyle = g;
      c.fillRect(x - 40, 0, 80, VH);
      break;
    }
    case "zoom": {
      c.save();
      c.translate(VW / 2, VH / 2); c.scale(1 + e * 0.35, 1 + e * 0.35); c.translate(-VW / 2, -VH / 2);
      c.globalAlpha = 1;
      a();
      c.restore();
      c.save();
      c.globalAlpha = e;
      c.translate(VW / 2, VH / 2); c.scale(1.18 - e * 0.18, 1.18 - e * 0.18); c.translate(-VW / 2, -VH / 2);
      b();
      c.restore();
      break;
    }
    case "flash": {
      (u < 0.5 ? a : b)();
      const f = Math.sin(u * Math.PI);
      c.fillStyle = `rgba(255, 248, 225, ${f * 0.85})`;
      c.fillRect(0, 0, VW, VH);
      break;
    }
    case "petals": {
      a();
      c.save();
      c.globalAlpha = e;
      b();
      c.restore();
      const r = rng(seed);
      for (let i = 0; i < 46; i++) {
        const x0 = r() * VW;
        const y = (r() * VH * 1.3 - 140 + u * VH * 1.1) % (VH + 80);
        c.fillStyle = `rgba(255, 214, 226, ${0.85 * Math.sin(u * Math.PI)})`;
        c.beginPath();
        c.ellipse(x0 + Math.sin(u * 6 + i) * 40, y, 12, 6, u * 6 + i, 0, 6.283);
        c.fill();
      }
      break;
    }
    default: {
      a();
      c.save();
      c.globalAlpha = e;
      b();
      c.restore();
    }
  }
}
