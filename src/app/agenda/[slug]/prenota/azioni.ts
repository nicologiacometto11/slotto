"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { prenotaGruppo } from "@/db/gruppi";
import { creaPrenotazione } from "@/db/prenota";
import type { DatiCliente, Errori } from "@/lib/prenotazione";
import { utenteCollegato } from "@/lib/sessione";
import { spedisciDopo } from "@/lib/spedisci";
import { oggiRoma } from "@/lib/tempo";

export type Stato = { valori: DatiCliente; errori: Errori; avviso: string | null };

export async function inserisci(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const valori = {
    nome: testo("nome"),
    telefono: testo("telefono"),
    email: testo("email"),
    note: testo("note"),
  };
  const fallito = (avviso: string | null, errori: Errori = {}) => ({ valori, errori, avviso });

  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return fallito("Non hai accesso a questa attività.");
  const data = testo("data");
  const esito = data
    ? await prenotaGruppo(
        db,
        {
          slug: attivita.slug,
          appuntamentoId: data,
          partecipanti: Number(testo("partecipanti")),
          cliente: valori,
        },
        new Date(),
        { preferite: [] },
      )
    : await creaPrenotazione(
        db,
        {
          slug: attivita.slug,
          servizioId: testo("servizio"),
          inizio: new Date(testo("inizio")),
          cliente: valori,
        },
        new Date(),
        // campo vuoto = assegnazione automatica
        { preferite: form.getAll("scelta").map(String).filter(Boolean) },
      );
  if (!esito.ok)
    return esito.motivo === "dati"
      ? fallito(null, esito.errori)
      : fallito("Orario o scelta non più disponibili: controlla e riprova.");
  spedisciDopo();
  redirect(`/agenda/${attivita.slug}?giorno=${oggiRoma(esito.inizio)}`);
}
