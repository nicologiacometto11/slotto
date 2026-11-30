import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { clientSupabase } from "./supabase";

/** Id dell'utente collegato; altrimenti manda alla pagina di accesso. */
export async function utenteCollegato() {
  // Supabase legge l'ora per controllare la scadenza: Next lo permette solo
  // dopo aver dichiarato che si lavora a richiesta (i soli cookie non bastano)
  await connection();
  const supabase = await clientSupabase();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) redirect("/accedi");
  return id;
}
