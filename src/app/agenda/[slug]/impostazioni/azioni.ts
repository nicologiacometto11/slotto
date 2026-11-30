"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { salvaConferma, salvaPreavviso } from "@/db/gestione";
import * as orari from "@/db/orari";
import * as risorse from "@/db/risorse";
import * as servizi from "@/db/servizi";
import { operazionePermessa } from "@/lib/permessi";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { errore: string | null; salvato?: boolean };

export async function salva(_precedente: Stato, form: FormData): Promise<Stato> {
  // chiamabile da chiunque: prima di tutto si controlla chi è
  const utente = await utenteCollegato();
  const db = getDb();
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const attivita = await attivitaSeAccessibile(db, utente, testo("slug"));
  if (!attivita) return { errore: "Non hai accesso a questa attività." };
  const a = attivita.id;
  const id = testo("id");
  // campo "risorsa" vuoto = tutta l'attività
  const risorsa = testo("risorsa") || null;

  // "serve" = gruppi spuntati; quantità e conteggio sono nelle opzioni avanzate
  const datiServizio = (): servizi.DatiServizio => ({
    nome: testo("nome"),
    durata: testo("durata"),
    pausa: testo("pausa"),
    prezzo: testo("prezzo"),
    posti: testo("posti") || "1",
    anticipoOre: testo("anticipo"),
    passo: testo("passo"),
    requisiti: form.getAll("serve").map((valore) => {
      const tipoId = String(valore);
      return {
        tipoId,
        quantita: Number(testo(`q-${tipoId}`) || 1),
        per: (testo(`per-${tipoId}`) || "sessione") as servizi.Requisito["per"],
      };
    }),
    ammesse: form.getAll("ammessa").map(String),
  });

  const operazioni: Record<string, () => Promise<risorse.Risultato>> = {
    "nuovo-tipo": () => risorse.aggiungiTipo(db, a, testo("singolare"), testo("plurale")),
    "modifica-tipo": () =>
      risorse.modificaTipo(db, a, id, testo("singolare"), testo("plurale")),
    "elimina-tipo": () => risorse.eliminaTipo(db, a, id),
    "nuova-risorsa": () => risorse.aggiungiRisorsa(db, a, id, testo("nome")),
    "elimina-risorsa": () => risorse.eliminaRisorsa(db, a, id),
    "rinomina-risorsa": () => risorse.modificaRisorsa(db, a, id, { nome: testo("nome") }),
    "attiva-risorsa": () => risorse.modificaRisorsa(db, a, id, { attiva: true }),
    "disattiva-risorsa": () => risorse.modificaRisorsa(db, a, id, { attiva: false }),
    preavviso: () => salvaPreavviso(db, a, testo("ore")),
    conferma: () => salvaConferma(db, a, testo("conferma")),
    "nuova-fascia": () =>
      orari.aggiungiFascia(
        db,
        a,
        risorsa,
        form.getAll("giorno").map(Number),
        testo("dalle"),
        testo("alle"),
      ),
    "elimina-fascia": () => orari.eliminaFascia(db, a, id),
    "nuova-chiusura": () =>
      orari.aggiungiChiusura(
        db,
        a,
        {
          risorsaId: risorsa,
          dal: testo("dal"),
          al: testo("al"),
          dalle: testo("dalle"),
          alle: testo("alle"),
          motivo: testo("motivo"),
        },
        new Date(),
      ),
    "elimina-chiusura": () => orari.eliminaChiusura(db, a, id),
    "nuovo-servizio": () => servizi.salvaServizio(db, a, null, datiServizio()),
    "modifica-servizio": () => servizi.salvaServizio(db, a, id, datiServizio()),
    "attiva-servizio": () => servizi.attivaServizio(db, a, id, true),
    "disattiva-servizio": () => servizi.attivaServizio(db, a, id, false),
  };
  const operazione = testo("operazione");
  if (!Object.hasOwn(operazioni, operazione)) return { errore: "Operazione sconosciuta." };
  if (!operazionePermessa(attivita.ruolo, operazione))
    return { errore: "Solo il titolare può fare questa modifica." };

  const esito = await operazioni[operazione]();
  if (!esito.ok) return { errore: esito.errore };
  refresh();
  return { errore: null, salvato: true };
}
