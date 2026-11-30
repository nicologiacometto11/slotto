"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { AZIONI, type Azione, cambiaStato } from "@/db/agenda";
import { annullaSessione } from "@/db/gruppi";
import { utenteCollegato } from "@/lib/sessione";
import { spedisciDopo } from "@/lib/spedisci";

export async function cambia(form: FormData) {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const attivita = await attivitaSeAccessibile(db, utente, String(form.get("slug")));
  const azione = String(form.get("azione"));
  if (!attivita || !Object.hasOwn(AZIONI, azione)) return;
  await cambiaStato(db, attivita.id, String(form.get("id")), azione as Azione, new Date());
  spedisciDopo();
  refresh();
}

export async function annullaData(form: FormData) {
  const utente = await utenteCollegato();
  const db = getDb();
  const attivita = await attivitaSeAccessibile(db, utente, String(form.get("slug")));
  if (!attivita) return;
  await annullaSessione(db, attivita.id, String(form.get("id")), new Date());
  spedisciDopo();
  refresh();
}
