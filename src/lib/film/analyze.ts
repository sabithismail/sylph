import {
  ACTIONS, CAMERAS, DEPTHS, KINDS, MOOD_IDS, PEOPLE, PLACES, TIMES, TRANSITIONS, WEATHERS,
  isAnimal, isPerson,
  type Action, type Camera, type Depth, type FilmMood, type Kind, type Look, type Place, type Shot,
  type Storyboard, type Subject, type Time, type Transition, type Weather,
} from "./types";

/* ------------------------------ the words that get filmed ------------------------------ */

/** The lines that appear as lyrics in the video. */
export function lyricLines(text: string, kind: "poem" | "story" | "quote"): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (kind === "poem") {
    return clean.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 16);
  }
  const flat = clean.replace(/\s+/g, " ");
  const sentences = flat.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [flat];
  const limit = kind === "story" ? 420 : 240;
  const out: string[] = [];
  let used = 0;
  for (const s of sentences) {
    if (used + s.length > limit && out.length) break;
    used += s.length;
    // Break long sentences into caption-sized pieces.
    const words = s.trim().split(" ");
    for (let i = 0; i < words.length; i += 8) out.push(words.slice(i, i + 8).join(" "));
  }
  return out.slice(0, kind === "story" ? 12 : 6);
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A prop the person is already holding shouldn't also stand beside them. */
function dedupeHeld(subjects: Subject[]): Subject[] {
  const held = new Set<Kind>();
  for (const s of subjects) {
    if (!isPerson(s.kind)) continue;
    if (s.action === "hold_umbrella") held.add("umbrella");
    if (s.action === "hold_lantern") held.add("lantern");
    if (s.action === "hold_flower") held.add("flowers");
    if (s.action === "read") { held.add("book"); held.add("letter"); }
  }
  const out = subjects.filter((s) => !held.has(s.kind));
  return out.length ? out : subjects;
}

/* --------------------------------- local reading --------------------------------------- */

const KIND_WORDS: [Kind, RegExp][] = [
  ["elder", /\b(grandfather|grandmother|grandma|grandpa|old man|old woman|elder|elderly)\b/],
  ["woman", /\b(woman|mother|mom|mama|mum|wife|lady|queen|aunt)\b/],
  ["man", /\b(man|father|dad|papa|husband|king|uncle)\b/],
  ["girl", /\b(girl|daughter|sister|princess)\b/],
  ["boy", /\b(boy|son|brother|prince)\b/],
  ["child", /\b(child|children|kid|kids|baby|infant|little one)\b/],
  ["owl", /\b(owl|owls)\b/],
  ["bird", /\b(bird|birds|sparrow|crow|dove|swallow|wing|wings|feather|nightingale|robin|eagle)\b/],
  ["cat", /\b(cat|cats|kitten|meow)\b/],
  ["dog", /\b(dog|dogs|puppy)\b/],
  ["fish", /\b(fish|fishes)\b/],
  ["butterfly", /\b(butterfly|butterflies|moth)\b/],
  ["deer", /\b(deer|stag|fawn)\b/],
  ["fox", /\b(fox|foxes)\b/],
  ["rabbit", /\b(rabbit|rabbits|bunny|hare)\b/],
  ["cherry_tree", /\b(cherry|blossom|blossoms|sakura)\b/],
  ["tree", /\b(tree|trees|oak|willow|branch|branches|roots?)\b/],
  ["house", /\b(house|home|cottage|roof|hut)\b/],
  ["lantern", /\b(lantern|lamp|lantern-light)\b/],
  ["candle", /\b(candle|candles|flame|wick)\b/],
  ["boat", /\b(boat|ship|sail|sailing|canoe|raft)\b/],
  ["lamppost", /\b(streetlight|streetlamp|lamppost|lamp-post)\b/],
  ["bench", /\b(bench|benches)\b/],
  ["balloon", /\b(balloon|balloons)\b/],
  ["kite", /\b(kite|kites)\b/],
  ["book", /\b(book|books|page|pages|diary|poem|verse)\b/],
  ["letter", /\b(letter|letters|envelope|postcard|note)\b/],
  ["heart", /\b(heart|hearts|love|beloved)\b/],
  ["bicycle", /\b(bicycle|bike|cycle|pedal)\b/],
  ["swing", /\b(swing|swings)\b/],
  ["flowers", /\b(flower|flowers|bloom|petal|petals|rose|roses|jasmine|lotus|daisy|daisies|tulip)\b/],
  ["umbrella", /\b(umbrella|umbrellas)\b/],
  ["star", /\b(star|stars|wish|constellation|comet)\b/],
];

const PLACE_WORDS: [Place, RegExp][] = [
  ["shore", /\b(sea|ocean|shore|beach|wave|waves|tide|sail|sailing|boat|harbor|harbour|sand|salt)\b/],
  ["lake", /\b(lake|river|pond|stream|brook|creek|water|bridge)\b/],
  ["mountains", /\b(mountain|mountains|peak|hill|hills|climb|valley|cliff|summit)\b/],
  ["forest", /\b(forest|woods|wood|pine|pines|moss|jungle|grove)\b/],
  ["garden", /\b(garden|petals|bloom|blossom|rose|roses|jasmine|orchard)\b/],
  ["street", /\b(street|city|town|market|rooftop|alley|lamp|streetlight|crowd|station)\b/],
  ["room", /\b(room|window|bed|door|wall|ceiling|pillow|curtain|desk|table|kitchen)\b/],
  ["road", /\b(road|path|journey|train|highway|trail|walk|wander|footsteps|travel)\b/],
  ["village", /\b(village|home|house|cottage|smoke|chimney)\b/],
  ["meadow", /\b(field|fields|meadow|grass|wheat|hay|pasture)\b/],
  ["sky", /\b(sky|cloud|clouds|heaven|float|floating|above|soar)\b/],
];

const TIME_WORDS: [Time, RegExp][] = [
  ["night", /\b(night|moon|moonlight|midnight|dark|stars?|lullaby|dream|dreams|sleep|owl|candle|lantern)\b/],
  ["dawn", /\b(dawn|sunrise|morning|dew|daybreak|first light|new day|awake|awaken)\b/],
  ["dusk", /\b(dusk|sunset|evening|twilight|golden hour|autumn|fading light|nightfall)\b/],
  ["day", /\b(day|sun|sunny|noon|summer|bright|afternoon|daylight)\b/],
];

const WEATHER_WORDS: [Weather, RegExp][] = [
  ["storm", /\b(storm|thunder|lightning|tempest|hurricane)\b/],
  ["rain", /\b(rain|raining|drizzle|monsoon|puddle|puddles|downpour|tears?|crying|cried)\b/],
  ["snow", /\b(snow|snowfall|winter|frost|frozen|ice|icy)\b/],
  ["fog", /\b(fog|foggy|mist|misty|haze|fade|faded|fading|memories|memory|ghost)\b/],
  ["wind", /\b(wind|breeze|gust|blow|blows|blowing|drift|drifting|whisper|whispers)\b/],
];

const MOOD_WORDS: [FilmMood, RegExp][] = [
  ["sad", /\b(sad|cry|cried|crying|tears?|lonely|alone|miss|missed|missing|lost|grief|loss|gone|hurt|pain|broken|empty|goodbye|ache|aching|sorrow|heavy)\b/g],
  ["joy", /\b(happy|joy|joyful|laugh|laughed|laughing|smile|smiled|bright|dance|danced|celebrat\w*|sunny|play|played|golden|giggle)\b/g],
  ["love", /\b(love|loved|loving|heart|kiss|kissed|hold|held|together|dear|beloved|tender|darling|embrace)\b/g],
  ["hope", /\b(hope|hopeful|dawn|morning|begin|began|new|heal|healed|healing|grow|grew|rise|spring|again|forgive|better|brave)\b/g],
  ["storm", /\b(anger|angry|rage|storm|thunder|fight|fought|fury|scream|screamed|burn|burned|burning|shatter\w*|loud|lightning)\b/g],
  ["calm", /\b(calm|quiet|still|peace|peaceful|breathe|breath|soft|gentle|silence|slow|rest|night|moon|dream)\b/g],
];

const ACTION_WORDS: [Action, RegExp][] = [
  ["run", /\b(run|ran|running|chase|chased|race|racing)\b/],
  ["dance", /\b(dance|danced|dancing|twirl|spin|spun|sway|swaying)\b/],
  ["hold_umbrella", /\b(umbrella)\b/],
  ["hold_lantern", /\b(lantern|candle|carry the light|lamp)\b/],
  ["hold_flower", /\b(pick|picked|bouquet|holding flowers|a flower)\b/],
  ["read", /\b(read|reading|write|writing|wrote|letter|diary|page)\b/],
  ["wave", /\b(wave|waved|waving|goodbye|farewell|leave|leaving|left)\b/],
  ["look_up", /\b(look up|looked up|gaze|gazed|wish|wished|stare at the sky|watch the stars|looking up)\b/],
  ["reach", /\b(reach|reached|reaching|touch the sky|hold out|stretch)\b/],
  ["head_down", /\b(cry|cried|crying|weep|weeping|tears?|alone|lonely|grief|sorrow|heavy|tired)\b/],
  ["sit", /\b(sit|sat|sitting|wait|waited|waiting|rest|resting|stay|stayed|bench)\b/],
  ["walk", /\b(walk|walked|walking|wander|wandered|stroll|step|steps|footsteps|journey|path|road)\b/],
];

function best<T>(low: string, table: [T, RegExp][], flags = false): { v: T; n: number } | null {
  let top: { v: T; n: number } | null = null;
  for (const [v, re] of table) {
    const r = flags ? new RegExp(re.source, "g") : new RegExp(re.source, "g");
    const n = (low.match(r) ?? []).length;
    if (n > 0 && (!top || n > top.n)) top = { v, n };
  }
  return top;
}

export function readMood(text: string): FilmMood {
  return best(text.toLowerCase(), MOOD_WORDS)?.v ?? "calm";
}

const DEFAULT_ACTION: Partial<Record<Kind, Action>> = {
  bird: "fly", owl: "perch", cat: "sit", dog: "walk", fish: "swim", butterfly: "fly",
  deer: "stand", fox: "stand", rabbit: "sit",
};

function defaultTime(mood: FilmMood): Time {
  return { sad: "night", joy: "day", hope: "dawn", love: "dusk", calm: "night", storm: "dusk" }[mood] as Time;
}

function defaultPlace(mood: FilmMood): Place {
  return { sad: "street", joy: "meadow", hope: "mountains", love: "garden", calm: "lake", storm: "shore" }[mood] as Place;
}

/** Read one stretch of words and say what should be on screen. */
function lookFor(text: string, mood: FilmMood, seed: number, carry: Kind | null): Look & { lead: Kind | null } {
  const low = text.toLowerCase();
  const place = best(low, PLACE_WORDS)?.v ?? defaultPlace(mood);
  const time = best(low, TIME_WORDS)?.v ?? defaultTime(mood);
  let weather = best(low, WEATHER_WORDS)?.v ?? (mood === "storm" ? "storm" : "clear");
  if (mood === "sad" && weather === "clear" && /\b(alone|lonely|miss|gone)\b/.test(low)) weather = "fog";

  const found: Kind[] = [];
  for (const [k, re] of KIND_WORDS) if (re.test(low) && !found.includes(k)) found.push(k);

  // "I", "me", "my" mean someone is there even when no person is named.
  const people = found.filter(isPerson);
  const first = /\b(i|me|my|mine|myself|i'm|i've|we|our|us)\b/.test(low);
  let lead: Kind | null = people[0] ?? carry;
  if (!lead && first) lead = (["girl", "boy", "woman", "man"] as Kind[])[seed % 4];
  if (lead && !people.length) found.unshift(lead);
  if (/\b(you|your|yours)\b/.test(low) && first && people.length < 2) {
    const other = (PEOPLE.filter((p) => p !== lead) as Kind[])[(seed >> 3) % 5];
    found.splice(1, 0, other);
  }

  // Props that imply things.
  if (place === "shore" && !found.includes("boat") && /\b(sail|boat|ship)\b/.test(low)) found.push("boat");
  if (time === "night" && !found.some((k) => ["lantern", "candle", "lamppost", "star"].includes(k)) && /\b(light|glow)\b/.test(low)) found.push("lantern");
  if (!found.length) found.push("tree");

  const picks = found.slice(0, 4);
  const spots = [0.5, 0.26, 0.74, 0.12];
  const subjects: Subject[] = picks.map((kind, i) => {
    let action: Action = DEFAULT_ACTION[kind] ?? "stand";
    if (isPerson(kind)) {
      action = best(low, ACTION_WORDS)?.v ?? (place === "road" ? "walk" : "stand");
      if (action === "hold_umbrella" && weather !== "rain" && weather !== "storm") action = "stand";
      if (kind === "elder" && action === "run") action = "walk";
    }
    if (isAnimal(kind) && kind === "bird" && /\b(perch|rest|sat|sit)\b/.test(low)) action = "perch";
    const lead = isPerson(kind) && i === picks.findIndex(isPerson);
    const depth: Depth = lead ? "near" : isPerson(kind) || isAnimal(kind) ? "mid" : kind === "tree" || kind === "cherry_tree" || kind === "house" ? "far" : "mid";
    return { kind, x: spots[i] ?? 0.5, depth, action, facing: (i % 2 ? -1 : 1) as 1 | -1 };
  });
  // A lead person stands near the middle-left, others fill in.
  const li = subjects.findIndex((s) => isPerson(s.kind));
  if (li > 0) [subjects[0].x, subjects[li].x] = [subjects[li].x, subjects[0].x];
  const finalSubjects = dedupeHeld(subjects);
  return { place, time, weather, mood, subjects: finalSubjects, lead: (finalSubjects.find((s) => isPerson(s.kind))?.kind as Kind) ?? null };
}

const CAMERA_CYCLE: Camera[] = ["push_in", "pan_right", "rise", "pull_out", "pan_left", "drift"];
const TRANSITION_CYCLE: Transition[] = ["fade", "wipe", "zoom", "petals", "fade", "flash", "wipe"];

function pickEmphasis(lines: string[]): string | undefined {
  const words = lines.join(" ").replace(/[^\p{L}\s'-]/gu, "").split(/\s+/).filter((w) => w.length > 4);
  if (!words.length) return undefined;
  return words.sort((a, b) => b.length - a.length)[0];
}

/** Our own reading, used when Gemini is busy or unavailable. */
export function localStoryboard(lyrics: string[], fullText: string): Storyboard {
  const seed = hash(fullText);
  const mood = readMood(fullText);
  const per = lyrics.length <= 4 ? 1 : 2;
  const shots: Shot[] = [];
  let carry: Kind | null = null;
  let last: Place | null = null;
  for (let from = 0, i = 0; from < lyrics.length && shots.length < 8; from += per, i++) {
    const to = Math.min(lyrics.length - 1, from + per - 1);
    const look = lookFor(lyrics.slice(from, to + 1).join(" "), mood, seed + i, carry);
    carry = look.lead ?? carry;
    const { lead: _lead, ...rest } = look;
    void _lead;
    if (last && rest.place === last && i % 2 === 1) rest.time = shots[shots.length - 1].time;
    last = rest.place;
    shots.push({
      ...rest, from, to,
      camera: CAMERA_CYCLE[(seed + i) % CAMERA_CYCLE.length],
      transition: i === 0 ? "fade" : TRANSITION_CYCLE[(seed + i) % TRANSITION_CYCLE.length],
      emphasis: pickEmphasis(lyrics.slice(from, to + 1)),
    });
  }
  const whole = lookFor(fullText, mood, seed, null);
  const { lead: _l2, ...key } = whole;
  void _l2;
  return { mood, key, shots, source: "local" };
}

/* ------------------------------- checking Gemini's answer ------------------------------ */

const num = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

function cleanSubjects(raw: unknown): Subject[] {
  if (!Array.isArray(raw)) return [];
  const out: Subject[] = [];
  for (const r of raw.slice(0, 5)) {
    const o = (r ?? {}) as Record<string, unknown>;
    if (!KINDS.includes(o.kind as Kind)) continue;
    const kind = o.kind as Kind;
    let action = pick(ACTIONS, o.action, DEFAULT_ACTION[kind] ?? "stand");
    if (!isPerson(kind) && !isAnimal(kind)) action = "stand";
    if (isAnimal(kind) && !["fly", "swim", "perch", "sit", "stand", "walk", "run", "sleep"].includes(action)) action = DEFAULT_ACTION[kind] ?? "stand";
    out.push({
      kind,
      x: num(o.x, 0.08, 0.92, 0.5),
      depth: pick(DEPTHS, o.depth, "mid"),
      action,
      facing: o.facing === "left" ? -1 : 1,
    });
  }
  return out;
}

function cleanLook(raw: unknown, mood: FilmMood): Look | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const subjects = dedupeHeld(cleanSubjects(o.subjects));
  if (!subjects.length) return null;
  return {
    place: pick(PLACES, o.place, defaultPlace(mood)),
    time: pick(TIMES, o.time, defaultTime(mood)),
    weather: pick(WEATHERS, o.weather, "clear"),
    mood: pick(MOOD_IDS, o.mood, mood),
    subjects,
  };
}

/** Turn whatever Gemini sent into a storyboard we trust, or null when it isn't usable. */
export function cleanStoryboard(raw: unknown, lineCount: number): Storyboard | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const mood = pick(MOOD_IDS, o.mood, "calm");
  const key = cleanLook(o.key, mood);
  if (!key || !Array.isArray(o.shots)) return null;
  const shots: Shot[] = [];
  let next = 0;
  for (const r of o.shots.slice(0, 9)) {
    const s = (r ?? {}) as Record<string, unknown>;
    const look = cleanLook(s, mood);
    if (!look) continue;
    // Shots must walk forward through the lines without gaps.
    const from = Math.min(lineCount - 1, Math.max(next, Math.round(num(s.from, 0, lineCount - 1, next))));
    const to = Math.min(lineCount - 1, Math.max(from, Math.round(num(s.to, 0, lineCount - 1, from))));
    next = to + 1;
    const emphasis = typeof s.emphasis === "string" && s.emphasis.trim() ? s.emphasis.trim().slice(0, 24) : undefined;
    shots.push({
      ...look, from, to,
      camera: pick(CAMERAS, s.camera, "drift"),
      transition: shots.length === 0 ? "fade" : pick(TRANSITIONS, s.transition, "fade"),
      emphasis,
    });
    if (next >= lineCount) break;
  }
  if (!shots.length) return null;
  // Any lines left over join the last shot rather than going unseen.
  shots[shots.length - 1].to = lineCount - 1;
  shots[0].from = 0;
  return { mood, key, shots, source: "gemini" };
}

/** Prompt for Gemini. */
export function imaginePrompts(lyrics: string[], kind: string, title?: string) {
  const list = (a: readonly string[]) => a.join(", ");
  const system = [
    "You are the storyboard artist for Sylph, a gentle writing garden. You turn a person's poem, story or quote into a short animated film told in drawings.",
    "Read it closely and imagine what it shows: the characters, creatures, objects, places, weather and time of day. Turn metaphors into one clear, concrete picture (for example 'my heart is a lantern' becomes a figure holding a lantern).",
    "Keep the main character the same kind of person across the shots. Open with a wide establishing shot, then move closer. Change the place only when the writing changes its setting.",
    "You can only use these names, exactly as written.",
    `kind: ${list(KINDS)}`,
    `place: ${list(PLACES)}`,
    `time: ${list(TIMES)}`,
    `weather: ${list(WEATHERS)}`,
    `mood: ${list(MOOD_IDS)}`,
    `action (people and animals only): ${list(ACTIONS)}`,
    `camera: ${list(CAMERAS)}`,
    `transition (into the shot): ${list(TRANSITIONS)}`,
    "depth: near, mid, far. x is where the subject stands across the frame, 0 left to 1 right. facing is left or right.",
    "Each shot covers lines from..to (inclusive, zero-based, in order, no gaps). Use 3 to 8 shots, each with 1 to 4 subjects. Put the main character in 'near' depth, near the middle, and give them an action that matches the words.",
    "emphasis is the single most important word from that shot's lines.",
    "key is the one image that holds the whole piece: the main subjects, place, time, weather and mood.",
    "Never show violence, injury, self-harm or anything frightening. When the writing is heavy, use gentle symbols such as rain, an empty bench, a lone lantern, or a small figure looking at the sky.",
  ].join("\n");
  const numbered = lyrics.map((l, i) => `${i}: ${l}`).join("\n");
  const user = `${title ? `Title: ${title}\n` : ""}Kind of writing: ${kind}\nLines:\n${numbered}`;
  return { system, user };
}
