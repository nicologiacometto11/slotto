"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { accettaInvito } from "@/db/accessi";
import { clientSupabase } from "@/lib/supabase";
import { utenteAttuale } from "@/lib/utente";

export async function accetta(form: FormData) {
  const token = String(form.get("token"));
  const utente = await utenteAttuale();
  if (!utente) redirect(`/invito/${token}`);
  const esito = await accettaInvito(getDb(), token, utente, new Date());
  redirect(esito.ok ? `/agenda/${esito.slug}` : `/invito/${token}`);
}

export async function cambiaAccount(form: FormData) {
  const supabase = await clientSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect(`/invito/${String(form.get("token")).replace(/[^A-Za-z0-9_-]/g, "")}`);
}
