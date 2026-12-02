import { NextResponse } from "next/server";
import { SIGN_IN_MESSAGE, authUserId } from "@/lib/quota";
import { TTS_MAX_CHARS, styleFor, voiceById } from "@/lib/voices";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODELS = [...new Set([process.env.GEMINI_TTS_MODEL, "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview"].filter(Boolean) as string[])];
const DAILY_PER_USER = 15;
const used = new Map<string, { day: string; n: number }>();

type GeminiAudio = { mimeType?: string; data?: string };

function wavFromPcm(pcm: Buffer, rate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

function toWav(a: GeminiAudio): Buffer | null {
  if (!a.data) return null;
  const raw = Buffer.from(a.data, "base64");
  const mime = (a.mimeType ?? "").toLowerCase();
  if (mime.includes("wav") || raw.subarray(0, 4).toString() === "RIFF") return raw;
  const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
  return wavFromPcm(raw, rate);
}

/** One attempt. Format "new" follows the current docs; "legacy" is the older prompt-prefixed shape. */
async function attempt(key: string, model: string, format: "new" | "legacy", text: string, gemini: string, style: string, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const body =
    format === "new"
      ? {
          contents: [{ role: "user", parts: [{ text, speech_metadata: { style } }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice: gemini } } },
        }
      : {
          contents: [{ role: "user", parts: [{ text: `${style}\n\n${text}` }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: gemini } } } },
        };
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: ctrl.signal,
      body: JSON.stringify(body),
    });
    if (!res.ok) return { status: res.status } as const;
    const json = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: GeminiAudio }[] } }[] };
    const wav = toWav(json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData ?? {});
    return wav ? ({ status: 200, wav } as const) : ({ status: 502 } as const);
  } catch {
    return { status: 504 } as const;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: Request) {
  const uid = await authUserId(req);
  if (!uid) return NextResponse.json({ error: SIGN_IN_MESSAGE, signin: true }, { status: 401 });

  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  const text = typeof b.text === "string" ? b.text.trim() : "";
  const voice = voiceById(b.voice);
  const kind = b.kind === "story" || b.kind === "quote" ? b.kind : "poem";
  if (!text || text.length > TTS_MAX_CHARS || !voice) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const day = new Date().toISOString().slice(0, 10);
  const cur = used.get(uid);
  const n = cur && cur.day === day ? cur.n + 1 : 1;
  if (n > DAILY_PER_USER) return NextResponse.json({ error: "The poet voices have done their reading for today." }, { status: 429 });

  const key = process.env.GEMINI_API_KEY || process.env.SYLPH_API_KEY;
  if (!key) return NextResponse.json({ error: "Voices aren't set up yet." }, { status: 503 });

  const style = styleFor(kind, voice.manner);
  const started = Date.now();
  let limited = false;
  for (const model of MODELS) {
    for (const format of ["new", "legacy"] as const) {
      const left = 52_000 - (Date.now() - started);
      if (left < 6_000) break;
      const r = await attempt(key, model, format, text, voice.gemini, style, Math.min(28_000, left));
      if ("wav" in r && r.wav) {
        used.set(uid, { day, n });
        return new Response(new Uint8Array(r.wav), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, no-store" } });
      }
      if (r.status === 429) limited = true;
      console.error(`[speak] model=${model} format=${format} voice=${voice.gemini} status=${r.status}`);
      if (r.status !== 400 && r.status !== 404) break; // only try the other shape when the request itself was rejected
    }
  }
  return NextResponse.json(
    { error: limited ? "The poet voices are resting right now." : "The poet voices are busy right now." },
    { status: limited ? 429 : 503 },
  );
}
