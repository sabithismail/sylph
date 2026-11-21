export type MoodId = "heavy" | "hopeful" | "numb" | "angry" | "lonely" | "grateful" | "tired";

export const MOODS: { id: MoodId; label: string; hint: string }[] = [
  { id: "heavy", label: "Heavy", hint: "Stay with the weight honestly and slowly. Let any light arrive only at the very end, and very quietly." },
  { id: "hopeful", label: "Hopeful", hint: "Lean toward light and first green growth, without pretending what came before did not happen." },
  { id: "numb", label: "Numb", hint: "Use still, muted imagery (frost, fog, still water) and let a small warmth return gently." },
  { id: "angry", label: "Angry", hint: "Give the anger honest, strong imagery (storm, fire, flood) before any softening. Do not rush to forgiveness." },
  { id: "lonely", label: "Lonely", hint: "Use wide, quiet, open imagery and end with a sense of being gently accompanied." },
  { id: "grateful", label: "Grateful", hint: "Let warmth and small, specific details lead the writing." },
  { id: "tired", label: "Tired", hint: "Use a soft, slow rhythm and imagery of rest. Let rest be the ending." },
];

/** Accepts anything from the network; returns a known mood id or undefined. */
export function parseMood(v: unknown): MoodId | undefined {
  return MOODS.find((m) => m.id === v)?.id;
}

/** One sentence for the prompt, or an empty string. */
export function moodLine(id: MoodId | undefined): string {
  const m = MOODS.find((x) => x.id === id);
  return m ? `\n\nHow the person feels right now: ${m.label.toLowerCase()}. ${m.hint}` : "";
}
