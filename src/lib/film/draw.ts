// Small drawing helpers shared by the places, the cast and the renderer.

export const VW = 720;
export const VH = 1280;

export type Ctx = CanvasRenderingContext2D;

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

/** Blend colour a toward colour b by t (0..1). */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function glow(c: Ctx, x: number, y: number, r: number, color: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.45, rgba(color, a * 0.35));
  g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A soft ridge of hills or mountains filled down to the bottom. `peaky` makes it jagged. */
export function ridge(
  c: Ctx, base: number, amp: number, freq: number, phase: number, fill: string | CanvasGradient,
  opts: { peaky?: boolean; shift?: number; seed?: number } = {},
) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-60, VH + 40);
  const sh = opts.shift ?? 0;
  for (let x = -60; x <= VW + 60; x += 10) {
    const u = (x + sh) * freq + phase;
    let y = Math.sin(u) * 0.55 + Math.sin(u * 2.3 + 1.7) * 0.3 + Math.sin(u * 0.45 + 4) * 0.5;
    if (opts.peaky) y = -Math.abs(Math.sin(u * 0.8)) * 1.1 + Math.sin(u * 2.9 + 2) * 0.22;
    c.lineTo(x, base - y * amp);
  }
  c.lineTo(VW + 60, VH + 40);
  c.closePath();
  c.fill();
}

export function cloud(c: Ctx, x: number, y: number, w: number, color: string, a: number) {
  c.fillStyle = rgba(color, a);
  const h = w * 0.22;
  c.beginPath();
  for (const [dx, dy, rx, ry] of [[0, 0, w * 0.5, h], [-w * 0.28, h * 0.15, w * 0.3, h * 0.8], [w * 0.3, h * 0.1, w * 0.32, h * 0.85], [w * 0.05, -h * 0.55, w * 0.28, h * 0.9]]) {
    c.moveTo(x + dx + rx, y + dy);
    c.ellipse(x + dx, y + dy, rx, ry, 0, 0, 6.283);
  }
  c.fill();
}

/** Two-segment limb drawn as a rounded stroke. Angles are from straight down, positive = forward. */
export function limb(c: Ctx, x: number, y: number, a1: number, l1: number, a2: number, l2: number, w: number): [number, number] {
  const mx = x + Math.sin(a1) * l1;
  const my = y + Math.cos(a1) * l1;
  const ex = mx + Math.sin(a1 + a2) * l2;
  const ey = my + Math.cos(a1 + a2) * l2;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(mx, my);
  c.lineTo(ex, ey);
  c.stroke();
  return [ex, ey];
}

export function blob(c: Ctx, pts: [number, number][], close = true) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
  if (close) c.closePath();
}
