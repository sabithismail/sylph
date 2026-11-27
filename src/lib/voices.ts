/** Poet voices for "Listen". These are AI-generated voices (Gemini speech), not recordings of real people. */
export type VoiceId = "ember" | "willow" | "elder" | "dawn" | "hush";

export const VOICES: { id: VoiceId; label: string; blurb: string; gemini: string; manner: string }[] = [
  { id: "ember", label: "Ember", blurb: "Warm storyteller", gemini: "Sulafat", manner: "warm and unhurried, like a storyteller by a fire" },
  { id: "willow", label: "Willow", blurb: "Smooth poet", gemini: "Algieba", manner: "smooth and measured, like a poet at an intimate reading" },
  { id: "elder", label: "Elder", blurb: "Mature, steady", gemini: "Gacrux", manner: "calm and wise, with a mature, steady cadence" },
  { id: "dawn", label: "Dawn", blurb: "Gentle dreamer", gemini: "Vindemiatrix", manner: "gentle and tender, almost dreamlike" },
  { id: "hush", label: "Hush", blurb: "Soft whisper", gemini: "Enceladus", manner: "soft and breathy, close and quiet" },
];

export const TTS_MAX_CHARS = 900;

export function voiceById(id: unknown) {
  return VOICES.find((v) => v.id === id);
}

/** Style direction that makes the reading follow the piece's rhythm. */
export function styleFor(kind: string, manner: string): string {
  const base = `Read this slowly, ${manner}. Let the rhythm of the lines rise and fall naturally, pause briefly at line breaks and a little longer between stanzas, and linger on the last line.`;
  if (kind === "story") return `Read this as a spoken story, ${manner}, with natural pacing and gentle emphasis.`;
  if (kind === "quote") return `Say this quietly and deliberately, ${manner}, as if sharing something true, with a pause before the last few words.`;
  return base;
}
