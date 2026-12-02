"use client";

import { useId, useState } from "react";
import { CARE_MESSAGE, RISK } from "@/lib/poem";
import Stylist from "./Stylist";
import WriteTools from "./WriteTools";

type Kind = "poem" | "story" | "quote";
const KINDS: { id: Kind; label: string; max: number; hint: string }[] = [
  { id: "poem", label: "Poem", max: 1500, hint: "Line by line. Press Enter where a line should break." },
  { id: "story", label: "Story", max: 5000, hint: "As long as it needs to be." },
  { id: "quote", label: "Quote", max: 280, hint: "One true sentence or two." },
];

const chip = (on: boolean) =>
  `rounded-full border px-4 py-1.5 text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${on ? "border-moss bg-moss text-[#f1f3e8]" : "border-stone text-mist"}`;
const btnPrimary =
  "rounded-full bg-moss px-6 py-3 text-base font-semibold text-[#f1f3e8] transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-50";
const btnGhost =
  "rounded-full border border-stone px-5 py-3 text-base text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]";

/** Write a piece by hand: no AI, no daily limit. Then dress it up and post or keep it like any other. */
export default function OwnWriting() {
  const uid = useId();
  const [kind, setKind] = useState<Kind>("poem");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState("");
  const k = KINDS.find((x) => x.id === kind)!;

  function dressUp() {
    const body = text.trim();
    if (body.length < 10) return setMsg("Write a little more first. A few words is enough to begin.");
    if (RISK.test(body) || RISK.test(title)) return setMsg(CARE_MESSAGE);
    setMsg("");
    setReady(true);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl text-mist sm:text-5xl" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>
          In your own words
        </h1>
        <p className="text-xl text-mist" style={{ fontFamily: "var(--font-hand)", fontWeight: 500 }}>
          No AI here, just you. Then dress it up, keep it, or share it with the garden.
        </p>
      </div>

      <div role="radiogroup" aria-label="What are you writing?" className="flex flex-wrap gap-2">
        {KINDS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={kind === x.id}
            onClick={() => {
              setKind(x.id);
              setText((t) => t.slice(0, x.max));
              setReady(false);
            }}
            className={chip(kind === x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      {kind !== "quote" && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${uid}-t`} className="text-sm text-mist">Title <span className="text-sage">(optional)</span></label>
          <input
            id={`${uid}-t`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            className="w-full rounded-xl border border-stone bg-night px-4 py-3 text-lg text-mist placeholder:text-sage"
            style={{ fontFamily: "var(--font-hand)", fontSize: "1.4rem" }}
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${uid}-b`} className="text-sm text-mist">{k.hint}</label>
        <textarea
          id={`${uid}-b`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setReady(false);
          }}
          maxLength={k.max}
          rows={kind === "quote" ? 4 : 10}
          className="w-full resize-y rounded-2xl border border-stone bg-night p-4 leading-relaxed text-mist placeholder:text-sage"
          style={{ fontFamily: "var(--font-hand)", fontSize: "1.4rem" }}
        />
        <p className="self-end text-xs text-sage">{text.length} / {k.max}</p>
      </div>

      <WriteTools onText={(t) => setText((cur) => ((cur.trim() ? cur.trimEnd() + " " : "") + t.trim()).slice(0, k.max))} />

      {msg && (
        <p role="alert" className="rounded-xl border border-stone bg-deep p-4 text-base text-mist">{msg}</p>
      )}

      {!ready ? (
        <div>
          <button type="button" className={btnPrimary} onClick={dressUp}>Dress it up</button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Stylist kind={kind} title={title.trim() || (kind === "quote" ? "" : "Untitled")} text={text.trim()} />
          <div>
            <button type="button" className={btnGhost} onClick={() => setReady(false)}>Keep editing</button>
          </div>
        </div>
      )}
    </div>
  );
}
