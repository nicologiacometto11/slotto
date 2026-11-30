// Cancellazione dei dati oltre il periodo dichiarato nelle informative.
import { and, isNull, lt, notExists, sql, eq } from "drizzle-orm";
import { MESI_CONSERVAZIONE } from "../lib/legale";
import * as s from "./schema";
import type { Db } from "./tipi";

export async function pulisciStorico(db: Db, adesso: Date) {
  const limite = new Date(adesso);
  limite.setUTCMonth(limite.getUTCMonth() - MESI_CONSERVAZIONE);

  // con gli appuntamenti spariscono prenotazioni, occupazioni e notifiche
  await db.delete(s.appuntamenti).where(lt(s.appuntamenti.fine, limite));
  await db.delete(s.clienti).where(
    and(
      lt(s.clienti.creatoIl, limite),
      notExists(
        db
          .select({ uno: sql`1` })
          .from(s.prenotazioni)
          .where(eq(s.prenotazioni.clienteId, s.clienti.id)),
      ),
    ),
  );
  await db.delete(s.chiusure).where(lt(s.chiusure.fine, limite));
  // inviti scaduti da oltre un mese e mai accettati
  const unMese = new Date(adesso.getTime() - 30 * 86_400_000);
  await db
    .delete(s.inviti)
    .where(and(isNull(s.inviti.accettatoIl), lt(s.inviti.scadeIl, unMese)));
}
