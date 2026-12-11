// Skies, light and the places a poem can happen in.

import { VH, VW, blob, cloud, glow, mix, rgba, ridge, rng, type Ctx } from "./draw";
import type { FilmMood, Place, Time, Weather } from "./types";

export type Pal = {
  sky: [string, string, string];
  light: string;   // sun, moon and lamp light
  ink: string;     // silhouettes
  far: string;
  mid: string;
  near: string;
  ground: string;
  haze: string;
  water: string;
  tints: string[]; // accents for clothes, balloons, flowers
};

const SKY: Record<Time, { sky: [string, string, string]; light: string; ink: string }> = {
  night: { sky: ["#0a1224", "#16294a", "#35527a"], light: "#f7f1c9", ink: "#070d18" },
  dawn: { sky: ["#2b3768", "#cf7a8c", "#fcd9a0"], light: "#fff0c2", ink: "#2a2542" },
  day: { sky: ["#3f8fd2", "#86c4ea", "#e8f4f6"], light: "#fff7cf", ink: "#223b4a" },
  dusk: { sky: ["#2a2150", "#b24f6f", "#f8a863"], light: "#ffd79b", ink: "#1f1530" },
};

const MOOD_TINT: Record<FilmMood, [string, number]> = {
  calm: ["#3f6f66", 0.12],
  sad: ["#5d7189", 0.38],
  joy: ["#ffb347", 0.22],
  love: ["#d9608a", 0.3],
  hope: ["#f2b37a", 0.18],
  storm: ["#3a3550", 0.5],
};

const TINTS: Record<FilmMood, string[]> = {
  calm: ["#e8a87c", "#8fc1a9", "#f1d48b", "#c9a0dc"],
  sad: ["#9fb4d0", "#d4b2a0", "#b8a9d6", "#8fb8c4"],
  joy: ["#ff7b6b", "#ffd166", "#4cc3b0", "#ff9ecb"],
  love: ["#ff8fab", "#ffc2d1", "#f4a261", "#cdb4db"],
  hope: ["#ffb86b", "#9ad6a8", "#ffd88a", "#f29fb0"],
  storm: ["#c18dd9", "#8aa6d6", "#d98b8b", "#a3b8c9"],
};

export function palette(time: Time, mood: FilmMood, weather: Weather): Pal {
  const b = SKY[time];
  const [tint, amt] = MOOD_TINT[mood];
  let sky = b.sky.map((c) => mix(c, tint, amt)) as [string, string, string];
  const ink = mix(b.ink, tint, amt * 0.35);
  let haze = mix(sky[2], "#ffffff", 0.25);
  if (weather === "rain" || weather === "storm") {
    sky = sky.map((c) => mix(c, "#4b5566", weather === "storm" ? 0.55 : 0.4)) as [string, string, string];
    haze = mix(haze, "#aab4c0", 0.5);
  }
  if (weather === "fog") {
    sky = sky.map((c) => mix(c, "#d6dde0", 0.45)) as [string, string, string];
    haze = "#e4e9ea";
  }
  if (weather === "snow") sky = sky.map((c) => mix(c, "#dfe8f0", 0.3)) as [string, string, string];
  const base = sky[2];
  const fog = weather === "fog" ? 0.55 : 0;
  const lay = (k: number) => mix(mix(base, ink, k), haze, fog * (1 - k));
  const ground = mix(ink, base, 0.06);
  return {
    sky, light: b.light, ink,
    far: lay(0.32), mid: lay(0.55), near: lay(0.78), ground,
    haze, water: mix(sky[1], ink, 0.35), tints: TINTS[mood],
  };
}

export type Env = { c: Ctx; pal: Pal; t: number; seed: number; time: Time; weather: Weather; mood: FilmMood; lightX: number; lightY: number };

/* ------------------------------------- sky ---------------------------------------- */

export function drawSky(e: Env, place: Place) {
  const { c, pal, t, time } = e;
  const g = c.createLinearGradient(0, 0, 0, VH * 0.78);
  g.addColorStop(0, pal.sky[0]);
  g.addColorStop(0.55, pal.sky[1]);
  g.addColorStop(1, pal.sky[2]);
  c.fillStyle = g;
  c.fillRect(-80, -80, VW + 160, VH + 160);
  if (place === "room") return;
  const r = rng(e.seed + 11);
  if (time === "night" || time === "dawn" || time === "dusk") {
    const n = time === "night" ? 90 : 26;
    for (let i = 0; i < n; i++) {
      const x = r() * VW;
      const y = r() * VH * 0.55;
      const rad = 0.7 + r() * 1.8;
      const ph = r() * 6.283;
      c.globalAlpha = (0.3 + 0.7 * Math.abs(Math.sin(t * (0.8 + r()) + ph))) * (time === "night" ? 1 : 0.45) * (e.weather === "fog" || e.weather === "storm" ? 0.2 : 1);
      c.fillStyle = "#fffbe8";
      c.beginPath();
      c.arc(x, y, rad, 0, 6.283);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  // sun or moon
  const { lightX: x, lightY: y } = e;
  if (time === "night") {
    glow(c, x, y, 320, pal.light, 0.4);
    c.fillStyle = pal.light;
    c.beginPath();
    c.arc(x, y, 58, 0, 6.283);
    c.fill();
    c.fillStyle = rgba(mix(pal.light, pal.sky[1], 0.4), 0.32);
    for (const [dx, dy, rr] of [[-16, -10, 10], [14, 16, 7], [8, -22, 5]]) {
      c.beginPath();
      c.arc(x + dx, y + dy, rr, 0, 6.283);
      c.fill();
    }
  } else {
    glow(c, x, y, 520, pal.light, time === "day" ? 0.45 : 0.7);
    c.fillStyle = pal.light;
    c.beginPath();
    c.arc(x, y, time === "dusk" ? 74 : 62, 0, 6.283);
    c.fill();
  }
}

export function drawClouds(e: Env, place: Place) {
  const { pal, t, weather, time } = e;
  if (place === "room") return;
  const heavy = weather === "rain" || weather === "storm" || weather === "fog";
  const n = heavy ? 8 : 4;
  const r = rng(e.seed + 5);
  const col = heavy ? mix(pal.ink, pal.sky[1], 0.55) : mix(pal.sky[2], "#ffffff", time === "night" ? 0.05 : 0.5);
  for (let i = 0; i < n; i++) {
    const w = 260 + r() * 300;
    const y = VH * (0.06 + r() * 0.34);
    const x = ((r() * (VW + w * 2) + t * (6 + r() * 10)) % (VW + w * 2)) - w;
    cloud(e.c, x, y, w, col, heavy ? 0.62 : time === "night" ? 0.14 : 0.5);
  }
}

/* ------------------------------------ helpers ------------------------------------- */

function pines(c: Ctx, r: () => number, base: number, size: number, col: string, n: number, t: number, wind: number) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = (i / n) * (VW + 160) - 80 + r() * 40;
    const h = size * (0.7 + r() * 0.6);
    const w = h * 0.28;
    const sw = Math.sin(t * 0.8 + i) * 2 * wind;
    c.beginPath();
    for (let k = 0; k < 5; k++) {
      const yy = base - h * (0.12 + k * 0.19);
      const ww = w * (1.05 - k * 0.18);
      c.moveTo(x + sw * (k / 5), yy - h * 0.26);
      c.lineTo(x - ww, yy + 6);
      c.lineTo(x + ww, yy + 6);
    }
    c.fill();
    c.fillRect(x - 3, base - h * 0.1, 6, h * 0.12 + 20);
  }
  c.fillRect(-80, base, VW + 160, VH - base + 40);
}

function roundTrees(c: Ctx, r: () => number, base: number, size: number, col: string, n: number, t: number, wind: number) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = (i / n) * (VW + 160) - 80 + r() * 50;
    const h = size * (0.7 + r() * 0.6);
    const sw = Math.sin(t * 0.7 + i * 1.3) * 3 * wind;
    c.fillRect(x - 3, base - h * 0.45, 6, h * 0.45 + 20);
    c.beginPath();
    for (const [dx, dy, rx, ry] of [[0, 0.62, 0.3, 0.36], [-0.2, 0.5, 0.2, 0.22], [0.2, 0.52, 0.22, 0.23]]) {
      c.moveTo(x + sw + dx * h + rx * h, base - h * dy);
      c.ellipse(x + sw + dx * h, base - h * dy, rx * h, ry * h, 0, 0, 6.283);
    }
    c.fill();
  }
  c.fillRect(-80, base, VW + 160, VH - base + 40);
}

function windowsOn(c: Ctx, x: number, y: number, w: number, h: number, light: string, r: () => number, t: number, density: number) {
  const cols = Math.max(1, Math.floor(w / 26));
  const rows = Math.max(1, Math.floor(h / 34));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (r() > density) continue;
      const flick = 0.82 + Math.sin(t * 3 + i * 5 + j * 7) * 0.04;
      c.fillStyle = rgba(light, 0.9 * flick);
      c.fillRect(x + 8 + i * 26, y + 12 + j * 34, 13, 18);
    }
  }
}

function skyline(e: Env, base: number, col: string, scale: number, parallaxSeed: number, lit: boolean) {
  const { c, pal, t } = e;
  const r = rng(e.seed + parallaxSeed);
  let x = -40;
  c.fillStyle = col;
  while (x < VW + 40) {
    const w = (60 + r() * 90) * scale;
    const h = (120 + r() * 260) * scale;
    c.fillRect(x, base - h, w, h + 400);
    if (r() > 0.6) { c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w / 2, base - h - 28 * scale); c.lineTo(x + w, base - h); c.fill(); }
    if (lit) {
      windowsOn(c, x, base - h, w, h, pal.light, r, t, e.time === "day" ? 0.08 : 0.38);
      c.fillStyle = col;
    }
    x += w + 3 + r() * 12 * scale;
  }
}

/* ------------------------------------- places ------------------------------------- */

export type PlaceMeta = {
  /** y of the ground line for each depth */
  base: { near: number; mid: number; far: number };
  /** y where boats and fish live, when there is water */
  water?: number;
};

export const PLACE_META: Record<Place, PlaceMeta> = {
  meadow: { base: { near: 960, mid: 905, far: 860 } },
  forest: { base: { near: 960, mid: 905, far: 860 } },
  shore: { base: { near: 980, mid: 930, far: 890 }, water: 800 },
  mountains: { base: { near: 960, mid: 905, far: 860 } },
  street: { base: { near: 990, mid: 930, far: 880 } },
  room: { base: { near: 1010, mid: 960, far: 920 } },
  garden: { base: { near: 960, mid: 905, far: 860 } },
  lake: { base: { near: 990, mid: 940, far: 900 }, water: 800 },
  sky: { base: { near: 980, mid: 930, far: 890 } },
  road: { base: { near: 990, mid: 930, far: 880 } },
  village: { base: { near: 960, mid: 905, far: 860 } },
};

type LayerFns = {
  far?: (e: Env) => void;
  mid?: (e: Env) => void;
  near?: (e: Env) => void;
  ground: (e: Env) => void;
  fore?: (e: Env) => void;
};

const grassBlades = (e: Env, y: number, n: number, h: number, col: string, seedOff: number) => {
  const { c, t } = e;
  const r = rng(e.seed + seedOff);
  const wind = e.weather === "wind" || e.weather === "storm" ? 1.6 : 0.7;
  c.strokeStyle = col;
  c.lineWidth = 3;
  c.lineCap = "round";
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const x = r() * (VW + 120) - 60;
    const hh = h * (0.5 + r());
    const sw = Math.sin(t * 1.4 + x * 0.02) * 8 * wind;
    c.moveTo(x, y + r() * 30);
    c.quadraticCurveTo(x + sw * 0.4, y - hh * 0.5, x + sw, y - hh);
  }
  c.stroke();
};

export const PLACES: Record<Place, LayerFns> = {
  meadow: {
    far: (e) => {
      ridge(e.c, 700, 70, 0.006, e.seed % 7, e.pal.far);
      pines(e.c, rng(e.seed + 1), 720, 150, e.pal.far, 14, e.t, 0.5);
    },
    mid: (e) => ridge(e.c, 790, 56, 0.008, 2 + (e.seed % 5), e.pal.mid),
    near: (e) => ridge(e.c, 850, 44, 0.011, 5 + (e.seed % 3), e.pal.near),
    ground: (e) => {
      ridge(e.c, 900, 22, 0.013, 1, e.pal.ground);
      e.c.fillStyle = e.pal.ground;
      e.c.fillRect(-80, 940, VW + 160, VH);
    },
    fore: (e) => grassBlades(e, 1040, 60, 90, e.pal.ink, 70),
  },
  forest: {
    far: (e) => pines(e.c, rng(e.seed + 1), 760, 330, e.pal.far, 12, e.t, 0.6),
    mid: (e) => pines(e.c, rng(e.seed + 2), 830, 430, e.pal.mid, 10, e.t, 0.8),
    near: (e) => {
      pines(e.c, rng(e.seed + 3), 900, 520, e.pal.near, 7, e.t, 1);
      // soft shafts of light between the trunks
      if (e.time !== "night") {
        const { c } = e;
        for (let i = 0; i < 4; i++) {
          const x = 90 + i * 190 + Math.sin(e.t * 0.3 + i) * 14;
          const g = c.createLinearGradient(x, 0, x - 120, VH * 0.8);
          g.addColorStop(0, rgba(e.pal.light, 0.22));
          g.addColorStop(1, rgba(e.pal.light, 0));
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 80, VH * 0.8); c.lineTo(x - 180, VH * 0.8);
          c.fill();
        }
      }
    },
    ground: (e) => {
      e.c.fillStyle = e.pal.ground;
      e.c.fillRect(-80, 900, VW + 160, VH);
      ridge(e.c, 930, 18, 0.012, 2, e.pal.ground);
    },
    fore: (e) => grassBlades(e, 1060, 44, 110, e.pal.ink, 71),
  },
  shore: {
    far: (e) => {
      const { c, pal } = e;
      const g = c.createLinearGradient(0, 640, 0, 880);
      g.addColorStop(0, mix(pal.sky[2], pal.water, 0.35));
      g.addColorStop(1, pal.water);
      c.fillStyle = g;
      c.fillRect(-80, 650, VW + 160, 300);
      ridge(c, 664, 20, 0.007, 3, pal.far);
      // a small lighthouse far away
      if (e.time === "night" || e.time === "dusk") {
        c.fillStyle = pal.far;
        c.beginPath(); c.moveTo(560, 668); c.lineTo(572, 600); c.lineTo(588, 600); c.lineTo(600, 668); c.fill();
        glow(c, 580, 596, 150, pal.light, 0.5 + Math.sin(e.t * 1.2) * 0.2);
      }
    },
    mid: (e) => {
      const { c, pal, t } = e;
      // reflection of the light on the water
      for (let i = 0; i < 16; i++) {
        const y = 690 + i * 14;
        const w = (70 - i * 3) * (1 + Math.sin(t * 1.4 + i) * 0.25);
        c.fillStyle = rgba(pal.light, 0.34 - i * 0.018);
        c.fillRect(e.lightX - w / 2 + Math.sin(t + i) * 5, y, w, 3);
      }
      c.strokeStyle = rgba("#ffffff", 0.16);
      c.lineWidth = 2;
      for (let row = 0; row < 8; row++) {
        const y = 700 + row * 30;
        c.beginPath();
        for (let x = -20; x <= VW + 20; x += 12) {
          const yy = y + Math.sin(x * 0.03 + t * 1.3 + row * 1.7) * (2 + row * 0.7);
          if (x === -20) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
      }
    },
    ground: (e) => {
      const { c, pal } = e;
      const g = c.createLinearGradient(0, 880, 0, VH);
      g.addColorStop(0, mix(pal.near, pal.light, 0.1));
      g.addColorStop(1, pal.ground);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-80, VH + 40);
      for (let x = -80; x <= VW + 80; x += 12) c.lineTo(x, 876 + Math.sin(x * 0.012 + 1) * 14);
      c.lineTo(VW + 80, VH + 40);
      c.fill();
      // foam line
      c.strokeStyle = rgba("#ffffff", 0.35);
      c.lineWidth = 3;
      c.beginPath();
      for (let x = -80; x <= VW + 80; x += 12) {
        const y = 872 + Math.sin(x * 0.012 + 1) * 14 + Math.sin(e.t * 1.2 + x * 0.02) * 3;
        if (x === -80) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    },
    fore: (e) => {
      const { c, pal } = e;
      c.fillStyle = pal.ink;
      c.beginPath(); c.ellipse(60, 1230, 130, 60, 0, 0, 6.283); c.ellipse(640, 1250, 110, 46, 0, 0, 6.283); c.fill();
    },
  },
  mountains: {
    far: (e) => {
      ridge(e.c, 640, 190, 0.007, 1 + (e.seed % 3), e.pal.far, { peaky: true });
      // snow caps catch the light
      e.c.fillStyle = rgba(e.pal.light, e.time === "night" ? 0.1 : 0.22);
      e.c.fillRect(0, 0, 0, 0);
    },
    mid: (e) => ridge(e.c, 770, 160, 0.009, 4 + (e.seed % 4), e.pal.mid, { peaky: true }),
    near: (e) => {
      ridge(e.c, 850, 100, 0.012, 2, e.pal.near, { peaky: true });
      pines(e.c, rng(e.seed + 4), 905, 270, e.pal.near, 9, e.t, 0.8);
    },
    ground: (e) => {
      e.c.fillStyle = e.pal.ground;
      ridge(e.c, 930, 24, 0.012, 3, e.pal.ground);
      e.c.fillRect(-80, 960, VW + 160, VH);
    },
    fore: (e) => {
      const { c, pal } = e;
      c.fillStyle = pal.ink;
      blob(c, [[-40, VH], [40, 1190], [140, 1170], [240, VH]]);
      c.fill();
      blob(c, [[520, VH], [600, 1200], [700, 1180], [790, VH]]);
      c.fill();
    },
  },
  street: {
    far: (e) => skyline(e, 800, e.pal.far, 0.9, 21, true),
    mid: (e) => skyline(e, 880, e.pal.mid, 1.25, 22, true),
    near: (e) => {
      // warm glow low on the street
      const { c, pal } = e;
      const g = c.createLinearGradient(0, 780, 0, 960);
      g.addColorStop(0, rgba(pal.light, 0));
      g.addColorStop(1, rgba(pal.light, e.time === "night" ? 0.2 : 0.06));
      c.fillStyle = g;
      c.fillRect(0, 780, VW, 200);
    },
    ground: (e) => {
      const { c, pal, t } = e;
      c.fillStyle = pal.ground;
      c.fillRect(-80, 900, VW + 160, VH);
      const wet = e.weather === "rain" || e.weather === "storm";
      const g = c.createLinearGradient(0, 900, 0, VH);
      g.addColorStop(0, rgba(wet ? pal.light : pal.far, wet ? 0.3 : 0.12));
      g.addColorStop(1, rgba(pal.ink, 0));
      c.fillStyle = g;
      c.fillRect(0, 900, VW, VH - 900);
      c.fillStyle = rgba(pal.far, 0.35);
      c.fillRect(0, 892, VW, 6);
      if (wet) {
        c.strokeStyle = rgba("#ffffff", 0.14);
        c.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const y = 960 + i * 50 + Math.sin(t * 2 + i) * 3;
          c.beginPath(); c.moveTo(60 + i * 30, y); c.lineTo(660 - i * 24, y); c.stroke();
        }
      }
    },
  },
  room: {
    far: (e) => {
      const { c, pal, t } = e;
      c.fillStyle = mix(pal.ink, pal.sky[1], 0.18);
      c.fillRect(-80, -80, VW + 160, VH + 160);
      // a tall window with the world outside
      const wx = 140, wy = 190, ww = 440, wh = 520;
      c.save();
      c.beginPath(); c.rect(wx, wy, ww, wh); c.clip();
      const g = c.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, pal.sky[0]); g.addColorStop(0.6, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
      c.fillStyle = g;
      c.fillRect(wx, wy, ww, wh);
      glow(c, wx + ww * 0.7, wy + 110, 280, pal.light, 0.5);
      c.fillStyle = pal.light;
      c.beginPath(); c.arc(wx + ww * 0.7, wy + 110, 40, 0, 6.283); c.fill();
      c.fillStyle = mix(pal.far, pal.sky[2], 0.2);
      ridge(c, wy + 400, 60, 0.012, 2, c.fillStyle);
      if (e.weather === "rain" || e.weather === "storm") {
        c.strokeStyle = "rgba(210,225,240,0.5)";
        c.lineWidth = 1.6;
        c.beginPath();
        for (let i = 0; i < 40; i++) {
          const x = wx + ((i * 53 + t * 340) % ww);
          const y = wy + ((i * 97 + t * 520) % wh);
          c.moveTo(x, y); c.lineTo(x - 5, y + 20);
        }
        c.stroke();
      }
      c.restore();
      c.strokeStyle = mix(pal.ink, "#000000", 0.2);
      c.lineWidth = 14;
      c.strokeRect(wx, wy, ww, wh);
      c.lineWidth = 8;
      c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh * 0.5); c.lineTo(wx + ww, wy + wh * 0.5); c.stroke();
      // curtains
      c.fillStyle = mix(pal.ink, e.pal.tints[0], 0.25);
      blob(c, [[wx - 30, wy - 20], [wx + 30, wy + 200], [wx + 10, wy + wh + 40], [wx - 40, wy + wh + 40]]);
      c.fill();
      blob(c, [[wx + ww + 30, wy - 20], [wx + ww - 30, wy + 200], [wx + ww - 10, wy + wh + 40], [wx + ww + 40, wy + wh + 40]]);
      c.fill();
    },
    ground: (e) => {
      const { c, pal } = e;
      c.fillStyle = mix(pal.ground, pal.light, 0.05);
      c.fillRect(-80, 900, VW + 160, VH);
      c.strokeStyle = rgba(pal.ink, 0.5);
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-40 + i * 100, 900); c.lineTo(-300 + i * 150, VH); c.stroke(); }
      glow(c, VW * 0.5, 960, 420, pal.light, 0.16);
    },
  },
  garden: {
    far: (e) => roundTrees(e.c, rng(e.seed + 1), 740, 260, e.pal.far, 8, e.t, 0.6),
    mid: (e) => {
      const { c, pal } = e;
      c.fillStyle = pal.mid;
      c.fillRect(-80, 790, VW + 160, 300);
      // a fence of slender posts
      c.fillStyle = mix(pal.mid, pal.light, 0.08);
      for (let x = -20; x < VW + 40; x += 34) { c.fillRect(x, 750, 9, 60); }
      c.fillRect(-40, 770, VW + 80, 6);
    },
    near: (e) => {
      const { c, pal, t } = e;
      // an arch of roses
      c.strokeStyle = pal.near; c.lineWidth = 12;
      c.beginPath(); c.moveTo(430, 880); c.lineTo(430, 600); c.quadraticCurveTo(540, 500, 650, 600); c.lineTo(650, 880); c.stroke();
      c.fillStyle = mix(pal.near, e.pal.tints[0], 0.5);
      for (let i = 0; i < 22; i++) {
        const u = i / 21;
        const x = 430 + u * 220;
        const y = 600 - Math.sin(u * Math.PI) * 96 + Math.sin(t + i) * 2;
        c.beginPath(); c.arc(x + ((i * 17) % 11) - 5, y + ((i * 29) % 13) - 6, 7, 0, 6.283); c.fill();
      }
      ridge(c, 880, 26, 0.012, 7, pal.near);
    },
    ground: (e) => {
      e.c.fillStyle = e.pal.ground;
      e.c.fillRect(-80, 920, VW + 160, VH);
      ridge(e.c, 925, 16, 0.014, 6, e.pal.ground);
    },
    fore: (e) => {
      const { c, t, pal } = e;
      const r = rng(e.seed + 33);
      for (let i = 0; i < 18; i++) {
        const x = r() * VW;
        const h = 70 + r() * 110;
        const sw = Math.sin(t * 1.2 + i) * 7;
        c.strokeStyle = pal.ink; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x, 1180); c.quadraticCurveTo(x + sw * 0.4, 1180 - h * 0.5, x + sw, 1180 - h); c.stroke();
        c.fillStyle = e.pal.tints[i % e.pal.tints.length];
        for (let j = 0; j < 5; j++) { const an = (j / 5) * 6.283; c.beginPath(); c.ellipse(x + sw + Math.cos(an) * 9, 1180 - h + Math.sin(an) * 9, 8, 5, an, 0, 6.283); c.fill(); }
        c.fillStyle = pal.light; c.beginPath(); c.arc(x + sw, 1180 - h, 4, 0, 6.283); c.fill();
      }
    },
  },
  lake: {
    far: (e) => {
      ridge(e.c, 640, 130, 0.007, 3, e.pal.far, { peaky: true });
      pines(e.c, rng(e.seed + 6), 700, 150, e.pal.mid, 12, e.t, 0.5);
    },
    mid: (e) => {
      const { c, pal, t } = e;
      const g = c.createLinearGradient(0, 700, 0, 900);
      g.addColorStop(0, mix(pal.sky[2], pal.water, 0.4));
      g.addColorStop(1, pal.water);
      c.fillStyle = g;
      c.fillRect(-80, 698, VW + 160, 240);
      // mirrored light and trees
      for (let i = 0; i < 14; i++) {
        const y = 712 + i * 13;
        const w = (64 - i * 3) * (1 + Math.sin(t * 1.2 + i) * 0.2);
        c.fillStyle = rgba(pal.light, 0.3 - i * 0.018);
        c.fillRect(e.lightX - w / 2, y, w, 3);
      }
      c.strokeStyle = rgba("#ffffff", 0.12); c.lineWidth = 2;
      for (let row = 0; row < 6; row++) {
        c.beginPath();
        for (let x = -20; x <= VW + 20; x += 14) {
          const yy = 730 + row * 28 + Math.sin(x * 0.04 + t * 0.9 + row) * 2;
          if (x === -20) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
      }
    },
    near: (e) => {
      // reeds at the water's edge
      const { c, pal, t } = e;
      const r = rng(e.seed + 8);
      c.strokeStyle = pal.near; c.lineWidth = 3; c.lineCap = "round";
      c.beginPath();
      for (let i = 0; i < 40; i++) {
        const x = r() * VW;
        const sw = Math.sin(t * 1.1 + i) * 6;
        c.moveTo(x, 905); c.quadraticCurveTo(x + sw * 0.3, 850, x + sw, 800 - r() * 40);
      }
      c.stroke();
    },
    ground: (e) => {
      e.c.fillStyle = e.pal.ground;
      ridge(e.c, 930, 18, 0.011, 4, e.pal.ground);
      e.c.fillRect(-80, 950, VW + 160, VH);
    },
  },
  sky: {
    far: (e) => {
      const { c, pal } = e;
      for (let i = 0; i < 6; i++) cloud(c, ((i * 190 + e.t * 8) % (VW + 400)) - 200, 760 + (i % 3) * 30, 380, mix(pal.sky[2], "#ffffff", 0.2), 0.55);
    },
    mid: (e) => {
      const { c, pal } = e;
      for (let i = 0; i < 6; i++) cloud(c, ((i * 230 + 60 + e.t * 14) % (VW + 500)) - 250, 840 + (i % 2) * 24, 460, mix(pal.sky[1], pal.sky[2], 0.5), 0.8);
    },
    ground: (e) => {
      const { c, pal } = e;
      const g = c.createLinearGradient(0, 880, 0, VH);
      g.addColorStop(0, mix(pal.sky[2], "#ffffff", 0.25));
      g.addColorStop(1, mix(pal.sky[1], pal.ink, 0.4));
      c.fillStyle = g;
      c.fillRect(-80, 900, VW + 160, VH);
      for (let i = 0; i < 7; i++) cloud(c, ((i * 150 + e.t * 20) % (VW + 300)) - 150, 920 + (i % 3) * 40, 420, mix(pal.sky[2], "#ffffff", 0.35), 0.9);
    },
  },
  road: {
    far: (e) => {
      ridge(e.c, 700, 80, 0.006, 1, e.pal.far);
      roundTrees(e.c, rng(e.seed + 9), 730, 120, e.pal.far, 10, e.t, 0.5);
    },
    mid: (e) => ridge(e.c, 790, 40, 0.009, 3, e.pal.mid),
    ground: (e) => {
      const { c, pal } = e;
      c.fillStyle = pal.ground;
      c.fillRect(-80, 820, VW + 160, VH);
      // the road runs to the horizon
      const g = c.createLinearGradient(0, 760, 0, VH);
      g.addColorStop(0, mix(pal.mid, pal.light, 0.1));
      g.addColorStop(1, mix(pal.near, pal.ink, 0.5));
      c.fillStyle = g;
      c.beginPath(); c.moveTo(VW / 2 - 14, 770); c.lineTo(VW / 2 + 14, 770); c.lineTo(VW + 220, VH + 20); c.lineTo(-220, VH + 20); c.closePath(); c.fill();
      c.strokeStyle = rgba(pal.light, 0.3); c.lineWidth = 6;
      for (let i = 0; i < 8; i++) {
        const u = ((i + (e.t * 0.35) % 1) / 8);
        const y = 770 + (VH - 770) * u * u;
        const w = 3 + u * 22;
        c.fillStyle = rgba(pal.light, 0.35);
        c.fillRect(VW / 2 - w / 2, y, w, 8 + u * 40);
      }
      // poles along the verge
      c.strokeStyle = pal.ink; c.lineWidth = 6;
      for (const sg of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const u = i / 5;
          const x = VW / 2 + sg * (40 + u * u * 520);
          const y = 790 + u * u * 400;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 60 - u * u * 280); c.stroke();
        }
      }
    },
  },
  village: {
    far: (e) => ridge(e.c, 690, 80, 0.007, 2, e.pal.far),
    mid: (e) => {
      const { c, pal, t } = e;
      ridge(c, 800, 50, 0.01, 3, pal.mid);
      const r = rng(e.seed + 12);
      for (let i = 0; i < 4; i++) {
        const x = 50 + i * 190 + r() * 40;
        const y = 800 + (i % 2) * 18;
        c.fillStyle = pal.mid;
        c.fillRect(x - 38, y - 52, 76, 52);
        c.beginPath(); c.moveTo(x - 50, y - 50); c.lineTo(x, y - 96); c.lineTo(x + 50, y - 50); c.fill();
        c.fillStyle = rgba(pal.light, e.time === "day" ? 0.2 : 0.9 * (0.85 + Math.sin(t * 4 + i) * 0.05));
        c.fillRect(x - 24, y - 38, 14, 16);
        c.fillRect(x + 8, y - 38, 14, 16);
      }
    },
    near: (e) => roundTrees(e.c, rng(e.seed + 13), 880, 220, e.pal.near, 5, e.t, 0.8),
    ground: (e) => {
      e.c.fillStyle = e.pal.ground;
      ridge(e.c, 930, 22, 0.012, 3, e.pal.ground);
      e.c.fillRect(-80, 950, VW + 160, VH);
      // a lane
      e.c.fillStyle = rgba(e.pal.light, 0.06);
      e.c.beginPath(); e.c.moveTo(300, 930); e.c.lineTo(420, 930); e.c.lineTo(640, VH); e.c.lineTo(80, VH); e.c.closePath(); e.c.fill();
    },
    fore: (e) => grassBlades(e, 1100, 36, 80, e.pal.ink, 72),
  },
};
