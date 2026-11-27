"use client";

import { useEffect, useRef, useState } from "react";
import { WaveIcon } from "./Icons";

type Kind = "rain" | "wind" | "crickets";
const KINDS: { id: Kind; label: string }[] = [
  { id: "rain", label: "Rain" },
  { id: "wind", label: "Wind" },
  { id: "crickets", label: "Crickets" },
];

function noiseBuffer(ctx: AudioContext, brown: boolean): AudioBuffer {
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

/** Calm background sounds made in the browser (no files, no cost). */
export default function AmbientSound() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const [vol, setVol] = useState(0.5);
  const ctx = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const timers = useRef<number[]>([]);

  function teardown(fast = false) {
    timers.current.forEach((t) => clearInterval(t));
    timers.current = [];
    const c = ctx.current;
    const m = master.current;
    ctx.current = null;
    master.current = null;
    if (!c || !m) return;
    if (fast) return void c.close().catch(() => undefined);
    m.gain.setTargetAtTime(0, c.currentTime, 0.12);
    window.setTimeout(() => c.close().catch(() => undefined), 700);
  }

  useEffect(() => () => teardown(true), []);

  function start(k: Kind) {
    teardown(true);
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const c = new Ctor();
    const m = c.createGain();
    m.gain.value = 0;
    m.connect(c.destination);
    ctx.current = c;
    master.current = m;

    const loop = (brown: boolean) => {
      const s = c.createBufferSource();
      s.buffer = noiseBuffer(c, brown);
      s.loop = true;
      s.start();
      return s;
    };
    const blip = (freq: number, gain: number, dur: number, at = 0) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, c.currentTime + at);
      g.gain.linearRampToValueAtTime(gain, c.currentTime + at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
      o.connect(g).connect(m);
      o.start(c.currentTime + at);
      o.stop(c.currentTime + at + dur + 0.02);
    };

    if (k === "rain") {
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 800;
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 9000;
      const g = c.createGain();
      g.gain.value = 0.3;
      loop(false).connect(hp).connect(lp).connect(g).connect(m);
      timers.current.push(window.setInterval(() => blip(1400 + Math.random() * 2200, 0.035, 0.07), 170));
    } else if (k === "wind") {
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 520;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.09;
      const depth = c.createGain();
      depth.gain.value = 260;
      lfo.connect(depth).connect(lp.frequency);
      lfo.start();
      const g = c.createGain();
      g.gain.value = 1.1;
      loop(true).connect(lp).connect(g).connect(m);
    } else {
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 400;
      const g = c.createGain();
      g.gain.value = 0.25;
      loop(true).connect(lp).connect(g).connect(m);
      const chirp = (base: number) => {
        const n = 3 + Math.floor(Math.random() * 2);
        const off = Math.random() * 0.5;
        for (let i = 0; i < n; i++) blip(base, 0.022, 0.035, off + i * 0.07);
      };
      timers.current.push(window.setInterval(() => chirp(4300 + Math.random() * 100), 1000));
      timers.current.push(window.setInterval(() => chirp(4750 + Math.random() * 120), 1350));
    }
    m.gain.setTargetAtTime(vol, c.currentTime, 0.4);
    setKind(k);
  }

  function stop() {
    teardown();
    setKind(null);
  }

  function changeVol(v: number) {
    setVol(v);
    if (ctx.current && master.current) master.current.gain.setTargetAtTime(v, ctx.current.currentTime, 0.05);
  }

  const chip = (on: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${on ? "border-moss bg-moss text-[#f1f3e8]" : "border-stone text-mist"}`;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`inline-flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${kind ? "border-glow bg-moss" : "border-stone"}`}
      >
        <WaveIcon size={17} />
        {kind ? `Sound: ${KINDS.find((x) => x.id === kind)?.label}` : "Calm sounds"}
      </button>
      {open && (
        <div className="flex flex-col gap-2 rounded-2xl border border-stone bg-deep p-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Background sound">
            {KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => (kind === k.id ? stop() : start(k.id))} className={chip(kind === k.id)}>
                {k.label}
              </button>
            ))}
            {kind && (
              <button type="button" onClick={stop} className={chip(false)}>
                Off
              </button>
            )}
          </div>
          <label className="flex items-center gap-3 text-sm text-mist">
            Volume
            <input type="range" min={0.05} max={1} step={0.05} value={vol} onChange={(e) => changeVol(Number(e.target.value))} className="w-40 accent-[#6b7f67]" aria-label="Volume" />
          </label>
        </div>
      )}
    </div>
  );
}
