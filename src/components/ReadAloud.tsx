"use client";

import { useEffect, useRef, useState } from "react";
import { authedPost } from "@/lib/api";
import { TTS_MAX_CHARS, VOICES, type VoiceId } from "@/lib/voices";
import { HeadphonesIcon, StopIcon } from "./Icons";

type Choice = VoiceId | "device";
const KEY = "sylph-voice";
const MAX_CHUNKS = 4;
const cache = new Map<string, string>(); // voice|text -> object URL, for this visit only

/** Break a piece into pieces small enough to voice, keeping lines and stanzas together. */
function chunk(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const line of text.split("\n")) {
    const piece = line.length > TTS_MAX_CHARS ? (line.match(/[^.!?]+[.!?]*\s*/g) ?? [line]) : [line];
    for (const p of piece) {
      if ((cur + "\n" + p).length > TTS_MAX_CHARS && cur.trim()) {
        out.push(cur.trim());
        cur = "";
      }
      cur += (cur ? "\n" : "") + p;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Listen to a piece read by a poet voice, or by the device's own voice. */
export default function ReadAloud({ title, text, kind = "poem" }: { title?: string; text: string; kind?: "poem" | "story" }) {
  const [choice, setChoice] = useState<Choice>("willow");
  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [note, setNote] = useState("");
  const token = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "device" || VOICES.some((v) => v.id === saved)) setChoice(saved as Choice);
    } catch {
      /* default voice */
    }
    const t = token;
    return () => {
      t.current++;
      audio.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function pick(c: Choice) {
    stop();
    setChoice(c);
    setNote("");
    try {
      localStorage.setItem(KEY, c);
    } catch {
      /* not remembered */
    }
  }

  function stop() {
    token.current++;
    audio.current?.pause();
    audio.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setPhase("idle");
  }

  function speakDevice(full: string, my: number) {
    if (!("speechSynthesis" in window)) {
      setNote("This browser can't read aloud.");
      setPhase("idle");
      return;
    }
    const lang = navigator.language?.toLowerCase().startsWith("en") ? navigator.language : "en-US";
    const parts = full
      .split(/\n+/)
      .flatMap((line) => line.match(/[^.!?]+[.!?]*\s*/g) ?? [line])
      .map((s) => s.trim())
      .filter(Boolean);
    setPhase("playing");
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = lang;
      u.rate = 0.88;
      if (i === parts.length - 1) {
        u.onend = () => token.current === my && setPhase("idle");
        u.onerror = () => token.current === my && setPhase("idle");
      }
      window.speechSynthesis.speak(u);
    });
  }

  async function fetchClip(voice: VoiceId, piece: string): Promise<string | "limit" | "signin" | null> {
    const k = `${voice}|${piece}`;
    const hit = cache.get(k);
    if (hit) return hit;
    try {
      const res = await authedPost("/api/speak", { text: piece, voice, kind });
      if (res.status === 401) return "signin";
      if (res.status === 429) return "limit";
      if (!res.ok) return null;
      const url = URL.createObjectURL(await res.blob());
      cache.set(k, url);
      return url;
    } catch {
      return null;
    }
  }

  async function play() {
    stop();
    const my = ++token.current;
    setNote("");
    const full = `${title?.trim() ? `${title.trim()}.\n\n` : ""}${text.trim()}`;
    if (choice === "device") return speakDevice(full, my);

    const pieces = chunk(full);
    const used = pieces.slice(0, MAX_CHUNKS);
    setPhase("loading");
    let next = fetchClip(choice, used[0]);
    for (let i = 0; i < used.length; i++) {
      const clip = await next;
      if (token.current !== my) return;
      if (clip === null || clip === "limit" || clip === "signin") {
        setNote(
          clip === "signin"
            ? "Sign in to hear the poet voices."
            : clip === "limit"
              ? "The poet voices are resting for now, so I'm using your device voice."
              : "The poet voices are busy, so I'm using your device voice.",
        );
        if (clip !== "signin") speakDevice(pieces.slice(i).join("\n\n"), my);
        else setPhase("idle");
        return;
      }
      if (i + 1 < used.length) next = fetchClip(choice, used[i + 1]); // warm up the next part while this one plays
      const el = new Audio(clip);
      audio.current = el;
      setPhase("playing");
      const finished = await new Promise<boolean>((resolve) => {
        el.onended = () => resolve(true);
        el.onerror = () => resolve(false);
        el.play().catch(() => resolve(false));
      });
      if (token.current !== my) return;
      if (!finished) {
        setNote("Couldn't play that. Please try again.");
        return setPhase("idle");
      }
    }
    if (pieces.length > used.length) setNote("That was the opening. For the whole piece, choose Device voice.");
    setPhase("idle");
  }

  const voice = VOICES.find((v) => v.id === choice);
  const chip = (on: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${on ? "border-moss bg-moss text-[#f1f3e8]" : "border-stone text-mist"}`;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={phase === "idle" ? play : stop}
          aria-pressed={phase !== "idle"}
          className="inline-flex items-center gap-2 rounded-full border border-stone px-5 py-3 text-base text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
        >
          {phase === "idle" ? <HeadphonesIcon size={20} /> : <StopIcon size={20} />}
          {phase === "idle" ? "Listen" : phase === "loading" ? "Finding the voice… tap to stop" : "Stop"}
        </button>
        <span className="text-sm text-sage" aria-live="polite">
          {choice === "device" ? "Your device's voice" : `${voice?.label}, ${voice?.blurb.toLowerCase()}`}
        </span>
      </div>
      <div role="radiogroup" aria-label="Voice" className="flex flex-wrap gap-2">
        {VOICES.map((v) => (
          <button key={v.id} type="button" role="radio" aria-checked={choice === v.id} onClick={() => pick(v.id)} className={chip(choice === v.id)}>
            {v.label}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={choice === "device"} onClick={() => pick("device")} className={chip(choice === "device")}>
          Device voice
        </button>
      </div>
      {choice !== "device" && <p className="text-xs text-sage">These voices are AI-generated, not real people.</p>}
      {note && <p role="status" className="text-sm text-sage">{note}</p>}
    </div>
  );
}
