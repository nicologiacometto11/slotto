import { asc, eq } from "drizzle-orm";
import type { Db } from "./tipi";
import * as s from "./schema";

/** Configurazione di una sola attività: ogni query filtra per `attivita_id`. */
export async function leggiConfigurazione(db: Db, slug: string) {
  const [attivita] = await db
    .select()
    .from(s.attivita)
    .where(eq(s.attivita.slug, slug));
  if (!attivita) return null;
  const id = attivita.id;

  // in sequenza: `db` può essere una transazione (una sola connessione)
  const tipi = await db
    .select()
    .from(s.tipiRisorsa)
    .where(eq(s.tipiRisorsa.attivitaId, id))
    .orderBy(asc(s.tipiRisorsa.nomePlurale));
  const risorse = await db
    .select()
    .from(s.risorse)
    .where(eq(s.risorse.attivitaId, id))
    .orderBy(asc(s.risorse.nome));
  const servizi = await db
    .select()
    .from(s.servizi)
    .where(eq(s.servizi.attivitaId, id))
    .orderBy(asc(s.servizi.nome));
  const requisiti = await db
    .select()
    .from(s.serviziRequisiti)
    .where(eq(s.serviziRequisiti.attivitaId, id));
  const orari = await db
    .select()
    .from(s.orari)
    .where(eq(s.orari.attivitaId, id))
    .orderBy(asc(s.orari.giornoSettimana), asc(s.orari.dalle));

  return {
    attivita,
    tipi: tipi.map((t) => ({
      ...t,
      risorse: risorse.filter((r) => r.tipoId === t.id),
    })),
    servizi: servizi.map((servizio) => ({
      ...servizio,
      requisiti: requisiti
        .filter((r) => r.servizioId === servizio.id)
        .map((r) => ({ ...r, tipo: tipi.find((t) => t.id === r.tipoId)! })),
    })),
    orari,
  };
}
