import { NextResponse } from "next/server";
import { generateSchema } from "@/lib/gemini";
import { RISK } from "@/lib/poem";
import { SIGN_IN_MESSAGE, authUserId } from "@/lib/quota";
import { cleanStoryboard, imaginePrompts, lyricLines } from "@/lib/film/analyze";
import { ACTIONS, CAMERAS, DEPTHS, KINDS, MOOD_IDS, PLACES, TIMES, TRANSITIONS, WEATHERS } from "@/lib/film/types";

export const runtime = "nodejs";
export const maxDuration = 60;

// Best-effort limits so one visitor can't drain the free Gemini quota.
const perIp = new Map<string, number[]>();
const perUser = new Map<string, number[]>();
function over(map: Map<string, number[]>, id: string, windowMs: number, max: number) {
  const now = Date.now();
  const recent = (map.get(id) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  map.set(id, recent);
  return recent.length > max;
}

const str = (list: readonly string[]) => ({ type: "STRING", enum: [...list] });
const subject = {
  type: "OBJECT",
  properties: {
    kind: str(KINDS),
    x: { type: "NUMBER" },
    depth: str(DEPTHS),
    action: str(ACTIONS),
    facing: str(["left", "right"]),
  },
  required: ["kind", "x", "depth", "action", "facing"],
};
const look = {
  place: str(PLACES),
  time: str(TIMES),
  weather: str(WEATHERS),
  mood: str(MOOD_IDS),
  subjects: { type: "ARRAY", items: subject },
};
const SCHEMA = {
  type: "OBJECT",
  properties: {
    mood: str(MOOD_IDS),
    key: { type: "OBJECT", properties: look, required: Object.keys(look) },
    shots: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          from: { type: "INTEGER" },
          to: { type: "INTEGER" },
          ...look,
          camera: str(CAMERAS),
          transition: str(TRANSITIONS),
          emphasis: { type: "STRING" },
        },
        required: ["from", "to", ...Object.keys(look), "camera", "transition", "emphasis"],
      },
    },
  },
  required: ["mood", "key", "shots"],
};

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (over(perIp, ip, 60_000, 8)) {
    return NextResponse.json({ error: "Sylph needs a breath. Please wait a minute and try again." }, { status: 429 });
  }
  const uid = await authUserId(req);
  if (!uid) return NextResponse.json({ error: SIGN_IN_MESSAGE, signin: true }, { status: 401 });
  if (over(perUser, uid, 3_600_000, 24)) {
    return NextResponse.json({ error: "That's plenty of pictures for this hour. Try again a little later." }, { status: 429 });
  }

  let body: { text?: unknown; kind?: unknown; title?: unknown; variant?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "That request didn't look right." }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text.slice(0, 3000) : "";
  const kind = body.kind === "story" || body.kind === "quote" ? body.kind : "poem";
  const title = typeof body.title === "string" ? body.title.slice(0, 120) : undefined;
  if (text.trim().length < 6) return NextResponse.json({ error: "There's nothing to picture yet." }, { status: 400 });

  // Heavy words never go to the storyboard writer; the device draws its own gentle reading instead.
  const key = process.env.GEMINI_API_KEY || process.env.SYLPH_API_KEY;
  if (RISK.test(text) || !key) return NextResponse.json({ local: true });

  const lyrics = lyricLines(text, kind);
  const { system, user } = imaginePrompts(lyrics, kind, title);
  const variant = typeof body.variant === "number" ? Math.min(9, Math.max(0, Math.floor(body.variant))) : 0;
  const r = await generateSchema({
    key,
    system,
    user,
    schema: SCHEMA,
    maxOutputTokens: 3500,
    temperature: Math.min(1.1, 0.7 + variant * 0.08),
  });
  if (!r.ok) return NextResponse.json({ local: true, busy: r.busy });
  const board = cleanStoryboard(r.json, lyrics.length);
  if (!board) return NextResponse.json({ local: true });
  return NextResponse.json({ storyboard: board });
}
