"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { fetchLetters, isReady } from "@/lib/letters";
import { petalLabel } from "@/lib/petals";

type Note = {
  id: string;
  actor_name: string;
  kind: "like" | "reaction" | "spirit_request" | "spirit_accepted" | "petal";
  post_id: string | null;
  detail: string | null;
  read: boolean;
  created_at: string;
};

const REACTION_TEXT: Record<string, string> = { felt: "felt your piece", needed: "needed your piece", held: "was held by your piece" };

function text(n: Note): string {
  switch (n.kind) {
    case "like": return `${n.actor_name} liked your piece`;
    case "reaction": return `${n.actor_name} ${REACTION_TEXT[n.detail ?? ""] ?? "reacted to your piece"}`;
    case "spirit_request": return `${n.actor_name} wants to be your spirit`;
    case "petal": return `${n.actor_name} sent you a petal: ${petalLabel(n.detail)}`;
    default: return `${n.actor_name} is now your spirit`;
  }
}

function ago(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export default function NotificationBell() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [open, setOpen] = useState(false);
  const [letters, setLetters] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb
      .from("notifications")
      .select("id,actor_name,kind,post_id,detail,read,created_at")
      .order("created_at", { ascending: false })
      .limit(30);
    setNotes((data ?? []) as Note[]);
    setLetters((await fetchLetters()).filter(isReady).length);
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const unread = notes.filter((n) => !n.read).length + letters;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      await load();
      if (notes.some((n) => !n.read)) {
        const sb = getSupabase();
        await sb?.from("notifications").update({ read: true }).eq("read", false);
      }
    }
  }

  async function clearAll() {
    await getSupabase()?.from("notifications").delete().in("id", notes.map((n) => n.id));
    setNotes([]);
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-stone text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-glow px-1 text-xs font-semibold text-night">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div role="region" aria-label="Notifications" className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-stone bg-deep p-3 shadow-xl">
          {letters > 0 && (
            <Link href="/me#letters" onClick={() => setOpen(false)} className="mb-1 flex rounded-xl bg-night px-3 py-2 text-sm text-mist hover:bg-moss">
              {letters === 1 ? "A letter from past you is ready" : `${letters} letters from past you are ready`}
            </Link>
          )}
          {notes.length === 0 ? (
            <p className={`p-3 text-base text-mist ${letters ? "hidden" : ""}`} style={{ fontFamily: "var(--font-hand)" }}>Quiet for now. The garden will tell you when something blooms.</p>
          ) : (
            <>
              <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
                {notes.map((n) => {
                  const href = n.post_id ? `/p/${n.post_id}` : n.kind === "spirit_request" ? "/me" : `/spirit/${encodeURIComponent(n.actor_name)}`;
                  return (
                    <li key={n.id}>
                      <Link href={href} onClick={() => setOpen(false)} className={`flex items-start justify-between gap-3 rounded-xl px-3 py-2 text-sm text-mist hover:bg-night ${n.read ? "" : "bg-night"}`}>
                        <span>{text(n)}</span>
                        <span className="shrink-0 text-sage">{ago(n.created_at)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={clearAll} className="mt-2 px-3 py-1 text-sm text-sage underline underline-offset-4">Clear all</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
