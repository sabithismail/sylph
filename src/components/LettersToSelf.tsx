"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { deleteLetter, fetchLetters, isReady, openLetter, sealLetter, type Letter } from "@/lib/letters";

const field = "w-full rounded-xl border border-stone bg-night px-4 py-3 text-base text-mist placeholder:text-sage";
const btn = "rounded-full border border-stone px-4 py-2 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-50";
const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function dateIn(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
}

export default function LettersToSelf() {
  const uid = useId();
  const [letters, setLetters] = useState<Letter[]>([]);
  const [body, setBody] = useState("");
  const [when, setWhen] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const minDate = new Date(Date.now() + 2 * 86400000).toLocaleDateString("en-CA");

  const load = useCallback(async () => setLetters(await fetchLetters()), []);
  useEffect(() => {
    void load();
  }, [load]);

  async function seal() {
    if (body.trim().length < 10) return setMsg("Write a little more. A few lines is plenty.");
    if (!when) return setMsg("Choose when it should open.");
    const openOn = new Date(`${when}T08:00:00`);
    setBusy(true);
    const err = await sealLetter(body, openOn);
    setBusy(false);
    if (err) return setMsg(err);
    setBody("");
    setWhen("");
    setMsg(`Sealed. It will wait for you until ${fmt(openOn.toISOString())}.`);
    void load();
  }

  async function open(l: Letter) {
    await openLetter(l.id);
    void load();
  }

  async function remove(l: Letter) {
    if (!window.confirm("Remove this letter for good?")) return;
    if (await deleteLetter(l.id)) void load();
  }

  return (
    <section id="letters" className="flex flex-col gap-4">
      <h3 className="text-2xl text-mist" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>Letters to future me</h3>
      <p className="text-sm text-mist">Write to yourself, seal it, and it stays closed until the day you choose. Only you can ever read it.</p>

      <div className="flex flex-col gap-3 rounded-2xl border border-stone bg-deep p-4">
        <label htmlFor={`${uid}-b`} className="sr-only">Your letter</label>
        <textarea id={`${uid}-b`} className={`${field} min-h-32`} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Dear me, in a while…" />
        <div className="flex flex-wrap items-center gap-2">
          {[["1 month", 1], ["3 months", 3], ["6 months", 6], ["1 year", 12]].map(([label, m]) => (
            <button key={label} type="button" aria-pressed={when === dateIn(m as number)} onClick={() => setWhen(dateIn(m as number))} className={`${btn} ${when === dateIn(m as number) ? "!border-moss !bg-moss text-[#f1f3e8]" : ""}`}>
              {label}
            </button>
          ))}
          <label htmlFor={`${uid}-d`} className="sr-only">Open on</label>
          <input id={`${uid}-d`} type="date" min={minDate} value={when} onChange={(e) => setWhen(e.target.value)} className="rounded-xl border border-stone bg-night px-3 py-2 text-sm text-mist" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={btn} disabled={busy} onClick={seal}>{busy ? "Sealing…" : "Seal it"}</button>
          {msg && <span role="status" className="text-sm text-sage">{msg}</span>}
        </div>
      </div>

      {letters.length > 0 && (
        <ul className="flex flex-col gap-3">
          {letters.map((l) => (
            <li key={l.id} className={`flex flex-col gap-2 rounded-2xl border bg-deep p-4 ${isReady(l) ? "border-glow" : "border-stone"}`}>
              {l.body && l.opened_at ? (
                <>
                  <p className="whitespace-pre-wrap text-lg leading-relaxed text-mist" style={{ fontFamily: "var(--font-hand)", fontWeight: 500 }}>{l.body}</p>
                  <p className="text-xs text-sage">Written {fmt(l.created_at)}, opened {fmt(l.opened_at)}</p>
                </>
              ) : isReady(l) ? (
                <p className="text-base text-mist">A letter from past you is ready.</p>
              ) : (
                <p className="text-base text-mist">Sealed until {fmt(l.open_at)}. <span className="text-sage">Written {fmt(l.created_at)}.</span></p>
              )}
              <div className="flex gap-3">
                {isReady(l) && <button type="button" className={btn} onClick={() => open(l)}>Open it</button>}
                <button type="button" className="px-1 py-1 text-sm text-sage underline underline-offset-4" onClick={() => remove(l)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
