"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import * as risorse from "@/db/risorse";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { errore: string | null };

export async function salva(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return { errore: "Non hai accesso a questa attività." };
  const a = attivita.id;
  const id = testo("id");

  const operazioni: Record<string, () => Promise<risorse.Risultato>> = {
    "nuovo-tipo": () => risorse.aggiungiTipo(db, a, testo("singolare"), testo("plurale")),
    "modifica-tipo": () =>
      risorse.modificaTipo(db, a, id, testo("singolare"), testo("plurale")),
    "elimina-tipo": () => risorse.eliminaTipo(db, a, id),
    "nuova-risorsa": () => risorse.aggiungiRisorsa(db, a, id, testo("nome")),
    "rinomina-risorsa": () => risorse.modificaRisorsa(db, a, id, { nome: testo("nome") }),
    "attiva-risorsa": () => risorse.modificaRisorsa(db, a, id, { attiva: true }),
    "disattiva-risorsa": () => risorse.modificaRisorsa(db, a, id, { attiva: false }),
  };
  const operazione = testo("operazione");
  if (!Object.hasOwn(operazioni, operazione)) return { errore: "Operazione sconosciuta." };

  const esito = await operazioni[operazione]();
  if (!esito.ok) return { errore: esito.errore };
  refresh();
  return { errore: null };
}
