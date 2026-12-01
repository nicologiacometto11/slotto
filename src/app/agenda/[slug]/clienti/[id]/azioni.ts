"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { salvaNota } from "@/db/clienti";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { errore: string | null; salvato?: boolean };

export async function salva(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return { errore: "Non hai accesso a questa attività." };
  const esito = await salvaNota(db, attivita.id, testo("id"), testo("nota"));
  if (!esito.ok) return { errore: esito.errore };
  refresh();
  return { errore: null, salvato: true };
}
