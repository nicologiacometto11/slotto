// Clienti di un'attività: schede, storico e note private. Una "persona" può
// avere più righe (per esempio con email diverse): vedi `lib/clienti.ts`.
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { chiavePersona, MAX_NOTA, pulisciNota, raggruppa } from "../lib/clienti";
import type { Cliente } from "../lib/prenotazione";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

/** Le righe della stessa attività con lo stesso numero (poi si filtra per nome). */
async function stessaPersona(db: Db, attivitaId: string, nome: string, telefono: string | null) {
  const coda = (telefono ?? "").replace(/\D/g, "").slice(-9);
  const righe = await db
    .select()
    .from(s.clienti)
    .where(
      and(
        eq(s.clienti.attivitaId, attivitaId),
        sql`right(regexp_replace(coalesce(${s.clienti.telefono}, ''), '[^0-9]', '', 'g'), 9) = ${coda}`,
      ),
    );
  const chiave = chiavePersona(nome, telefono);
  return righe.filter((r) => chiavePersona(r.nome, r.telefono) === chiave);
}

/** Stesso nome, telefono ed email = stessa riga. */
export async function schedaCliente(
  db: Db,
  attivitaId: string,
  { nome, telefono, email }: Cliente,
) {
  const [esiste] = await db
    .select({ id: s.clienti.id })
    .from(s.clienti)
    .where(
      and(
        eq(s.clienti.attivitaId, attivitaId),
        eq(s.clienti.telefono, telefono),
        eq(s.clienti.nome, nome),
        email ? eq(s.clienti.email, email) : isNull(s.clienti.email),
      ),
    )
    .limit(1);
  if (esiste) return esiste.id;
  // la nota segue la persona anche sulla riga nuova
  const nota = (await stessaPersona(db, attivitaId, nome, telefono)).find(
    (r) => r.notaPrivata,
  )?.notaPrivata;
  const [nuovo] = await db
    .insert(s.clienti)
    .values({ attivitaId, nome, telefono, email, notaPrivata: nota })
    .returning({ id: s.clienti.id });
  return nuovo.id;
}

/** Tutte le persone dell'attività, con quante assenze hanno. */
export async function leggiPersone(db: Db, attivitaId: string) {
  const righe = await db.select().from(s.clienti).where(eq(s.clienti.attivitaId, attivitaId));
  const assenze = await db
    .select({ id: s.prenotazioni.clienteId, quante: sql<number>`count(*)::int` })
    .from(s.prenotazioni)
    .where(
      and(eq(s.prenotazioni.attivitaId, attivitaId), eq(s.prenotazioni.stato, "no_show")),
    )
    .groupBy(s.prenotazioni.clienteId);
  return raggruppa(righe).map((p) => ({
    ...p,
    assenze: assenze.filter((a) => p.ids.includes(a.id)).reduce((n, a) => n + a.quante, 0),
  }));
}

/** La scheda di una persona di questa attività; `null` se non c'è. */
export async function leggiScheda(db: Db, attivitaId: string, id: string) {
  if (!idValido(id)) return null;
  const [riga] = await db
    .select()
    .from(s.clienti)
    .where(and(eq(s.clienti.attivitaId, attivitaId), eq(s.clienti.id, id)));
  if (!riga) return null;
  const [persona] = raggruppa(
    await stessaPersona(db, attivitaId, riga.nome, riga.telefono),
  );
  const storico = await db
    .select({
      id: s.prenotazioni.id,
      stato: s.prenotazioni.stato,
      partecipanti: s.prenotazioni.nPartecipanti,
      note: s.prenotazioni.note,
      disdettaClienteIl: s.prenotazioni.disdettaClienteIl,
      rifiutataIl: s.prenotazioni.rifiutataIl,
      scadutaIl: s.prenotazioni.scadutaIl,
      inizio: s.appuntamenti.inizio,
      servizio: s.servizi.nome,
    })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
    .where(
      and(
        eq(s.prenotazioni.attivitaId, attivitaId),
        inArray(s.prenotazioni.clienteId, persona.ids),
      ),
    )
    .orderBy(desc(s.appuntamenti.inizio));
  return { persona, storico };
}

/** Salva la nota privata su tutte le righe della persona. */
export async function salvaNota(
  db: Db,
  attivitaId: string,
  id: string,
  testo: string,
): Promise<Risultato> {
  const nota = pulisciNota(testo);
  if (!nota) return errore(`La nota può avere al massimo ${MAX_NOTA} caratteri.`);
  const scheda = await leggiScheda(db, attivitaId, id);
  if (!scheda) return NON_TROVATO;
  await db
    .update(s.clienti)
    .set({ notaPrivata: nota.nota })
    .where(
      and(
        eq(s.clienti.attivitaId, attivitaId),
        inArray(s.clienti.id, scheda.persona.ids),
        // niente scritture inutili quando non c'è niente da togliere
        nota.nota === null ? isNotNull(s.clienti.notaPrivata) : undefined,
      ),
    );
  return OK;
}
