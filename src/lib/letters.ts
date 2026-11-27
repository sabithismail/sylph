import { getSupabase } from "./supabase";

export type Letter = { id: string; created_at: string; open_at: string; opened_at: string | null; body: string | null };

export async function fetchLetters(): Promise<Letter[]> {
  const { data } = (await getSupabase()?.rpc("my_letters")) ?? { data: null };
  return (data ?? []) as Letter[];
}

/** Returns an error message, or null on success. */
export async function sealLetter(body: string, openOn: Date): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Sign in to seal a letter.";
  const { error } = await sb.rpc("seal_letter", { letter_body: body, open_on: openOn.toISOString() });
  if (!error) return null;
  if (error.message.includes("bad_date")) return "Pick a date at least a day away, and within three years.";
  if (error.message.includes("too_many_letters")) return "You have 20 sealed letters. Open or remove one first.";
  return "Couldn't seal that letter. Please try again.";
}

export async function openLetter(id: string): Promise<void> {
  await getSupabase()?.rpc("mark_letter_opened", { lid: id });
}

export async function deleteLetter(id: string): Promise<boolean> {
  const { error } = (await getSupabase()?.rpc("delete_letter", { lid: id })) ?? { error: true };
  return !error;
}

export const isReady = (l: Letter) => new Date(l.open_at).getTime() <= Date.now() && !l.opened_at;
