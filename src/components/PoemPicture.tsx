"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { H, MOODS, W, buildScene, paint, prepare, videoSeconds, type Mood, type Prepared } from "@/lib/scene";
import { FilmIcon, PictureIcon } from "./Icons";

const btnPrimary =
  "inline-flex items-center gap-2 rounded-full bg-moss px-6 py-3 text-base font-semibold text-[#f1f3e8] transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";
const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-stone px-5 py-3 text-base text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50";
const chip = (on: boolean) =>
  `rounded-full border px-4 py-2 text-sm transition-colors ${on ? "border-glow bg-moss text-[#f1f3e8]" : "border-stone text-mist hover:border-sage"}`;

const CHORDS: Record<Mood, number[]> = {
  calm: [110, 164.8, 220],
  sad: [110, 130.8, 196],
  joy: [196, 246.9, 293.7],
  love: [174.6, 220, 261.6],
  hope: [146.8, 185, 220],
  storm: [87.3, 130.8, 155.6],
};

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const list = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

/** A soft, generated pad for the video's sound track. Returns a stop function. */
function startPad(ac: AudioContext, dest: MediaStreamAudioDestinationNode, mood: Mood, seconds: number) {
  const master = ac.createGain();
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(0.16, ac.currentTime + 2.2);
  master.gain.setValueAtTime(0.16, ac.currentTime + Math.max(2.3, seconds - 2.4));
  master.gain.linearRampToValueAtTime(0, ac.currentTime + seconds);
  lp.connect(master).connect(dest);
  const oscs: OscillatorNode[] = [];
  CHORDS[mood].forEach((f, i) => {
    for (const d of [-4, 4]) {
      const o = ac.createOscillator();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = f;
      o.detune.value = d;
      const g = ac.createGain();
      g.gain.value = 0.35;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.08 + i * 0.03;
      const lg = ac.createGain();
      lg.gain.value = 0.12;
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(lp);
      o.start();
      lfo.start();
      oscs.push(o, lfo);
    }
  });
  return () => oscs.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } });
}

/** After a piece is written: paint it as a moving scene, save it as a picture, or record a short video. */
export default function PoemPicture({ title, text, kind }: { title?: string; text: string; kind: "poem" | "story" | "quote" }) {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood | "auto">("auto");
  const [variant, setVariant] = useState(0);
  const [recording, setRecording] = useState(false);
  const [video, setVideo] = useState<{ url: string; ext: string } | null>(null);
  const [note, setNote] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const prep = useRef<Prepared | null>(null);
  const rec = useRef<{ start: number; seconds: number } | null>(null);
  const [canRecord, setCanRecord] = useState(false);

  useEffect(() => setCanRecord(!!pickMime() && "captureStream" in HTMLCanvasElement.prototype), []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  // Build and animate the scene while the panel is open.
  useEffect(() => {
    if (!open) return;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let alive = true;
    let raf = 0;
    const still =
      document.documentElement.getAttribute("data-calm") === "1" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      try {
        await Promise.all([document.fonts.load('600 40px "Caveat"'), document.fonts.load('700 40px "Dancing Script"')]);
      } catch {
        /* fall back to the system script font */
      }
      if (!alive) return;
      const scene = buildScene(text, kind, title, { mood: mood === "auto" ? undefined : mood, variant });
      prep.current = prepare(ctx, scene);
      const t0 = performance.now();
      const frame = (now: number) => {
        if (!alive || !prep.current) return;
        const r = rec.current;
        if (r) {
          const s = (now - r.start) / 1000;
          paint(ctx, prep.current, s, s);
        } else {
          paint(ctx, prep.current, still ? 3 : (now - t0) / 1000, Infinity);
        }
        if (!still || r) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [open, mood, variant, text, title, kind, recording]);

  const savePicture = useCallback(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx || !prep.current) return;
    paint(ctx, prep.current, 3, Infinity);
    cv.toBlob((b) => {
      if (!b) return setNote("Couldn't save the picture. Try again.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "sylph-picture.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  }, []);

  async function makeVideo() {
    const cv = canvas.current;
    const p = prep.current;
    const mime = pickMime();
    if (!cv || !p || !mime || recording) return;
    setNote("");
    setVideo(null);
    const seconds = videoSeconds(p);
    let ac: AudioContext | null = null;
    let stopPad: (() => void) | null = null;
    try {
      const stream = cv.captureStream(30);
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ac = new AC();
        const dest = ac.createMediaStreamDestination();
        stopPad = startPad(ac, dest, p.scene.mood, seconds);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        /* silent video is still fine */
      }
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        rec.current = null;
        stopPad?.();
        ac?.close().catch(() => {});
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        setVideo({ url: URL.createObjectURL(blob), ext: mime.includes("mp4") ? "mp4" : "webm" });
        setRecording(false);
      };
      rec.current = { start: performance.now(), seconds };
      setRecording(true);
      recorder.start(250);
      setTimeout(() => recorder.state !== "inactive" && recorder.stop(), seconds * 1000);
    } catch {
      rec.current = null;
      stopPad?.();
      setRecording(false);
      setNote("This browser can't record the video. You can still save the picture.");
    }
  }

  if (!open) {
    return (
      <button type="button" className={btnGhost} onClick={() => setOpen(true)}>
        <PictureIcon size={18} /> Give it a picture
      </button>
    );
  }

  return (
    <section aria-label="Picture for your writing" className="flex w-full flex-col gap-4 rounded-3xl border border-stone bg-deep p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-2xl text-mist" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>
          Your picture
        </h3>
        <button type="button" className="text-sm text-sage underline" onClick={() => !recording && setOpen(false)}>
          Close
        </button>
      </div>

      <canvas
        ref={canvas}
        width={W}
        height={H}
        role="img"
        aria-label="A painted scene with your words on it"
        className="mx-auto w-full max-w-[440px] rounded-2xl border border-stone"
        style={{ aspectRatio: `${W} / ${H}` }}
      />

      <fieldset className="flex flex-col gap-2" disabled={recording}>
        <legend className="mb-1 text-sm text-mist">Feeling of the scene</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={mood === "auto"} onClick={() => setMood("auto")} className={chip(mood === "auto")}>
            Let Sylph read it
          </button>
          {MOODS.map((m) => (
            <button key={m.id} type="button" aria-pressed={mood === m.id} onClick={() => setMood(m.id)} className={chip(mood === m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button type="button" className={btnPrimary} onClick={savePicture} disabled={recording}>
          <PictureIcon size={18} /> Save picture
        </button>
        {canRecord && (
          <button type="button" className={btnPrimary} onClick={makeVideo} disabled={recording}>
            <FilmIcon size={18} /> {recording ? "Recording…" : "Make a video"}
          </button>
        )}
        <button type="button" className={btnGhost} onClick={() => setVariant((v) => v + 1)} disabled={recording}>
          Paint it again
        </button>
      </div>

      {recording && <p role="status" className="text-base text-sage">Recording your poem. Keep this tab open for a few seconds…</p>}
      {note && <p role="alert" className="text-base text-mist">{note}</p>}

      {video && (
        <div className="flex flex-col gap-3">
          <video src={video.url} controls playsInline className="mx-auto w-full max-w-[440px] rounded-2xl border border-stone" />
          <a href={video.url} download={`sylph-poem.${video.ext}`} className={`${btnGhost} self-start`}>
            Download video
          </a>
        </div>
      )}
      <p className="text-sm text-sage">Drawn on your device from your words. Nothing is uploaded.</p>
    </section>
  );
}
