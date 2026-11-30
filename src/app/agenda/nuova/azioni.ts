"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { creaAttivita } from "@/db/abbonamento";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { nome: string; slug: string; errore: string | null };

export async function crea(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: serve un utente collegato
  const utente = await utenteCollegato();
  const nome = String(form.get("nome") ?? "");
  const slug = String(form.get("slug") ?? "").trim();
  const accordo = form.get("accordo") === "si";
  const esito = await creaAttivita(getDb(), utente, nome, slug, new Date(), accordo);
  if (!esito.ok) return { nome, slug, errore: esito.errore };
  redirect(`/agenda/${slug}`);
}
