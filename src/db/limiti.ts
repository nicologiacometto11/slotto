// Protezioni contro lo spam.
import { and, eq, gt, lt, sql, inArray } from "drizzle-orm";
import * as s from "./schema";
import type { Db } from "./tipi";

export const MAX_FUTURE_PER_TELEFONO = 5;

const inizioFinestra = (adesso: Date, durata: number) =>
  new Date(Math.floor(adesso.getTime() / durata) * durata);

/** Conta un tentativo: `false` se in questa finestra si è superato il massimo. */
export async function consuma(
  db: Db,
  chiave: string,
  massimo: number,
  durata: number,
  adesso: Date,
) {
  const [riga] = await db
    .insert(s.limiti)
    .values({ chiave, finestra: inizioFinestra(adesso, durata) })
    .onConflictDoUpdate({
      target: [s.limiti.chiave, s.limiti.finestra],
      set: { conteggio: sql`${s.limiti.conteggio} + 1` },
    })
    .returning({ conteggio: s.limiti.conteggio });
  return riga.conteggio <= massimo;
}

/** Per i tentativi che non hanno prodotto niente (es. orario già preso). */
export async function restituisci(db: Db, chiave: string, durata: number, adesso: Date) {
  await db
    .update(s.limiti)
    .set({ conteggio: sql`greatest(${s.limiti.conteggio} - 1, 0)` })
    .where(
      and(
        eq(s.limiti.chiave, chiave),
        eq(s.limiti.finestra, inizioFinestra(adesso, durata)),
      ),
    );
}

export async function pulisciLimiti(db: Db, adesso: Date) {
  await db
    .delete(s.limiti)
    .where(lt(s.limiti.finestra, new Date(adesso.getTime() - 2 * 86_400_000)));
}

/**
 * Il telefono ha già il massimo di prenotazioni future in questa attività? Va
 * chiamata dentro la transazione che crea la prenotazione. Si confrontano le
 * ultime 9 cifre, così il prefisso non aggira il limite.
 */
export async function troppeFuture(
  db: Db,
  attivitaId: string,
  telefono: string,
  adesso: Date,
) {
  const coda = telefono.slice(-9);
  // due richieste insieme per lo stesso numero passano una alla volta
  await db.execute(sql`select pg_advisory_xact_lock(hashtext(${`${attivitaId}:${coda}`}))`);
  const [r] = await db
    .select({ quante: sql<number>`count(*)::int` })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
    .where(
      and(
        eq(s.prenotazioni.attivitaId, attivitaId),
        inArray(s.prenotazioni.stato, ["confermata", "in_attesa"]),
        gt(s.appuntamenti.inizio, adesso),
        sql`right(${s.clienti.telefono}, 9) = ${coda}`,
      ),
    );
  return r.quante >= MAX_FUTURE_PER_TELEFONO;
}
