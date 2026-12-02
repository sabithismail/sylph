"use client";

import { useEffect, useState } from "react";
import { DEFAULT_COMFORT, loadComfort, saveComfort, type Comfort } from "@/lib/comfort";
import { SlidersIcon } from "./Icons";

const chip = (on: boolean) =>
  `rounded-full border px-3.5 py-1.5 text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${on ? "border-moss bg-moss text-[#f1f3e8]" : "border-stone text-mist"}`;

/** Gentle display settings: bigger text, an easy-to-read font, a calmer screen, no like counts. */
export default function ComfortMenu({ startOpen = false }: { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [c, setC] = useState<Comfort>(DEFAULT_COMFORT);

  useEffect(() => setC(loadComfort()), []);

  function update(patch: Partial<Comfort>) {
    const next = { ...c, ...patch };
    setC(next);
    saveComfort(next);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex w-fit items-center gap-2 rounded-full border border-stone px-5 py-2.5 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
      >
        <SlidersIcon size={17} />
        Comfort settings
      </button>
      {open && (
        <div className="flex max-w-md flex-col gap-4 rounded-2xl border border-stone bg-deep p-4">
          <div role="radiogroup" aria-label="Text size" className="flex flex-col gap-2">
            <p className="text-sm text-mist">Text size</p>
            <div className="flex flex-wrap gap-2">
              {([["normal", "Normal"], ["large", "Large"], ["xl", "Extra large"]] as const).map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={c.text === id} onClick={() => update({ text: id })} className={chip(c.text === id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div role="radiogroup" aria-label="Reading font" className="flex flex-col gap-2">
            <p className="text-sm text-mist">Reading font</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" role="radio" aria-checked={c.font === "default"} onClick={() => update({ font: "default" })} className={chip(c.font === "default")}>
                Handwritten
              </button>
              <button type="button" role="radio" aria-checked={c.font === "readable"} onClick={() => update({ font: "readable" })} className={chip(c.font === "readable")}>
                Easy to read
              </button>
            </div>
          </div>
          <label className="flex items-start gap-3 text-sm text-mist">
            <input type="checkbox" checked={c.calm} onChange={(e) => update({ calm: e.target.checked })} className="mt-1 h-4 w-4 accent-[#6b7f67]" />
            <span>
              <span className="block text-base">Calmer screen</span>
              No drifting lights or leaves, and far less motion everywhere.
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-mist">
            <input type="checkbox" checked={c.quiet} onChange={(e) => update({ quiet: e.target.checked })} className="mt-1 h-4 w-4 accent-[#6b7f67]" />
            <span>
              <span className="block text-base">Hide like counts</span>
              Read and write without numbers to compare against.
            </span>
          </label>
        </div>
      )}
    </div>
  );
}
