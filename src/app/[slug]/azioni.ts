"use server";

import { getDb } from "@/db";
import { prenotaGruppo } from "@/db/gruppi";
import { creaPrenotazione, type Esito } from "@/db/prenota";
import type { DatiCliente } from "@/lib/prenotazione";
import { spedisciDopo } from "@/lib/spedisci";

export type Stato = {
  valori: DatiCliente;
  esito: Esito | { ok: false; motivo: "errore" } | null;
};

// Chiamabile da chiunque: ogni valore viene ricontrollato in creaPrenotazione.
export async function prenota(_precedente: Stato, form: FormData): Promise<Stato> {
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const valori = {
    nome: testo("nome"),
    telefono: testo("telefono"),
    email: testo("email"),
    note: testo("note"),
  };
  try {
    const slug = testo("slug");
    const data = testo("data");
    const esito = data
      ? await prenotaGruppo(
          getDb(),
          {
            slug,
            appuntamentoId: data,
            partecipanti: Number(testo("partecipanti")),
            cliente: valori,
          },
          new Date(),
        )
      : await creaPrenotazione(
          getDb(),
          {
            slug,
            servizioId: testo("servizio"),
            inizio: new Date(testo("inizio")),
            cliente: valori,
          },
          new Date(),
        );
    spedisciDopo();
    return { valori, esito };
  } catch (errore) {
    console.error(errore);
    return { valori, esito: { ok: false, motivo: "errore" } };
  }
}
