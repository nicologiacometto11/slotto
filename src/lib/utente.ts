import "server-only";
import { connection } from "next/server";
import { clientSupabase } from "./supabase";

/** Chi è collegato, con la sua email; `null` se nessuno (senza reindirizzare). */
export async function utenteAttuale() {
  await connection();
  const { data } = await (await clientSupabase()).auth.getClaims();
  const { sub, email } = data?.claims ?? {};
  return sub && email ? { id: sub, email } : null;
}
