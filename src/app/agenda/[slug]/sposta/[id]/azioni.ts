"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { spostaDaAttivita } from "@/db/gestione";
import { utenteCollegato } from "@/lib/sessione";
import { spedisciDopo } from "@/lib/spedisci";
import { oggiRoma } from "@/lib/tempo";

export type Stato = { avviso: string | null };

export async function sposta(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return { avviso: "Non hai accesso a questa attività." };
  const id = testo("id");
  const data = testo("data");
  const esito = await spostaDaAttivita(
    db,
    attivita.id,
    id,
    data ? { data } : { inizio: new Date(testo("inizio")) },
    new Date(),
    // campo vuoto = come prima, se libero
    form.getAll("scelta").map(String).filter(Boolean),
  );
  if (!esito.ok)
    return {
      avviso: "Orario o scelta non più disponibili: la prenotazione non è cambiata. Riprova.",
    };
  spedisciDopo();
  redirect(`/agenda/${attivita.slug}?giorno=${oggiRoma(esito.inizio)}&spostata=${id}`);
}
