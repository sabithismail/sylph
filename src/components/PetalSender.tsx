"use client";

import { useState } from "react";
import { PETALS, sendPetal, type PetalId } from "@/lib/petals";
import { PetalIcon } from "./Icons";

/** Preset kind notes. No free text, so it stays gentle. */
export default function PetalSender({ targetId, name }: { targetId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");

  async function send(p: PetalId) {
    const err = await sendPetal(targetId, p);
    setMsg(err ?? `A petal is on its way to ${name}.`);
    if (!err) setOpen(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex w-fit items-center gap-2 rounded-full border border-stone px-4 py-2 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
      >
        <PetalIcon size={16} />
        Send a petal
      </button>
      {open && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a petal">
          {PETALS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => send(p.id)}
              className="rounded-full border border-stone px-3.5 py-1.5 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {msg && <p role="status" className="text-sm text-sage">{msg}</p>}
    </div>
  );
}
