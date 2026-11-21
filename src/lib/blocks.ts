import { getSupabase } from "./supabase";

/** People the signed-in user has blocked: id and display name. */
export async function fetchBlocked(): Promise<{ id: string; name: string }[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("blocks").select("blocked_id");
  const ids = (data ?? []).map((r) => r.blocked_id as string);
  if (!ids.length) return [];
  const { data: ps } = await sb.from("profiles").select("id,display_name").in("id", ids);
  const names = new Map((ps ?? []).map((p) => [p.id as string, p.display_name as string]));
  return ids.map((id) => ({ id, name: names.get(id) ?? "A spirit" }));
}

export async function blockUser(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.rpc("block_user", { target: id });
  return !error;
}

export async function unblockUser(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from("blocks").delete().eq("blocked_id", id);
  return !error;
}
