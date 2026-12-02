export type Comfort = { text: "normal" | "large" | "xl"; font: "default" | "readable"; calm: boolean; quiet: boolean };

export const COMFORT_KEY = "sylph-comfort";
export const DEFAULT_COMFORT: Comfort = { text: "normal", font: "default", calm: false, quiet: false };

export function loadComfort(): Comfort {
  try {
    const c = JSON.parse(localStorage.getItem(COMFORT_KEY) ?? "{}") as Partial<Comfort>;
    return {
      text: c.text === "large" || c.text === "xl" ? c.text : "normal",
      font: c.font === "readable" ? "readable" : "default",
      calm: c.calm === true,
      quiet: c.quiet === true,
    };
  } catch {
    return DEFAULT_COMFORT;
  }
}

/** Reflect the settings as attributes on <html>; the stylesheet does the rest. */
export function applyComfort(c: Comfort) {
  const d = document.documentElement;
  const set = (k: string, v: string | null) => (v ? d.setAttribute(k, v) : d.removeAttribute(k));
  set("data-text", c.text === "normal" ? null : c.text);
  set("data-font", c.font === "readable" ? "readable" : null);
  set("data-calm", c.calm ? "1" : null);
  set("data-quiet", c.quiet ? "1" : null);
}

export function saveComfort(c: Comfort) {
  try {
    localStorage.setItem(COMFORT_KEY, JSON.stringify(c));
  } catch {
    /* applies for this visit only */
  }
  applyComfort(c);
}
