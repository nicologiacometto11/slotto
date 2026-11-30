"use server";

import { clientSupabase } from "@/lib/supabase";

/** Email di chi è collegato (solo la propria), o `null`. */
export async function emailCollegata() {
  const { data } = await (await clientSupabase()).auth.getClaims();
  return data?.claims.email ?? null;
}
