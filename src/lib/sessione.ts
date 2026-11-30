import "server-only";
import { redirect } from "next/navigation";
import { clientSupabase } from "./supabase";

/** Id dell'utente collegato; altrimenti manda alla pagina di accesso. */
export async function utenteCollegato() {
  const supabase = await clientSupabase();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) redirect("/accedi");
  return id;
}
