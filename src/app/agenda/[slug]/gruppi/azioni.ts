"use server";

import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { creaSessioni, type EsitoSerie } from "@/db/gruppi";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { esito: EsitoSerie | null };

export async function programma(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return { esito: { ok: false, errore: "Non hai accesso a questa attività." } };
  const c = (await leggiConfigurazione(db, attivita.slug))!;
  const esito = await creaSessioni(
    db,
    c,
    {
      servizioId: testo("servizio"),
      giorno: testo("giorno"),
      ora: testo("ora"),
      settimane: Number(testo("settimane")),
      preferite: form.getAll("scelta").map(String).filter(Boolean),
    },
    new Date(),
  );
  return { esito };
}
