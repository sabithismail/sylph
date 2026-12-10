// Turns a piece of writing into a painted, gently moving scene drawn on a canvas.
// Everything here runs in the browser: no image API, no quota, nothing leaves the device.

export type Mood = "calm" | "sad" | "joy" | "love" | "hope" | "storm";
export type Element =
  | "moon" | "sun" | "stars" | "rain" | "snow" | "sea" | "mountains"
  | "trees" | "flowers" | "birds" | "fireflies" | "fog" | "petals";

export const MOODS: { id: Mood; label: string }[] = [
  { id: "calm", label: "Calm" },
  { id: "sad", label: "Blue" },
  { id: "joy", label: "Bright" },
  { id: "love", label: "Tender" },
  { id: "hope", label: "Dawn" },
  { id: "storm", label: "Storm" },
];

type Palette = { top: string; mid: string; bottom: string; far: string; near: string; ground: string; accent: string };

const PALETTES: Record<Mood, Palette> = {
  calm: { top: "#0f1f17", mid: "#1e3a2e", bottom: "#3e5a3f", far: "#2c4a3a", near: "#16291f", ground: "#0b1812", accent: "#e6eda0" },
  sad: { top: "#0d1622", mid: "#1c2b3d", bottom: "#3a4c5e", far: "#2a3a4c", near: "#18232f", ground: "#0c141c", accent: "#a9bdd0" },
  joy: { top: "#e8923a", mid: "#f3bd62", bottom: "#fbe3a8", far: "#c98a3c", near: "#7a5a2a", ground: "#4a3519", accent: "#fff6cf" },
  love: { top: "#3a1425", mid: "#7a2d4a", bottom: "#d4788f", far: "#8a3b58", near: "#4a1a30", ground: "#2a0e1b", accent: "#ffdbe4" },
  hope: { top: "#2b3a67", mid: "#d98a7c", bottom: "#f8d8a6", far: "#8a6f86", near: "#4a4560", ground: "#262a44", accent: "#fff1c9" },
  storm: { top: "#14121a", mid: "#2c2833", bottom: "#4a4452", far: "#37323f", near: "#1f1b25", ground: "#100e14", accent: "#d8c9e8" },
};

const MOOD_WORDS: Record<Mood, RegExp> = {
  sad: /\b(sad|cry|cried|crying|tears?|lonely|alone|miss|missed|missing|lost|grief|loss|gone|hurt|pain|broken|empty|goodbye|ache|aching|sorrow|heavy)\b/g,
  joy: /\b(happy|joy|joyful|laugh|laughed|laughing|smile|smiled|bright|dance|danced|celebrat\w*|sunny|sunshine|play|played|golden|giggle)\b/g,
  love: /\b(love|loved|loving|heart|kiss|kissed|hold|held|together|dear|beloved|rose|roses|tender|darling|embrace)\b/g,
  hope: /\b(hope|hopeful|dawn|morning|begin|began|new|heal|healed|healing|grow|grew|rise|rose|spring|again|forgive|better|brave)\b/g,
  storm: /\b(anger|angry|rage|storm|thunder|fight|fought|fury|scream|screamed|burn|burned|burning|shatter\w*|loud|lightning)\b/g,
  calm: /\b(calm|quiet|still|peace|peaceful|breathe|breath|soft|gentle|silence|slow|rest|night|moon|dream)\b/g,
};

const ELEMENT_WORDS: Record<Element, RegExp> = {
  moon: /\b(moon|moonlight|night|midnight|dark|dream|dreams|sleep|lullaby)\b/,
  sun: /\b(sun|sunrise|sunset|sunshine|day|golden|summer|warm|warmth|noon|dawn|morning)\b/,
  stars: /\b(star|stars|sky|wish|universe|galaxy|heaven|night|midnight|constellation)\b/,
  rain: /\b(rain|raining|drizzle|storm|tears?|cry|crying|wet|puddle|monsoon|thunder)\b/,
  snow: /\b(snow|winter|cold|frost|frozen|ice|icy|white)\b/,
  sea: /\b(sea|ocean|wave|waves|shore|tide|beach|water|river|lake|sail|boat|drown\w*)\b/,
  mountains: /\b(mountain|mountains|hill|hills|climb|climbed|peak|journey|road|path|distance|horizon)\b/,
  trees: /\b(tree|trees|forest|wood|woods|leaf|leaves|garden|green|grow|grew|branch|roots?)\b/,
  flowers: /\b(flower|flowers|bloom|bloomed|blossom|petal|petals|spring|garden|rose|roses|jasmine|lotus)\b/,
  birds: /\b(bird|birds|wing|wings|fly|flew|flying|free|soar|sparrow|crow|dove|swallow|feather)\b/,
  fireflies: /\b(firefly|fireflies|glow|glowing|light|lights|lantern|candle|spark|sparks|ember|shine|shining)\b/,
  fog: /\b(fog|foggy|mist|misty|haze|silence|silent|quiet|memory|memories|ghost|fade|faded|fading|shadow|shadows)\b/,
  petals: /\b(love|petal|petals|fall|falling|fell|autumn|drift|drifting|blossom|goodbye|letting)\b/,
};

export type Scene = {
  mood: Mood;
  palette: Palette;
  elements: Element[];
  seed: number;
  lines: string[];
  title?: string;
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The part of the writing that goes on the picture: a poem's lines, or a short excerpt of a story. */
export function excerpt(text: string, kind: "poem" | "story" | "quote"): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (kind === "story") {
    const sentences = clean.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["')\]]*\s*/g) ?? [clean];
    let out = "";
    for (const s of sentences) {
      if ((out + s).length > 230 && out) break;
      out += s;
    }
    const ended = out.trim().length < clean.replace(/\s+/g, " ").length;
    return [out.trim() + (ended ? " …" : "")];
  }
  const lines = clean.split("\n").map((l) => l.trimEnd());
  const max = kind === "quote" ? 8 : 14;
  const shown = lines.slice(0, max);
  while (shown.length && !shown[shown.length - 1].trim()) shown.pop();
  if (lines.length > max) shown.push("…");
  return shown;
}

export function readMood(text: string): Mood {
  const low = text.toLowerCase();
  let best: Mood = "calm";
  let score = 0;
  (Object.keys(MOOD_WORDS) as Mood[]).forEach((m) => {
    const n = (low.match(MOOD_WORDS[m]) ?? []).length;
    if (n > score) {
      score = n;
      best = m;
    }
  });
  return best;
}

export function buildScene(text: string, kind: "poem" | "story" | "quote", title?: string, opts?: { mood?: Mood; variant?: number }): Scene {
  const lines = excerpt(text, kind);
  const mood = opts?.mood ?? readMood(text);
  const low = text.toLowerCase();
  const found = (Object.keys(ELEMENT_WORDS) as Element[]).filter((e) => ELEMENT_WORDS[e].test(low));

  const day = mood === "joy" || mood === "hope";
  const set = new Set<Element>(found);
  if (mood === "storm") { set.add("rain"); set.delete("sun"); }
  if (mood === "sad") { set.add("fog"); set.delete("sun"); }
  if (mood === "love") set.add("petals");
  if (mood === "hope" || mood === "joy") { set.add("sun"); set.delete("moon"); set.delete("stars"); }
  if (!day && !set.has("sun")) set.add("moon");
  if (set.has("sun") && set.has("moon")) set.delete(day ? "moon" : "sun");
  if (set.size < 3) {
    set.add("trees");
    if (!day) set.add("fireflies");
  }
  // Too many things make a muddle; keep the most telling few.
  const order: Element[] = ["moon", "sun", "rain", "snow", "sea", "mountains", "trees", "flowers", "stars", "birds", "fireflies", "petals", "fog"];
  const elements = order.filter((e) => set.has(e)).slice(0, 7);
  if (set.has("rain") && !elements.includes("rain")) elements[elements.length - 1] = "rain";

  return {
    mood,
    palette: PALETTES[mood],
    elements,
    seed: hash(text) + (opts?.variant ?? 0) * 7919,
    lines,
    title,
  };
}

/* ---------------------------------- painting --------------------------------- */

export const W = 900;
export const H = 1125;

type Wrapped = { text: string; gap: boolean }[];
export type Prepared = {
  scene: Scene;
  size: number;
  lineH: number;
  wrapped: Wrapped;
  stars: { x: number; y: number; r: number; p: number }[];
  drops: { x: number; y: number; l: number; s: number }[];
  flakes: { x: number; y: number; r: number; s: number; p: number }[];
  flies: { x: number; y: number; r: number; p: number; sp: number }[];
  petals: { x: number; y: number; s: number; p: number; r: number }[];
  birds: { y: number; s: number; p: number; sz: number }[];
  clouds: { x: number; y: number; w: number; s: number }[];
  ridges: { base: number; amp: number; ph: number; f: number }[];
  trees: { x: number; h: number; w: number; pine: boolean }[];
  blooms: { x: number; h: number; p: number; hue: number }[];
  titleFont: string;
  bodyFont: string;
};

function wrapLines(ctx: CanvasRenderingContext2D, lines: string[], font: (n: number) => string, maxW: number, maxH: number) {
  for (let size = 52; size >= 22; size -= 2) {
    ctx.font = font(size);
    const out: Wrapped = [];
    for (const raw of lines) {
      if (!raw.trim()) {
        out.push({ text: "", gap: true });
        continue;
      }
      let cur = "";
      for (const word of raw.split(/\s+/)) {
        const next = cur ? cur + " " + word : word;
        if (cur && ctx.measureText(next).width > maxW) {
          out.push({ text: cur, gap: false });
          cur = word;
        } else cur = next;
      }
      if (cur) out.push({ text: cur, gap: false });
    }
    const lineH = size * 1.3;
    const h = out.reduce((sum, l) => sum + (l.gap ? lineH * 0.55 : lineH), 0);
    if (h <= maxH || size === 22) return { size, lineH, wrapped: out };
  }
  return { size: 22, lineH: 28, wrapped: [] as Wrapped };
}

export function prepare(ctx: CanvasRenderingContext2D, scene: Scene): Prepared {
  const r = rng(scene.seed);
  const has = (e: Element) => scene.elements.includes(e);
  const bodyFont = '"Caveat", "Segoe Script", cursive';
  const titleFont = '"Dancing Script", "Segoe Script", cursive';
  const { size, lineH, wrapped } = wrapLines(ctx, scene.lines, (n) => `600 ${n}px ${bodyFont}`, W * 0.74, H * 0.5);

  return {
    scene, size, lineH, wrapped, titleFont, bodyFont,
    stars: Array.from({ length: has("stars") ? 70 : 24 }, () => ({ x: r() * W, y: r() * H * 0.55, r: 0.6 + r() * 1.6, p: r() * 6.28 })),
    drops: Array.from({ length: has("rain") ? 150 : 0 }, () => ({ x: r() * (W + 200) - 100, y: r() * H, l: 18 + r() * 26, s: 600 + r() * 500 })),
    flakes: Array.from({ length: has("snow") ? 110 : 0 }, () => ({ x: r() * W, y: r() * H, r: 1.5 + r() * 3.2, s: 30 + r() * 60, p: r() * 6.28 })),
    flies: Array.from({ length: has("fireflies") ? 22 : 0 }, () => ({ x: r() * W, y: H * 0.45 + r() * H * 0.4, r: 2 + r() * 3, p: r() * 6.28, sp: 0.3 + r() * 0.7 })),
    petals: Array.from({ length: has("petals") ? 26 : 0 }, () => ({ x: r() * W, y: r() * H, s: 25 + r() * 40, p: r() * 6.28, r: 5 + r() * 6 })),
    birds: Array.from({ length: has("birds") ? 5 : 0 }, () => ({ y: H * (0.1 + r() * 0.25), s: 22 + r() * 24, p: r() * 900, sz: 10 + r() * 12 })),
    clouds: Array.from({ length: has("fog") || scene.mood === "storm" || scene.mood === "sad" ? 7 : 4 }, () => ({ x: r() * W, y: H * (0.08 + r() * 0.5), w: 220 + r() * 300, s: 6 + r() * 14 })),
    ridges: [0, 1, 2].map((i) => ({ base: H * (0.58 + i * 0.07), amp: 40 + r() * 70 - i * 8, ph: r() * 6.28, f: 0.004 + r() * 0.005 })),
    trees: Array.from({ length: has("trees") ? 11 : 4 }, () => ({ x: r() * W, h: 150 + r() * 230, w: 36 + r() * 46, pine: r() > 0.45 })),
    blooms: Array.from({ length: has("flowers") ? 16 : 0 }, () => ({ x: r() * W, h: 60 + r() * 110, p: r() * 6.28, hue: r() })),
  };
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt >= 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, color: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, color.replace("rgb(", "rgba(").replace(")", `, ${a})`));
  g.addColorStop(1, color.replace("rgb(", "rgba(").replace(")", ", 0)"));
  ctx.fillStyle = g;
  ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

const rgbOf = (hex: string) => shade(hex, 0);

/** Paint one frame. `t` is seconds. `reveal` is seconds into the reading (Infinity shows every line). */
export function paint(ctx: CanvasRenderingContext2D, p: Prepared, t: number, reveal: number) {
  const { scene } = p;
  const pal = scene.palette;
  const has = (e: Element) => scene.elements.includes(e);
  const night = !(scene.mood === "joy" || scene.mood === "hope");

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal.top);
  sky.addColorStop(0.5, pal.mid);
  sky.addColorStop(0.85, pal.bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars
  if (has("stars") || night) {
    for (const s of p.stars) {
      ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.p))) * (has("stars") ? 1 : 0.5);
      ctx.fillStyle = rgbOf(pal.accent);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // sun or moon
  const cx = W * 0.72 + Math.sin(t * 0.2) * 6;
  const cy = H * 0.2 + Math.cos(t * 0.25) * 5;
  if (has("moon")) {
    glow(ctx, cx, cy, 240, rgbOf(pal.accent), 0.35);
    ctx.fillStyle = rgbOf(pal.accent);
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = shade(pal.accent, -0.12);
    for (const [dx, dy, r] of [[-18, -10, 11], [14, 16, 8], [10, -24, 6]]) {
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (has("sun")) {
    glow(ctx, cx, cy + 20, 360, rgbOf(pal.accent), 0.55);
    ctx.fillStyle = rgbOf(pal.accent);
    ctx.beginPath();
    ctx.arc(cx, cy + 20, 74, 0, 6.283);
    ctx.fill();
  }

  // clouds / fog
  for (const c of p.clouds) {
    const x = ((c.x + t * c.s) % (W + c.w * 2)) - c.w;
    const g = ctx.createRadialGradient(x, c.y, 0, x, c.y, c.w);
    const a = has("fog") ? 0.16 : 0.1;
    g.addColorStop(0, `rgba(230, 235, 225, ${a})`);
    g.addColorStop(1, "rgba(230, 235, 225, 0)");
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, c.y);
    ctx.scale(1, 0.34);
    ctx.translate(-x, -c.y);
    ctx.fillRect(x - c.w, c.y - c.w, c.w * 2, c.w * 2);
    ctx.restore();
  }

  // birds
  for (const b of p.birds) {
    const x = ((b.p + t * b.s) % (W + 120)) - 60;
    const y = b.y + Math.sin(t * 1.2 + b.p) * 10;
    const flap = Math.sin(t * 6 + b.p) * b.sz * 0.45;
    ctx.strokeStyle = shade(pal.near, scene.mood === "joy" ? -0.2 : 0.5);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - b.sz, y - flap);
    ctx.quadraticCurveTo(x - b.sz * 0.4, y - flap * 0.2, x, y);
    ctx.quadraticCurveTo(x + b.sz * 0.4, y - flap * 0.2, x + b.sz, y - flap);
    ctx.stroke();
  }

  // far ridges
  const ridgeCount = has("mountains") ? 3 : 2;
  for (let i = 0; i < ridgeCount; i++) {
    const rg = p.ridges[i];
    ctx.fillStyle = i === 0 ? shade(pal.far, 0.05) : i === 1 ? pal.far : pal.near;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) {
      const amp = has("mountains") ? rg.amp * 1.7 : rg.amp * 0.8;
      const y = rg.base - Math.abs(Math.sin(x * rg.f + rg.ph)) * amp - Math.sin(x * rg.f * 2.3 + rg.ph) * amp * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // sea
  if (has("sea")) {
    const top = H * 0.72;
    const sg = ctx.createLinearGradient(0, top, 0, H);
    sg.addColorStop(0, shade(pal.mid, -0.1));
    sg.addColorStop(1, shade(pal.top, -0.25));
    ctx.fillStyle = sg;
    ctx.fillRect(0, top, W, H - top);
    if (has("moon") || has("sun")) {
      for (let i = 0; i < 12; i++) {
        const y = top + 14 + i * 20;
        const w = (46 - i * 2.5) * (1 + Math.sin(t * 1.5 + i) * 0.25);
        ctx.fillStyle = rgbOf(pal.accent);
        ctx.globalAlpha = 0.28 - i * 0.02;
        ctx.fillRect(cx - w / 2 + Math.sin(t + i) * 5, y, w, 3);
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = "rgba(235, 240, 230, 0.2)";
    ctx.lineWidth = 2;
    for (let row = 0; row < 7; row++) {
      const y = top + 26 + row * 38;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 10) {
        const yy = y + Math.sin(x * 0.02 + t * 1.2 + row) * (3 + row * 0.7);
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  // trees (silhouettes)
  p.trees.forEach((tr, i) => {
    const base = has("sea") ? H * 0.74 : H * (0.8 + (i % 3) * 0.04);
    const sway = Math.sin(t * 0.8 + i) * 4;
    ctx.fillStyle = i % 2 ? pal.near : shade(pal.near, -0.2);
    ctx.beginPath();
    if (tr.pine) {
      for (let k = 0; k < 4; k++) {
        const yy = base - tr.h * (0.18 + k * 0.22);
        const ww = tr.w * (1.1 - k * 0.22);
        ctx.moveTo(tr.x + sway * (k / 4), yy - tr.h * 0.3);
        ctx.lineTo(tr.x - ww, yy + 14);
        ctx.lineTo(tr.x + ww, yy + 14);
      }
      ctx.rect(tr.x - 4, base - tr.h * 0.2, 8, tr.h * 0.2 + 10);
    } else {
      ctx.rect(tr.x - 4, base - tr.h * 0.5, 8, tr.h * 0.5 + 10);
      ctx.ellipse(tr.x + sway, base - tr.h * 0.62, tr.w * 1.1, tr.h * 0.38, 0, 0, 6.283);
    }
    ctx.fill();
  });

  // ground
  ctx.fillStyle = pal.ground;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, H * 0.9 + Math.sin(x * 0.006 + scene.seed) * 24);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // flowers
  for (const f of p.blooms) {
    const base = H * 0.93;
    const sway = Math.sin(t * 1.1 + f.p) * 7;
    ctx.strokeStyle = shade(pal.far, -0.3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(f.x, base + 20);
    ctx.quadraticCurveTo(f.x + sway * 0.4, base - f.h * 0.5, f.x + sway, base - f.h);
    ctx.stroke();
    const cols = scene.mood === "sad" || scene.mood === "storm" ? ["#b9c6dd", "#d6d3e8", "#9fb4c7"] : ["#f6c1cf", "#fbe29a", "#f3a6a0", "#e6eda0"];
    ctx.fillStyle = cols[Math.floor(f.hue * cols.length)];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 6.283 + t * 0.2;
      ctx.beginPath();
      ctx.ellipse(f.x + sway + Math.cos(a) * 9, base - f.h + Math.sin(a) * 9, 7, 5, a, 0, 6.283);
      ctx.fill();
    }
    ctx.fillStyle = rgbOf(pal.accent);
    ctx.beginPath();
    ctx.arc(f.x + sway, base - f.h, 4, 0, 6.283);
    ctx.fill();
  }

  // fireflies
  for (const f of p.flies) {
    const x = f.x + Math.sin(t * f.sp + f.p) * 40;
    const y = f.y + Math.cos(t * f.sp * 0.8 + f.p) * 30;
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + f.p));
    glow(ctx, x, y, f.r * 7, rgbOf(pal.accent), 0.5 * a);
    ctx.fillStyle = rgbOf(pal.accent);
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, f.r * 0.7, 0, 6.283);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // petals
  for (const q of p.petals) {
    const y = (q.y + t * q.s) % (H + 40) - 20;
    const x = q.x + Math.sin(t * 0.9 + q.p) * 40;
    ctx.fillStyle = scene.mood === "love" ? "rgba(255, 205, 220, 0.85)" : "rgba(246, 220, 200, 0.75)";
    ctx.beginPath();
    ctx.ellipse(x, y, q.r, q.r * 0.55, t * 1.2 + q.p, 0, 6.283);
    ctx.fill();
  }

  // snow
  for (const f of p.flakes) {
    const y = (f.y + t * f.s) % (H + 10);
    const x = f.x + Math.sin(t * 0.7 + f.p) * 24;
    ctx.fillStyle = "rgba(245, 248, 250, 0.85)";
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, 6.283);
    ctx.fill();
  }

  // rain
  if (p.drops.length) {
    ctx.strokeStyle = "rgba(200, 215, 230, 0.4)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const d of p.drops) {
      const y = (d.y + t * d.s) % (H + 60) - 30;
      const x = d.x - (y / H) * 80;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + d.l);
    }
    ctx.stroke();
  }
  if (scene.mood === "storm") {
    const flash = Math.max(0, Math.sin(t * 0.9 + scene.seed) - 0.97) * 28;
    if (flash > 0) {
      ctx.fillStyle = `rgba(230, 225, 250, ${Math.min(0.35, flash * 0.35)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // soft panel and words
  const bodyH = p.wrapped.reduce((s, l) => s + (l.gap ? p.lineH * 0.55 : p.lineH), 0);
  const titleH = scene.title ? 70 : 0;
  const boxH = bodyH + titleH + 80;
  const boxW = W * 0.84;
  const bx = (W - boxW) / 2;
  const by = Math.max(60, (H - boxH) / 2 - 30);
  ctx.fillStyle = "rgba(8, 14, 10, 0.46)";
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 38);
  ctx.fill();
  ctx.strokeStyle = "rgba(230, 237, 160, 0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let y = by + 44;
  if (scene.title) {
    ctx.font = `700 40px ${p.titleFont}`;
    ctx.fillStyle = "#f1f3e8";
    ctx.globalAlpha = Math.min(1, reveal / 0.8);
    ctx.fillText(scene.title.length > 38 ? scene.title.slice(0, 36) + "…" : scene.title, W / 2, y + 30);
    y += titleH;
  }
  ctx.font = `600 ${p.size}px ${p.bodyFont}`;
  ctx.fillStyle = "#f4f6ec";
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 6;
  let shown = 0;
  for (const l of p.wrapped) {
    if (l.gap) {
      y += p.lineH * 0.55;
      continue;
    }
    const start = 1 + shown * 1.5;
    ctx.globalAlpha = Math.max(0, Math.min(1, (reveal - start) / 0.9));
    y += p.lineH;
    ctx.fillText(l.text, W / 2, y - p.lineH * 0.22);
    shown++;
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  ctx.font = `500 22px ${p.bodyFont}`;
  ctx.fillStyle = "rgba(241, 243, 232, 0.7)";
  ctx.fillText("Sylph · sylphgarden.vercel.app", W / 2, H - 34);
}

/** Seconds a video needs so every line has appeared and had a moment to rest. */
export function videoSeconds(p: Prepared): number {
  const n = p.wrapped.filter((l) => !l.gap).length;
  return Math.max(9, Math.min(34, 1 + n * 1.5 + 4.5));
}
