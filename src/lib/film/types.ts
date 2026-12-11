// The fixed vocabulary Sylph can draw. The storyboard (from Gemini or from our own reading of the words)
// may only use these names, so nothing unexpected ever reaches the canvas.

export const PEOPLE = ["girl", "boy", "woman", "man", "child", "elder"] as const;
export const ANIMALS = ["bird", "owl", "cat", "dog", "fish", "butterfly", "deer", "fox", "rabbit"] as const;
export const THINGS = [
  "tree", "cherry_tree", "house", "lantern", "candle", "boat", "lamppost", "bench", "balloon",
  "kite", "book", "letter", "heart", "bicycle", "swing", "flowers", "umbrella", "star",
] as const;
export const KINDS = [...PEOPLE, ...ANIMALS, ...THINGS] as const;
export const PLACES = ["meadow", "forest", "shore", "mountains", "street", "room", "garden", "lake", "sky", "road", "village"] as const;
export const TIMES = ["dawn", "day", "dusk", "night"] as const;
export const WEATHERS = ["clear", "rain", "snow", "fog", "storm", "wind"] as const;
export const MOOD_IDS = ["calm", "sad", "joy", "love", "hope", "storm"] as const;
export const ACTIONS = [
  "stand", "walk", "run", "sit", "look_up", "reach", "dance", "hold_lantern", "hold_umbrella",
  "hold_flower", "read", "head_down", "wave", "fly", "swim", "perch", "sleep",
] as const;
export const CAMERAS = ["push_in", "pull_out", "pan_left", "pan_right", "rise", "drift"] as const;
export const TRANSITIONS = ["cut", "fade", "wipe", "zoom", "petals", "flash"] as const;
export const DEPTHS = ["near", "mid", "far"] as const;

export type Person = (typeof PEOPLE)[number];
export type Kind = (typeof KINDS)[number];
export type Place = (typeof PLACES)[number];
export type Time = (typeof TIMES)[number];
export type Weather = (typeof WEATHERS)[number];
export type FilmMood = (typeof MOOD_IDS)[number];
export type Action = (typeof ACTIONS)[number];
export type Camera = (typeof CAMERAS)[number];
export type Transition = (typeof TRANSITIONS)[number];
export type Depth = (typeof DEPTHS)[number];

export type Subject = {
  kind: Kind;
  /** 0 (left) to 1 (right) across the frame */
  x: number;
  depth: Depth;
  action: Action;
  /** 1 faces right, -1 faces left */
  facing: 1 | -1;
};

export type Look = {
  place: Place;
  time: Time;
  weather: Weather;
  mood: FilmMood;
  subjects: Subject[];
};

export type Shot = Look & {
  /** inclusive indexes into the lyric lines this shot carries */
  from: number;
  to: number;
  camera: Camera;
  transition: Transition;
  emphasis?: string;
};

export type Storyboard = {
  mood: FilmMood;
  /** the single image that holds the whole piece (used for the still picture) */
  key: Look;
  shots: Shot[];
  source: "gemini" | "local";
};

export const isPerson = (k: Kind): k is Person => (PEOPLE as readonly string[]).includes(k);
export const isAnimal = (k: Kind) => (ANIMALS as readonly string[]).includes(k);
