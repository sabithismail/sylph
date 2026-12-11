"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authedPost } from "@/lib/api";
import { cleanStoryboard, hash, localStoryboard, lyricLines } from "@/lib/film/analyze";
import { scheduleScore } from "@/lib/film/music";
import { buildFilm, drawFilm, drawKeyArt } from "@/lib/film/render";
import type { Kind, Storyboard } from "@/lib/film/types";
import { FilmIcon, PictureIcon } from "./Icons";
import Loader from "./Loader";

const btnPrimary =
  "inline-flex items-center gap-2 rounded-full bg-moss px-6 py-3 text-base font-semibold text-[#f1f3e8] transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";
const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-stone px-5 py-3 text-base text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50";
const chip = (on: boolean) =>
  `rounded-full border px-4 py-2 text-sm transition-colors ${on ? "border-glow bg-moss text-[#f1f3e8]" : "border-stone text-sage line-through hover:border-sage"}`;

const cache = new Map<string, Storyboard>();
const pretty = (k: string) => k.replace("_", " ").replace("lamppost", "lamp post");

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const list = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

/** Take the chosen kinds out of the storyboard (keeping at least something on screen). */
function without(board: Storyboard, hidden: Set<Kind>): Storyboard {
  if (!hidden.size) return board;
  const strip = <T extends { subjects: { kind: Kind }[] }>(l: T): T => {
    const subjects = l.subjects.filter((s) => !hidden.has(s.kind));
    return { ...l, subjects: subjects.length ? subjects : l.subjects.slice(0, 1).map((s) => ({ ...s, kind: "tree" as Kind, action: "stand" as const })) };
  };
  return { ...board, key: strip(board.key), shots: board.shots.map(strip) };
}

/** After a piece is written: Sylph imagines it, paints one picture, and can cut a short film with the words and music. */
export default function PoemPicture({ title, text, kind, onScene }: { title?: string; text: string; kind: "poem" | "story" | "quote"; onScene?: (b: Storyboard | null) => void }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"idle" | "imagining" | "ready">("idle");
  const [board, setBoard] = useState<Storyboard | null>(null);
  const [hidden, setHidden] = useState<Set<Kind>>(new Set());
  const [variant, setVariant] = useState(0);
  const [recording, setRecording] = useState(false);
  const [pct, setPct] = useState(0);
  const [video, setVideo] = useState<{ url: string; ext: string; blob: Blob } | null>(null);
  const [note, setNote] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [canRecord, setCanRecord] = useState(false);

  const lyrics = useMemo(() => lyricLines(text, kind), [text, kind]);
  const seed = useMemo(() => hash(text) + variant * 7919, [text, variant]);
  const shown = useMemo(() => (board ? without(board, hidden) : null), [board, hidden]);
  const cast = useMemo(() => {
    if (!board) return [] as Kind[];
    const all = [...board.key.subjects, ...board.shots.flatMap((s) => s.subjects)].map((s) => s.kind);
    return [...new Set(all)];
  }, [board]);

  useEffect(() => { onScene?.(shown); }, [shown, onScene]);
  useEffect(() => setCanRecord(!!pickMime() && "captureStream" in HTMLCanvasElement.prototype), []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  /* ---- imagine ---- */
  const imagine = useCallback(async (v: number) => {
    const key = `${kind}|${v}|${text}`;
    setPhase("imagining");
    setNote("");
    setHidden(new Set());
    const cached = cache.get(key);
    if (cached) { setBoard(cached); setPhase("ready"); return; }
    let result: Storyboard | null = null;
    let why = "";
    try {
      const res = await authedPost("/api/imagine", { text, kind, title, variant: v });
      const data = (await res.json().catch(() => ({}))) as { storyboard?: unknown; error?: string; local?: boolean };
      if (data.storyboard) result = cleanStoryboard(data.storyboard, lyrics.length) ? (data.storyboard as Storyboard) : null;
      if (!result && data.error) why = data.error;
    } catch {
      /* use our own reading below */
    }
    if (!result) {
      result = localStoryboard(lyrics, text);
      setNote(why || "Sylph drew this from its own reading of your words.");
    }
    cache.set(key, result);
    setBoard(result);
    setPhase("ready");
  }, [kind, text, title, lyrics]);

  useEffect(() => {
    if (open && phase === "idle") void imagine(0);
  }, [open, phase, imagine]);

  /* ---- the live picture ---- */
  useEffect(() => {
    if (!open || phase !== "ready" || !shown || recording) return;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    cv.width = 540;
    cv.height = 960;
    let alive = true;
    let raf = 0;
    const still =
      document.documentElement.getAttribute("data-calm") === "1" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try {
        await Promise.all([document.fonts.load('600 40px "Caveat"'), document.fonts.load('700 40px "Dancing Script"')]);
      } catch { /* system script font */ }
      if (!alive) return;
      const t0 = performance.now();
      const frame = (now: number) => {
        if (!alive) return;
        drawKeyArt(ctx, shown, seed, 3 + (now - t0) / 1000, false);
        if (!still) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [open, phase, shown, seed, recording]);

  /* ---- save the picture ---- */
  const savePicture = useCallback((share = false) => {
    if (!shown) return;
    const cv = document.createElement("canvas");
    cv.width = 1080;
    cv.height = 1920;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    drawKeyArt(ctx, shown, seed, 5, true);
    cv.toBlob((b) => {
      if (!b) return setNote("Couldn't save the picture. Try again.");
      if (share) {
        const file = new File([b], "sylph-picture.png", { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title: title ?? "Made with Sylph" }).catch(() => {}); return; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "sylph-picture.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  }, [shown, seed, title]);

  /* ---- cut the film ---- */
  async function makeVideo() {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    const mime = pickMime();
    if (!cv || !ctx || !shown || !mime || recording) return;
    setNote("");
    setVideo(null);
    try {
      await Promise.all([document.fonts.load('600 40px "Caveat"'), document.fonts.load('700 40px "Dancing Script"')]);
    } catch { /* fall back */ }
    const film = buildFilm(shown, lyrics, title, kind, seed);
    setRecording(true);
    setPct(0);
    // let React drop the preview loop before we take the canvas over
    await new Promise((r) => setTimeout(r, 60));
    cv.width = 720;
    cv.height = 1280;

    let ac: AudioContext | null = null;
    let stopScore: (() => void) | null = null;
    try {
      const stream = cv.captureStream(30);
      const lead = 0.25;
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ac = new AC();
        await ac.resume();
        const dest = ac.createMediaStreamDestination();
        const tap = ac.createGain();
        tap.gain.value = 1;
        tap.connect(dest);
        const speakers = ac.createGain();
        speakers.gain.value = 0.7;
        speakers.connect(ac.destination);
        const bus = ac.createGain();
        bus.connect(tap);
        bus.connect(speakers);
        stopScore = scheduleScore(ac, bus, film, ac.currentTime + lead);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch { /* a silent film is still a film */ }

      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      let raf = 0;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(raf);
        clearInterval(tick);
        stopScore?.();
        setTimeout(() => ac?.close().catch(() => {}), 400);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        setVideo({ url: URL.createObjectURL(blob), ext: mime.includes("mp4") ? "mp4" : "webm", blob });
        setRecording(false);
      };
      recorder.onstop = finish;
      const start = performance.now() + lead * 1000;
      const tick = setInterval(() => setPct(Math.min(1, Math.max(0, (performance.now() - start) / 1000 / film.total))), 250);
      const frame = (now: number) => {
        const T = (now - start) / 1000;
        if (T >= 0) drawFilm(ctx, film, Math.min(T, film.total));
        if (T > film.total + 0.2) {
          if (recorder.state !== "inactive") recorder.stop();
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      recorder.start(250);
      raf = requestAnimationFrame(frame);
    } catch {
      stopScore?.();
      ac?.close().catch(() => {});
      setRecording(false);
      setNote("This browser can't record the video. You can still save the picture.");
    }
  }

  async function shareVideo() {
    if (!video) return;
    try {
      const file = new File([video.blob], `sylph-film.${video.ext}`, { type: video.blob.type });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: title ?? "Made with Sylph" });
    } catch { /* cancelled */ }
  }

  if (!open) {
    return (
      <button type="button" className={btnGhost} onClick={() => setOpen(true)}>
        <PictureIcon size={18} /> Give it a picture
      </button>
    );
  }

  return (
    <section aria-label="Picture and film for your writing" className="flex w-full flex-col gap-4 rounded-3xl border border-stone bg-deep p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-2xl text-mist" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>
          Your picture
        </h3>
        <button type="button" className="text-sm text-sage underline" onClick={() => !recording && setOpen(false)}>
          Close
        </button>
      </div>

      {phase !== "ready" && (
        <Loader center phrases={["Reading your words…", "Imagining who is there…", "Choosing the light…", "Drawing it…"]} />
      )}

      {phase === "ready" && (
        <>
          <div className="relative mx-auto w-full max-w-[400px]">
            <canvas
              ref={canvas}
              role="img"
              aria-label="An illustration imagined from your writing"
              className="w-full rounded-2xl border border-stone"
              style={{ aspectRatio: "9 / 16" }}
            />
            {recording && (
              <div className="absolute inset-x-3 bottom-3 rounded-full bg-black/55 p-1" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Recording">
                <div className="h-1.5 rounded-full bg-glow transition-[width] duration-200" style={{ width: `${pct * 100}%` }} />
              </div>
            )}
          </div>

          {cast.length > 0 && !recording && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm text-mist">Sylph imagined these. Tap one to leave it out.</legend>
              <div className="flex flex-wrap gap-2">
                {cast.map((k) => (
                  <button key={k} type="button" aria-pressed={!hidden.has(k)} onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(k)) n.delete(k); else n.add(k); return n; })} className={chip(!hidden.has(k))}>
                    {pretty(k)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} onClick={() => savePicture()} disabled={recording}>
              <PictureIcon size={18} /> Save picture
            </button>
            {typeof navigator !== "undefined" && "canShare" in navigator && (
              <button type="button" className={btnGhost} onClick={() => savePicture(true)} disabled={recording}>Share picture</button>
            )}
            {canRecord && (
              <button type="button" className={btnPrimary} onClick={makeVideo} disabled={recording}>
                <FilmIcon size={18} /> {recording ? "Recording…" : "Make a film"}
              </button>
            )}
            <button
              type="button"
              className={btnGhost}
              disabled={recording}
              onClick={() => { const v = variant + 1; setVariant(v); void imagine(v); }}
            >
              Imagine it differently
            </button>
          </div>

          {recording && <p role="status" className="text-base text-sage">Cutting your film with the words and music. Keep this tab open until it finishes.</p>}
          {note && <p role="status" className="text-base text-mist">{note}</p>}

          {video && (
            <div className="flex flex-col gap-3">
              <video src={video.url} controls playsInline className="mx-auto w-full max-w-[400px] rounded-2xl border border-stone" />
              <div className="flex flex-wrap gap-3">
                <a href={video.url} download={`sylph-film.${video.ext}`} className={btnGhost}>Download film</a>
                {typeof navigator !== "undefined" && "canShare" in navigator && (
                  <button type="button" className={btnGhost} onClick={shareVideo}>Share film</button>
                )}
              </div>
            </div>
          )}
          <p className="text-sm text-sage">Drawn and cut on your device from what Sylph imagined. The picture has no words; the film carries them.</p>
        </>
      )}
    </section>
  );
}
