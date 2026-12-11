"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cleanStoryboard, hash, lyricLines } from "@/lib/film/analyze";
import { scheduleScore } from "@/lib/film/music";
import { buildFilm, drawFilm, drawKeyArt } from "@/lib/film/render";
import type { Storyboard } from "@/lib/film/types";
import { FilmIcon } from "./Icons";

/** The picture that came with a post. Viewers redraw it from the small scene saved with the post, and can watch the film. */
export default function PostPicture({ scene, body, title, kind, id }: { scene: unknown; body: string; title?: string; kind: "poem" | "story" | "quote"; id: string }) {
  const lyrics = useMemo(() => lyricLines(body, kind), [body, kind]);
  const board = useMemo<Storyboard | null>(() => cleanStoryboard(scene, lyrics.length), [scene, lyrics.length]);
  const seed = useMemo(() => hash(body), [body]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    io.observe(cv);
    return () => io.disconnect();
  }, []);

  useEffect(() => () => stopRef.current?.(), []);

  // the still, gently moving picture (only while it is on screen)
  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx || !board || !visible || playing) return;
    cv.width = 360;
    cv.height = 640;
    let alive = true;
    let raf = 0;
    const still =
      document.documentElement.getAttribute("data-calm") === "1" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try { await document.fonts.load('600 30px "Caveat"'); } catch { /* system font */ }
      if (!alive) return;
      const t0 = performance.now();
      const frame = (now: number) => {
        if (!alive) return;
        drawKeyArt(ctx, board, seed, 3 + (now - t0) / 1000, false);
        if (!still) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [board, seed, visible, playing]);

  if (!board) return null;

  async function play() {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx || !board) return;
    try {
      await Promise.all([document.fonts.load('600 40px "Caveat"'), document.fonts.load('700 40px "Dancing Script"')]);
    } catch { /* system fonts */ }
    const film = buildFilm(board, lyrics, title, kind, seed);
    setPlaying(true);
    await new Promise((r) => setTimeout(r, 40));
    cv.width = 540;
    cv.height = 960;
    let ac: AudioContext | null = null;
    let stopScore: (() => void) | null = null;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new AC();
      await ac.resume();
      const out = ac.createGain();
      out.gain.value = 0.7;
      out.connect(ac.destination);
      stopScore = scheduleScore(ac, out, film, ac.currentTime + 0.2);
    } catch { /* plays silently */ }
    const start = performance.now() + 200;
    let raf = 0;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      stopScore?.();
      setTimeout(() => ac?.close().catch(() => {}), 300);
      stopRef.current = null;
      setPlaying(false);
    };
    stopRef.current = end;
    const frame = (now: number) => {
      const T = (now - start) / 1000;
      if (T >= 0) drawFilm(ctx, film, Math.min(T, film.total));
      if (T > film.total + 0.2) return end();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  return (
    <div className="relative mx-auto w-full max-w-[320px]" data-post-picture={id}>
      <canvas
        ref={canvas}
        role="img"
        aria-label="An illustration imagined from this piece"
        className="w-full rounded-2xl border border-stone"
        style={{ aspectRatio: "9 / 16" }}
      />
      <button
        type="button"
        onClick={() => (playing ? stopRef.current?.() : void play())}
        className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-glow bg-night/80 px-4 py-2 text-sm font-semibold text-glow backdrop-blur-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
      >
        <FilmIcon size={16} /> {playing ? "Stop" : "Watch the film"}
      </button>
    </div>
  );
}
