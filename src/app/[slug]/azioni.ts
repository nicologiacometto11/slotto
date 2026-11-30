"use server";

import { getDb } from "@/db";
import { creaPrenotazione, type Esito } from "@/db/prenota";
import type { DatiCliente } from "@/lib/prenotazione";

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
    const esito = await creaPrenotazione(
      getDb(),
      {
        slug: testo("slug"),
        servizioId: testo("servizio"),
        inizio: new Date(testo("inizio")),
        cliente: valori,
      },
      new Date(),
    );
    return { valori, esito };
  } catch (errore) {
    console.error(errore);
    return { valori, esito: { ok: false, motivo: "errore" } };
  }
}
