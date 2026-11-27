import { getSupabase } from "./supabase";

export const PETALS = [
  { id: "felt", label: "I felt your words" },
  { id: "light", label: "Sending you light" },
  { id: "alone", label: "You're not alone" },
  { id: "proud", label: "Proud of you" },
  { id: "rest", label: "Rest gently" },
] as const;
export type PetalId = (typeof PETALS)[number]["id"];

export const petalLabel = (id: string | null) => PETALS.find((p) => p.id === id)?.label ?? "a petal";

/** Returns an error message, or null on success. */
export async function sendPetal(target: string, petal: PetalId): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Sign in to send petals.";
  const { error } = await sb.rpc("send_petal", { target, petal });
  if (!error) return null;
  if (error.message.includes("petal_already_sent")) return "You've already sent them a petal today.";
  if (error.message.includes("petal_limit")) return "That's all your petals for today. They'll grow back tomorrow.";
  return "Couldn't send that. Please try again.";
}
