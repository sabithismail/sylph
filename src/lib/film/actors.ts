// The cast: people, animals and things, drawn as layered silhouettes with a rim of light.
// Everything is drawn in local units where a grown person is 300 tall, standing on y = 0.

import { blob, glow, limb, mix, rgba, type Ctx } from "./draw";
import type { Action, Kind, Weather } from "./types";

export type Look3 = {
  ink: string;      // main silhouette colour
  rim: string;      // colour of the light catching the edge
  light: string;    // warm light colour (lanterns, windows)
  tint: string;     // this character's accent (scarf, dress, balloon)
  haze: string;
};

export type Actor = {
  c: Ctx;
  t: number;
  k: Look3;
  action: Action;
  weather: Weather;
  night: boolean;
  seed: number;
  /** draw with every colour replaced (used for the rim-light pass) */
  flat?: string;
};

const fillOf = (a: Actor, col: string) => (a.flat ?? col);

/* ----------------------------------- people ----------------------------------- */

type Pose = { armF: [number, number]; armB: [number, number]; legF: [number, number]; legB: [number, number]; lean: number; head: number; hipY: number; bob: number };

function poseFor(action: Action, t: number, wind: number): Pose {
  const s = Math.sin(t * 4.2);
  const slow = Math.sin(t * 1.3);
  const base: Pose = { armF: [0.1 + slow * 0.03, 0.12], armB: [-0.1 - slow * 0.03, 0.1], legF: [0.03, 0], legB: [-0.03, 0], lean: slow * 0.01 + wind * 0.02, head: 0, hipY: 130, bob: 0 };
  switch (action) {
    case "walk":
      return { ...base, armF: [-s * 0.55, 0.25], armB: [s * 0.55, 0.25], legF: [s * 0.5, Math.max(0, -s) * 0.7], legB: [-s * 0.5, Math.max(0, s) * 0.7], bob: Math.abs(Math.sin(t * 4.2)) * 5, lean: 0.04 };
    case "run": {
      const r = Math.sin(t * 7.5);
      return { ...base, armF: [-r * 0.9 + 0.3, 1.3], armB: [r * 0.9 + 0.3, 1.3], legF: [r * 0.9, Math.max(0, -r) * 1.2], legB: [-r * 0.9, Math.max(0, r) * 1.2], bob: Math.abs(Math.sin(t * 7.5)) * 9, lean: 0.22 };
    }
    case "sit":
      return { ...base, hipY: 60, legF: [1.45, -1.35], legB: [1.35, -1.3], armF: [0.35, 1.0], armB: [0.3, 1.05], lean: 0.02 };
    case "look_up":
      return { ...base, head: -0.42, lean: -0.03, armF: [0.15, 0.2] };
    case "reach":
      return { ...base, armF: [2.55 + slow * 0.06, 0.05], head: -0.3, lean: -0.05 };
    case "dance": {
      const d = Math.sin(t * 3);
      return { ...base, armF: [2.2 + d * 0.5, 0.3], armB: [-2.2 + d * 0.5, -0.3], legF: [d * 0.3, 0.2], legB: [-d * 0.3, 0.2], lean: d * 0.12, head: d * 0.15, bob: Math.abs(d) * 6 };
    }
    case "hold_lantern":
      return { ...base, armF: [1.15, 0.1], head: 0.05 };
    case "hold_umbrella":
      return { ...base, armF: [2.25, 0.1], head: -0.05 };
    case "hold_flower":
      return { ...base, armF: [0.75, 1.05], head: 0.12 };
    case "read":
      return { ...base, armF: [0.75, 1.5], armB: [0.65, 1.55], head: 0.4 };
    case "head_down":
      return { ...base, head: 0.5, lean: 0.12, armF: [0.18, 0.5], armB: [0.1, 0.4] };
    case "wave":
      return { ...base, armF: [2.5, 0.35 * Math.sin(t * 6)], head: -0.05 };
    case "sleep":
      return { ...base, hipY: 60, legF: [1.45, -1.35], legB: [1.35, -1.3], head: 0.5, lean: 0.14, armF: [0.35, 1.0] };
    default:
      return base;
  }
}

type Build = { h: number; shoulder: number; headR: number; dress: boolean; short: boolean; hair: "long" | "bun" | "short" | "pigtails" | "white"; scale: number };
const BUILD: Record<string, Build> = {
  girl: { h: 1, shoulder: 25, headR: 23, dress: true, short: true, hair: "long", scale: 0.86 },
  boy: { h: 1, shoulder: 28, headR: 23, dress: false, short: false, hair: "short", scale: 0.86 },
  woman: { h: 1, shoulder: 28, headR: 22, dress: true, short: false, hair: "bun", scale: 1 },
  man: { h: 1, shoulder: 35, headR: 23, dress: false, short: false, hair: "short", scale: 1.04 },
  child: { h: 1, shoulder: 22, headR: 26, dress: false, short: true, hair: "pigtails", scale: 0.6 },
  elder: { h: 1, shoulder: 31, headR: 22, dress: false, short: false, hair: "white", scale: 0.93 },
};

export function drawPerson(a: Actor, kind: string) {
  const { c, t, k } = a;
  const b = BUILD[kind] ?? BUILD.woman;
  const wind = a.weather === "wind" || a.weather === "storm" ? 1 : 0.35;
  const p = poseFor(a.action, t, wind);
  const col = fillOf(a, k.ink);
  const cloth = fillOf(a, mix(k.ink, k.tint, a.flat ? 0 : 0.5));
  const skinTone = fillOf(a, mix(k.ink, "#c78e6a", a.flat ? 0 : 0.16));
  const sit = a.action === "sit" || a.action === "sleep";
  const hipY = -p.hipY + p.bob * -1;
  const sh = b.shoulder;
  const torsoLen = kind === "child" ? 70 : 92;
  const shoulderY = hipY - torsoLen;
  const lean = p.lean + (kind === "elder" ? 0.2 : 0);

  c.save();
  c.scale(b.scale, b.scale);
  c.lineCap = "round";
  c.lineJoin = "round";

  // back leg then back arm sit behind the torso
  c.strokeStyle = col;
  const legW = kind === "child" ? 16 : 20;
  const lenT = sit ? 62 : 70;
  const legBackEnd = limb(c, -5, hipY, p.legB[0], lenT, p.legB[1], lenT, legW);
  const legFrontEnd = limb(c, 5, hipY, p.legF[0], lenT, p.legF[1], lenT, legW);
  void legBackEnd;
  // shoes
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(legFrontEnd[0] + 5, legFrontEnd[1] + 2, 12, 5, 0, 0, 6.283);
  c.fill();

  c.save();
  c.translate(0, hipY);
  c.rotate(lean);
  c.translate(0, -hipY);

  // back arm
  c.strokeStyle = skinTone;
  limb(c, -sh * 0.45, shoulderY + 6, p.armB[0], 46, p.armB[1], 44, 11);

  // torso / dress
  c.fillStyle = cloth;
  c.beginPath();
  if (b.dress) {
    const hem = b.short ? -62 : -14;
    const sway = Math.sin(t * 1.6) * 3 * wind;
    c.moveTo(-sh * 0.5, shoulderY);
    c.quadraticCurveTo(-sh * 0.7, hipY - 30, -sh * 0.55, hipY);
    c.quadraticCurveTo(-sh * 1.5 + sway, hem * 0.55, -sh * 1.65 + sway, sit ? hipY + 6 : hem);
    c.quadraticCurveTo(0, (sit ? hipY + 16 : hem) + 12, sh * 1.65 + sway, sit ? hipY + 6 : hem);
    c.quadraticCurveTo(sh * 1.5 + sway, hem * 0.55, sh * 0.55, hipY);
    c.quadraticCurveTo(sh * 0.7, hipY - 30, sh * 0.5, shoulderY);
  } else {
    const coatEnd = kind === "man" || kind === "elder" ? hipY + 44 : hipY + 12;
    c.moveTo(-sh * 0.5, shoulderY);
    c.quadraticCurveTo(-sh * 0.78, hipY - 20, -sh * 0.7, coatEnd);
    c.lineTo(sh * 0.7, coatEnd);
    c.quadraticCurveTo(sh * 0.78, hipY - 20, sh * 0.5, shoulderY);
  }
  c.closePath();
  c.fill();

  // scarf with a tail that follows the wind
  if (kind !== "child") {
    c.fillStyle = fillOf(a, k.tint);
    c.beginPath();
    c.ellipse(0, shoulderY - 2, sh * 0.5, 7, 0, 0, 6.283);
    c.fill();
    const fl = Math.sin(t * 3 + 1) * 10 * wind;
    blob(c, [[-sh * 0.3, shoulderY], [-sh * 0.9, shoulderY + 16 + fl * 0.3], [-sh * 1.7 - fl, shoulderY + 30 + fl * 0.4], [-sh * 1.0, shoulderY + 6]]);
    c.fill();
  }

  // neck and head
  c.fillStyle = skinTone;
  c.fillRect(-5, shoulderY - 16, 10, 18);
  const headY = shoulderY - 16 - b.headR + 4;
  c.save();
  c.translate(0, shoulderY - 12);
  c.rotate(p.head);
  c.translate(0, -(shoulderY - 12));
  c.fillStyle = skinTone;
  c.beginPath();
  c.arc(3, headY, b.headR, 0, 6.283);
  c.fill();

  // hair
  c.fillStyle = fillOf(a, kind === "elder" ? mix(k.ink, "#cfd2d6", a.flat ? 0 : 0.7) : k.ink);
  const flow = Math.sin(t * 2.4) * 6 * wind;
  if (b.hair === "long") {
    blob(c, [[-b.headR, headY + 4], [-b.headR - 4, headY - 14], [3, headY - b.headR - 6], [b.headR + 2, headY - 10], [b.headR - 4, headY + 8], [-b.headR - 12 - flow, headY + 70], [-b.headR + 10, headY + 76 + flow * 0.4], [-b.headR + 2, headY + 20]]);
    c.fill();
  } else if (b.hair === "bun") {
    c.beginPath();
    c.arc(3, headY - 4, b.headR + 1, Math.PI * 1.02, Math.PI * 2.05);
    c.fill();
    c.beginPath();
    c.arc(-b.headR + 4, headY - b.headR + 6, 11, 0, 6.283);
    c.fill();
  } else if (b.hair === "pigtails") {
    c.beginPath();
    c.arc(3, headY - 4, b.headR + 1, Math.PI, Math.PI * 2);
    c.fill();
    for (const sg of [-1, 1]) {
      c.beginPath();
      c.ellipse(3 + sg * (b.headR + 4), headY + 8 + flow * 0.2, 7, 14, sg * 0.2, 0, 6.283);
      c.fill();
    }
  } else {
    c.beginPath();
    c.arc(3, headY - 3, b.headR + 1, Math.PI * 1.03, Math.PI * 2);
    c.lineTo(b.headR - 2, headY - 2);
    c.quadraticCurveTo(3, headY - 12, -b.headR + 4, headY + 2);
    c.closePath();
    c.fill();
  }
  c.restore();

  // front arm and what it holds
  c.strokeStyle = skinTone;
  const hand = limb(c, sh * 0.45, shoulderY + 6, p.armF[0], 46, p.armF[1], 44, 11);
  holdItem(a, hand[0], hand[1]);
  c.restore();

  // walking stick for elders
  if (kind === "elder" && a.action !== "run") {
    c.strokeStyle = col;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(34, hipY - 30);
    c.lineTo(46, 0);
    c.stroke();
  }
  c.restore();
}

function holdItem(a: Actor, x: number, y: number) {
  const { c, t, k } = a;
  if (a.action === "hold_lantern") {
    if (!a.flat) glow(c, x, y + 20, 150, k.light, 0.75);
    c.strokeStyle = fillOf(a, k.ink);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + 8);
    c.stroke();
    c.fillStyle = fillOf(a, k.light);
    c.beginPath();
    c.roundRect(x - 9, y + 8, 18, 26, 5);
    c.fill();
    c.fillStyle = fillOf(a, k.ink);
    c.fillRect(x - 11, y + 5, 22, 4);
    c.fillRect(x - 11, y + 33, 22, 4);
  } else if (a.action === "hold_umbrella") {
    const sway = Math.sin(t * 1.5) * 0.04;
    c.save();
    c.translate(x, y);
    c.rotate(sway);
    c.strokeStyle = fillOf(a, k.ink);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 30);
    c.lineTo(0, -10);
    c.stroke();
    c.fillStyle = fillOf(a, mix(k.ink, k.tint, a.flat ? 0 : 0.7));
    c.beginPath();
    c.moveTo(-78, -8);
    c.quadraticCurveTo(-70, -66, 0, -72);
    c.quadraticCurveTo(70, -66, 78, -8);
    c.quadraticCurveTo(52, -22, 26, -8);
    c.quadraticCurveTo(0, -22, -26, -8);
    c.quadraticCurveTo(-52, -22, -78, -8);
    c.fill();
    c.restore();
  } else if (a.action === "hold_flower") {
    c.strokeStyle = fillOf(a, mix(k.ink, "#6f9b6b", a.flat ? 0 : 0.5));
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y + 8);
    c.lineTo(x + 6, y - 26);
    c.stroke();
    c.fillStyle = fillOf(a, k.tint);
    for (let i = 0; i < 5; i++) {
      const an = (i / 5) * 6.283 + t * 0.3;
      c.beginPath();
      c.ellipse(x + 6 + Math.cos(an) * 7, y - 30 + Math.sin(an) * 7, 6, 4, an, 0, 6.283);
      c.fill();
    }
  } else if (a.action === "read") {
    c.fillStyle = fillOf(a, mix(k.ink, k.light, a.flat ? 0 : 0.35));
    c.beginPath();
    c.roundRect(x - 4, y - 22, 34, 26, 3);
    c.fill();
  }
}

/* ---------------------------------- animals ----------------------------------- */

export function drawAnimal(a: Actor, kind: string) {
  const { c, t, k } = a;
  const col = fillOf(a, k.ink);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.fillStyle = col;
  c.strokeStyle = col;
  const eye = (x: number, y: number, r = 3.2) => {
    if (a.flat) return;
    c.fillStyle = k.light;
    c.beginPath();
    c.arc(x, y, r, 0, 6.283);
    c.fill();
    c.fillStyle = col;
  };

  switch (kind) {
    case "bird": {
      const perched = a.action === "perch" || a.action === "sit" || a.action === "stand";
      const flap = perched ? 0.12 * Math.sin(t * 1.1) : Math.sin(t * 8);
      c.beginPath();
      c.ellipse(0, -14, 20, 10, -0.15, 0, 6.283); // body
      c.fill();
      c.beginPath();
      c.arc(19, -22, 8, 0, 6.283); // head
      c.fill();
      c.beginPath();
      c.moveTo(26, -23); c.lineTo(36, -20); c.lineTo(26, -18); c.closePath();
      c.fill();
      c.beginPath(); // tail
      c.moveTo(-18, -14); c.lineTo(-42, -8); c.lineTo(-40, -20); c.closePath();
      c.fill();
      // wings
      c.beginPath();
      c.moveTo(-4, -18);
      c.quadraticCurveTo(-18, -18 - 50 * flap - 12, -44, -18 - 36 * flap);
      c.quadraticCurveTo(-18, -14 - 14 * flap, 8, -14);
      c.fill();
      if (perched) { c.lineWidth = 2.5; c.beginPath(); c.moveTo(-2, -5); c.lineTo(-2, 4); c.moveTo(6, -5); c.lineTo(6, 4); c.stroke(); }
      eye(22, -24, 1.8);
      break;
    }
    case "owl": {
      const turn = Math.sin(t * 0.6) * 3;
      c.beginPath();
      c.ellipse(0, -34, 24, 34, 0, 0, 6.283);
      c.fill();
      c.beginPath();
      c.moveTo(-20, -62); c.lineTo(-14, -78); c.lineTo(-6, -64);
      c.moveTo(20, -62); c.lineTo(14, -78); c.lineTo(6, -64);
      c.fill();
      c.beginPath();
      c.moveTo(-22, -30); c.quadraticCurveTo(-34, -20, -28, 2); c.lineTo(-16, -10); c.closePath();
      c.moveTo(22, -30); c.quadraticCurveTo(34, -20, 28, 2); c.lineTo(16, -10); c.closePath();
      c.fill();
      eye(-9 + turn, -48, 5.5);
      eye(9 + turn, -48, 5.5);
      c.fillStyle = col;
      c.beginPath(); c.arc(-9 + turn, -48, 2, 0, 6.283); c.arc(9 + turn, -48, 2, 0, 6.283); c.fill();
      c.beginPath(); c.moveTo(-3 + turn, -42); c.lineTo(3 + turn, -42); c.lineTo(turn, -35); c.closePath(); c.fill();
      break;
    }
    case "cat": {
      const tail = Math.sin(t * 1.8) * 14;
      c.beginPath();
      c.ellipse(0, -26, 22, 28, 0, 0, 6.283); // body (sitting)
      c.fill();
      c.beginPath();
      c.arc(2, -62, 15, 0, 6.283);
      c.fill();
      c.beginPath();
      c.moveTo(-11, -70); c.lineTo(-9, -88); c.lineTo(0, -75);
      c.moveTo(14, -70); c.lineTo(12, -88); c.lineTo(3, -75);
      c.fill();
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(-18, -8);
      c.bezierCurveTo(-48, -8, -52 + tail, -40, -40 + tail, -58);
      c.stroke();
      eye(-3, -64, 2.6);
      eye(8, -64, 2.6);
      break;
    }
    case "dog": {
      const walking = a.action === "walk" || a.action === "run";
      const s = walking ? Math.sin(t * (a.action === "run" ? 9 : 5)) : 0;
      c.beginPath();
      c.ellipse(0, -48, 36, 18, 0, 0, 6.283);
      c.fill();
      c.beginPath();
      c.ellipse(36, -66, 15, 13, 0.2, 0, 6.283);
      c.fill();
      c.beginPath();
      c.moveTo(44, -62); c.lineTo(62, -58); c.lineTo(46, -52); c.closePath();
      c.fill();
      c.beginPath(); // ear
      c.ellipse(30, -72, 6, 13, -0.4 + Math.sin(t * 3) * 0.05, 0, 6.283);
      c.fill();
      c.lineWidth = 8;
      for (const [x, ph] of [[-24, 0], [-14, Math.PI], [20, Math.PI], [30, 0]] as const) {
        c.beginPath();
        c.moveTo(x, -40);
        c.lineTo(x + s * (ph ? -10 : 10), -2);
        c.stroke();
      }
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-34, -52);
      c.quadraticCurveTo(-54, -66 + Math.sin(t * 9) * 5, -50, -84 + Math.sin(t * 9) * 6);
      c.stroke();
      eye(40, -68, 2.2);
      break;
    }
    case "fish": {
      const w = Math.sin(t * 5);
      c.beginPath();
      c.moveTo(34, 0);
      c.quadraticCurveTo(10, -20, -22, -4 + w * 3);
      c.quadraticCurveTo(10, 20, 34, 0);
      c.fill();
      c.beginPath();
      c.moveTo(-18, -2 + w * 3); c.lineTo(-44, -18 + w * 8); c.lineTo(-40, 12 + w * 8); c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(4, -12); c.quadraticCurveTo(10, -24, 20, -12); c.fill();
      eye(24, -3, 2.4);
      break;
    }
    case "butterfly": {
      const f = Math.abs(Math.sin(t * 7));
      c.fillStyle = a.flat ?? mix(k.tint, "#ffffff", 0.15);
      for (const sg of [-1, 1]) {
        c.beginPath();
        c.ellipse(sg * 12 * f, -8, 14 * f + 2, 11, sg * 0.5, 0, 6.283);
        c.fill();
        c.beginPath();
        c.ellipse(sg * 9 * f, 6, 9 * f + 1, 8, -sg * 0.4, 0, 6.283);
        c.fill();
      }
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(0, -1, 2.4, 12, 0, 0, 6.283);
      c.fill();
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, -12); c.lineTo(-5, -22); c.moveTo(0, -12); c.lineTo(5, -22);
      c.stroke();
      break;
    }
    case "deer": {
      const head = Math.sin(t * 0.7) * 0.06;
      c.beginPath();
      c.ellipse(0, -118, 40, 22, 0, 0, 6.283);
      c.fill();
      c.lineWidth = 7;
      for (const x of [-30, -20, 22, 32]) {
        c.beginPath();
        c.moveTo(x, -108);
        c.lineTo(x + (x > 0 ? 3 : -3), -4);
        c.stroke();
      }
      c.save();
      c.translate(34, -132);
      c.rotate(head - 0.1);
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(14, -44);
      c.stroke();
      c.beginPath();
      c.ellipse(20, -52, 15, 9, -0.5, 0, 6.283);
      c.fill();
      c.lineWidth = 3;
      for (const sg of [0, 1]) {
        c.beginPath();
        c.moveTo(12 + sg * 4, -58); c.lineTo(8 + sg * 12, -92); c.lineTo(sg ? 26 : -2, -112);
        c.moveTo(8 + sg * 12, -92); c.lineTo(sg ? 4 : 22, -100);
        c.stroke();
      }
      c.restore();
      break;
    }
    case "fox": {
      const tail = Math.sin(t * 1.6) * 6;
      c.beginPath();
      c.ellipse(0, -30, 30, 16, 0, 0, 6.283);
      c.fill();
      c.beginPath();
      c.ellipse(34, -44, 13, 11, 0.2, 0, 6.283);
      c.fill();
      c.beginPath();
      c.moveTo(42, -44); c.lineTo(62, -38); c.lineTo(44, -36); c.closePath();
      c.moveTo(28, -52); c.lineTo(28, -70); c.lineTo(38, -54);
      c.moveTo(38, -53); c.lineTo(44, -69); c.lineTo(46, -52);
      c.fill();
      c.lineWidth = 6;
      for (const x of [-20, -10, 18, 28]) { c.beginPath(); c.moveTo(x, -24); c.lineTo(x, -2); c.stroke(); }
      blob(c, [[-26, -34], [-64, -44 + tail], [-86, -26 + tail], [-58, -20], [-28, -24]]);
      c.fill();
      eye(40, -46, 2);
      break;
    }
    case "rabbit": {
      const tw = Math.sin(t * 2) * 0.08;
      c.beginPath();
      c.ellipse(0, -22, 24, 22, 0, 0, 6.283);
      c.fill();
      c.beginPath();
      c.arc(22, -42, 13, 0, 6.283);
      c.fill();
      c.save();
      c.translate(20, -52);
      for (const sg of [-1, 1]) {
        c.beginPath();
        c.ellipse(sg * 5, -20, 5, 22, sg * 0.2 + tw, 0, 6.283);
        c.fill();
      }
      c.restore();
      c.beginPath(); c.arc(-24, -22, 8, 0, 6.283); c.fill();
      eye(28, -44, 2);
      break;
    }
  }
}

/* ----------------------------------- things ------------------------------------ */

export function drawThing(a: Actor, kind: string, w: { x: number; y: number }) {
  void w;
  const { c, t, k } = a;
  const col = fillOf(a, k.ink);
  const wind = a.weather === "wind" || a.weather === "storm" ? 1 : 0.4;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.fillStyle = col;
  c.strokeStyle = col;
  const sway = Math.sin(t * 0.9) * 5 * wind;

  switch (kind) {
    case "tree":
    case "cherry_tree": {
      const cherry = kind === "cherry_tree";
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-8, -100, sway * 0.2, -190);
      c.stroke();
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(-2, -110); c.quadraticCurveTo(-40, -150, -64 + sway * 0.3, -176);
      c.moveTo(0, -130); c.quadraticCurveTo(40, -160, 70 + sway * 0.3, -190);
      c.stroke();
      const canopy = cherry ? fillOf(a, mix(k.ink, "#f2a7bd", a.flat ? 0 : 0.7)) : col;
      c.fillStyle = canopy;
      const bl: [number, number, number][] = [[0, -230, 74], [-60, -196, 52], [62, -208, 56], [-24, -268, 50], [30, -262, 46]];
      for (const [x, y, r] of bl) {
        c.beginPath();
        c.arc(x + sway * 0.6, y, r, 0, 6.283);
        c.fill();
      }
      if (cherry && !a.flat) {
        c.fillStyle = "rgba(255, 220, 232, 0.6)";
        for (let i = 0; i < 16; i++) {
          const an = i * 2.4;
          c.beginPath();
          c.arc(Math.cos(an) * 64 + sway * 0.6, -230 + Math.sin(an) * 40 - (i % 3) * 12, 5, 0, 6.283);
          c.fill();
        }
      }
      break;
    }
    case "house": {
      c.beginPath();
      c.rect(-70, -100, 140, 100);
      c.fill();
      c.beginPath();
      c.moveTo(-92, -98); c.lineTo(0, -178); c.lineTo(92, -98);
      c.closePath();
      c.fill();
      c.fillRect(34, -168, 18, 46);
      if (!a.flat) {
        // smoke
        for (let i = 0; i < 5; i++) {
          const u = (t * 0.25 + i / 5) % 1;
          c.fillStyle = rgba(k.haze, 0.35 * (1 - u));
          c.beginPath();
          c.arc(43 + Math.sin(u * 5 + i) * 12 + u * 16, -176 - u * 90, 8 + u * 16, 0, 6.283);
          c.fill();
        }
        const lit = a.night || true;
        if (lit) {
          const fl = 0.85 + Math.sin(t * 5 + 1) * 0.07;
          glow(c, -28, -62, 90, k.light, 0.5 * fl);
          c.fillStyle = k.light;
          c.fillRect(-44, -78, 32, 30);
          c.fillRect(14, -78, 32, 30);
          c.fillStyle = col;
          c.fillRect(-29, -78, 3, 30);
          c.fillRect(-44, -64, 32, 3);
          c.fillRect(29, -78, 3, 30);
          c.fillRect(14, -64, 32, 3);
        }
      }
      break;
    }
    case "lantern": {
      if (!a.flat) glow(c, 0, -34, 170, k.light, 0.8 * (0.9 + Math.sin(t * 6) * 0.06));
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-12, -62); c.quadraticCurveTo(0, -84, 12, -62);
      c.stroke();
      c.fillStyle = col;
      c.fillRect(-16, -64, 32, 6);
      c.fillRect(-16, -8, 32, 8);
      c.fillStyle = fillOf(a, k.light);
      c.beginPath();
      c.roundRect(-13, -58, 26, 50, 6);
      c.fill();
      break;
    }
    case "candle": {
      const fl = Math.sin(t * 9) * 0.8 + Math.sin(t * 13) * 0.5;
      if (!a.flat) glow(c, 0, -54, 150, k.light, 0.85);
      c.fillStyle = fillOf(a, mix(k.ink, "#e8dcc0", a.flat ? 0 : 0.8));
      c.beginPath();
      c.roundRect(-9, -44, 18, 44, 3);
      c.fill();
      c.fillStyle = fillOf(a, k.light);
      c.beginPath();
      c.moveTo(0, -80 + fl); c.quadraticCurveTo(10, -60, 0, -48); c.quadraticCurveTo(-10, -60, 0, -80 + fl);
      c.fill();
      break;
    }
    case "boat": {
      const bob = Math.sin(t * 1.4) * 4;
      const tilt = Math.sin(t * 1.1) * 0.04;
      c.save();
      c.translate(0, bob);
      c.rotate(tilt);
      c.beginPath();
      c.moveTo(-70, -22); c.quadraticCurveTo(-50, 4, 0, 4); c.quadraticCurveTo(50, 4, 78, -26); c.closePath();
      c.fill();
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -150); c.stroke();
      c.fillStyle = fillOf(a, mix(k.ink, k.tint, a.flat ? 0 : 0.35));
      c.beginPath();
      c.moveTo(4, -146); c.quadraticCurveTo(52, -90, 56, -34); c.lineTo(4, -34); c.closePath();
      c.fill();
      if (!a.flat) glow(c, -50, -34, 70, k.light, 0.6);
      c.restore();
      break;
    }
    case "lamppost": {
      c.lineWidth = 8;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -230); c.stroke();
      c.fillRect(-14, -8, 28, 8);
      c.beginPath();
      c.moveTo(-18, -232); c.lineTo(18, -232); c.lineTo(10, -258); c.lineTo(-10, -258); c.closePath();
      c.fill();
      if (!a.flat) {
        glow(c, 0, -240, 260, k.light, a.night ? 0.8 : 0.35);
        c.fillStyle = k.light;
        c.fillRect(-9, -246, 18, 14);
      }
      break;
    }
    case "bench": {
      c.fillRect(-60, -50, 120, 9);
      c.fillRect(-60, -98, 120, 8);
      c.fillRect(-56, -92, 6, 44);
      c.fillRect(50, -92, 6, 44);
      c.lineWidth = 7;
      c.beginPath(); c.moveTo(-50, -45); c.lineTo(-54, 0); c.moveTo(50, -45); c.lineTo(54, 0); c.stroke();
      break;
    }
    case "balloon": {
      const y = -330 + Math.sin(t * 1.2) * 12;
      const x = Math.sin(t * 0.8) * 10;
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y + 52); c.quadraticCurveTo(x + 14, y + 140, 0, 0); c.stroke();
      c.fillStyle = fillOf(a, k.tint);
      c.beginPath();
      c.ellipse(x, y, 34, 44, 0, 0, 6.283);
      c.fill();
      c.beginPath(); c.moveTo(x - 5, y + 44); c.lineTo(x + 5, y + 44); c.lineTo(x, y + 52); c.fill();
      break;
    }
    case "kite": {
      const y = -520 + Math.sin(t * 0.9) * 16;
      const x = 60 + Math.sin(t * 0.6) * 22;
      const r = Math.sin(t * 1.1) * 0.12;
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * 0.2, y * 0.5, x, y + 34); c.stroke();
      c.save();
      c.translate(x, y);
      c.rotate(r);
      c.fillStyle = fillOf(a, k.tint);
      c.beginPath(); c.moveTo(0, -40); c.lineTo(28, 0); c.lineTo(0, 38); c.lineTo(-28, 0); c.closePath(); c.fill();
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 38);
      for (let i = 1; i <= 5; i++) c.quadraticCurveTo(Math.sin(t * 3 + i) * 10, 38 + i * 14 - 7, 0, 38 + i * 14);
      c.stroke();
      c.restore();
      break;
    }
    case "book": {
      const y = -190 + Math.sin(t * 1.1) * 10;
      if (!a.flat) glow(c, 0, y, 150, k.light, 0.5);
      c.fillStyle = fillOf(a, mix(k.ink, k.light, a.flat ? 0 : 0.55));
      for (const sg of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, y + 8);
        c.quadraticCurveTo(sg * 20, y - 6 + Math.sin(t * 3) * 3, sg * 50, y - 2);
        c.lineTo(sg * 50, y + 30);
        c.quadraticCurveTo(sg * 20, y + 24, 0, y + 38);
        c.closePath();
        c.fill();
      }
      break;
    }
    case "letter": {
      const y = -230 + Math.sin(t * 1.3) * 12;
      c.save();
      c.translate(Math.sin(t * 0.8) * 14, y);
      c.rotate(Math.sin(t * 0.7) * 0.18);
      c.fillStyle = fillOf(a, mix(k.ink, "#f1e8d2", a.flat ? 0 : 0.85));
      c.fillRect(-32, -22, 64, 44);
      c.strokeStyle = fillOf(a, mix(k.ink, k.tint, a.flat ? 0 : 0.6));
      c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-32, -22); c.lineTo(0, 4); c.lineTo(32, -22); c.stroke();
      c.restore();
      break;
    }
    case "heart": {
      const y = -250 + Math.sin(t * 1.2) * 12;
      const s = 1 + Math.sin(t * 2.4) * 0.07;
      if (!a.flat) glow(c, 0, y, 160, k.tint, 0.4);
      c.save();
      c.translate(0, y);
      c.scale(s, s);
      c.fillStyle = fillOf(a, k.tint);
      c.beginPath();
      c.moveTo(0, 22);
      c.bezierCurveTo(-46, -8, -30, -40, 0, -18);
      c.bezierCurveTo(30, -40, 46, -8, 0, 22);
      c.fill();
      c.restore();
      break;
    }
    case "bicycle": {
      const spin = t * 2.2;
      c.lineWidth = 5;
      for (const x of [-46, 46]) {
        c.beginPath(); c.arc(x, -34, 34, 0, 6.283); c.stroke();
        c.lineWidth = 1.6;
        for (let i = 0; i < 6; i++) {
          const an = spin + (i * Math.PI) / 3;
          c.beginPath(); c.moveTo(x, -34); c.lineTo(x + Math.cos(an) * 34, -34 + Math.sin(an) * 34); c.stroke();
        }
        c.lineWidth = 5;
      }
      c.beginPath();
      c.moveTo(-46, -34); c.lineTo(-10, -78); c.lineTo(34, -78); c.lineTo(46, -34);
      c.moveTo(-10, -78); c.lineTo(8, -34); c.lineTo(-46, -34);
      c.moveTo(34, -78); c.lineTo(30, -104); c.lineTo(46, -108);
      c.moveTo(-14, -84); c.lineTo(-4, -84);
      c.stroke();
      break;
    }
    case "swing": {
      const an = Math.sin(t * 1.5) * 0.35;
      c.lineWidth = 8;
      c.beginPath(); c.moveTo(-70, 0); c.lineTo(-34, -240); c.lineTo(34, -240); c.lineTo(70, 0); c.stroke();
      c.save();
      c.translate(0, -240);
      c.rotate(an);
      c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-18, 0); c.lineTo(-18, 170); c.moveTo(18, 0); c.lineTo(18, 170); c.stroke();
      c.fillRect(-24, 168, 48, 8);
      c.restore();
      break;
    }
    case "flowers": {
      for (let i = -3; i <= 3; i++) {
        const h = 60 + ((i * 37) % 5 + 5) * 7;
        const sw = Math.sin(t * 1.2 + i) * 6 * (0.6 + wind);
        c.lineWidth = 3;
        c.strokeStyle = fillOf(a, mix(k.ink, "#5f8f5a", a.flat ? 0 : 0.4));
        c.beginPath(); c.moveTo(i * 17, 0); c.quadraticCurveTo(i * 17 + sw * 0.4, -h * 0.5, i * 17 + sw, -h); c.stroke();
        c.fillStyle = fillOf(a, i % 2 ? k.tint : mix(k.tint, "#fff0b0", 0.5));
        for (let j = 0; j < 5; j++) {
          const an = (j / 5) * 6.283;
          c.beginPath(); c.ellipse(i * 17 + sw + Math.cos(an) * 8, -h + Math.sin(an) * 8, 7, 4.5, an, 0, 6.283); c.fill();
        }
        c.fillStyle = fillOf(a, k.light);
        c.beginPath(); c.arc(i * 17 + sw, -h, 4, 0, 6.283); c.fill();
      }
      break;
    }
    case "umbrella": {
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -120); c.stroke();
      c.fillStyle = fillOf(a, mix(k.ink, k.tint, a.flat ? 0 : 0.8));
      c.beginPath();
      c.moveTo(-84, -118); c.quadraticCurveTo(-74, -190, 0, -198); c.quadraticCurveTo(74, -190, 84, -118);
      c.quadraticCurveTo(56, -134, 28, -118); c.quadraticCurveTo(0, -134, -28, -118); c.quadraticCurveTo(-56, -134, -84, -118);
      c.fill();
      break;
    }
    case "star": {
      const y = -640 + Math.sin(t * 1.1) * 10;
      const tw = 0.75 + Math.sin(t * 3) * 0.25;
      glow(c, 0, y, 150 * tw, k.light, 0.7);
      c.fillStyle = a.flat ?? k.light;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 9 : 26 * tw;
        const an = (i / 8) * 6.283 - Math.PI / 2;
        c.lineTo(Math.cos(an) * r, y + Math.sin(an) * r);
      }
      c.closePath();
      c.fill();
      break;
    }
  }
}

/** Where on screen a kind lives vertically when it doesn't stand on the ground (relative to its depth line). */
export const FLOATS: Partial<Record<Kind, number>> = { bird: 480, butterfly: 190 };
