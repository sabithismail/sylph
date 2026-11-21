"use client";

import { MOODS, type MoodId } from "@/lib/moods";

/** Optional "how are you feeling?" chips. Tapping the chosen one again clears it. */
export default function MoodPicker({ value, onChange }: { value: MoodId | ""; onChange: (m: MoodId | "") => void }) {
  return (
    <div role="group" aria-label="How are you feeling? (optional)" className="flex flex-col gap-2">
      <p className="text-sm text-mist">How are you feeling? <span className="text-sage">(optional)</span></p>
      <div className="flex flex-wrap gap-2">
        {MOODS.map((m) => {
          const on = value === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? "" : m.id)}
              className={`rounded-full border px-4 py-1.5 text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${
                on ? "border-moss bg-moss text-[#f1f3e8]" : "border-stone text-mist"
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
