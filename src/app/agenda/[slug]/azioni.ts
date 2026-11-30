"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { AZIONI, type Azione, cambiaStato } from "@/db/agenda";
import { utenteCollegato } from "@/lib/sessione";

export async function cambia(form: FormData) {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const attivita = await attivitaSeAccessibile(db, utente, String(form.get("slug")));
  const azione = String(form.get("azione"));
  if (!attivita || !Object.hasOwn(AZIONI, azione)) return;
  await cambiaStato(db, attivita.id, String(form.get("id")), azione as Azione, new Date());
  refresh();
}
