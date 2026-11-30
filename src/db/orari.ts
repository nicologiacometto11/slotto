// Orari settimanali e chiusure di un'attività o di una sua risorsa.
// `risorsaId` null = vale per tutta l'attività.
import { and, asc, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { aggiungiGiorni, romaInUtc, validaGiorno } from "../lib/tempo";
import type { leggiConfigurazione } from "./configurazione";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;

const ORA = /^([01]\d|2[0-3]):[0-5]\d$/;

async function risorsaPropria(db: Db, attivitaId: string, risorsaId: string | null) {
  if (risorsaId === null) return true;
  if (!idValido(risorsaId)) return false;
  const [trovata] = await db
    .select({ id: s.risorse.id })
    .from(s.risorse)
    .where(and(eq(s.risorse.attivitaId, attivitaId), eq(s.risorse.id, risorsaId)));
  return Boolean(trovata);
}

/** Aggiunge la stessa fascia a uno o più giorni (1 = lunedì): tutti o nessuno. */
export async function aggiungiFascia(
  db: Db,
  attivitaId: string,
  risorsaId: string | null,
  giorni: number[],
  dalle: string,
  alle: string,
): Promise<Risultato> {
  if (!giorni.length || giorni.some((g) => !Number.isInteger(g) || g < 1 || g > 7))
    return errore("Scegli almeno un giorno.");
  if (!ORA.test(dalle) || !ORA.test(alle) || alle <= dalle)
    return errore("L'orario di fine deve essere dopo quello di inizio.");
  if (!(await risorsaPropria(db, attivitaId, risorsaId))) return NON_TROVATO;

  const esistenti = await db
    .select()
    .from(s.orari)
    .where(
      and(
        eq(s.orari.attivitaId, attivitaId),
        risorsaId === null ? isNull(s.orari.risorsaId) : eq(s.orari.risorsaId, risorsaId),
        inArray(s.orari.giornoSettimana, giorni),
      ),
    );
  // le fasce attaccate (13:00 fine, 13:00 inizio) vanno bene
  if (esistenti.some((o) => dalle < o.alle.slice(0, 5) && o.dalle.slice(0, 5) < alle))
    return errore("Si sovrappone a una fascia già presente in uno dei giorni scelti.");

  await db.insert(s.orari).values(
    [...new Set(giorni)].map((giornoSettimana) => ({
      attivitaId,
      risorsaId,
      giornoSettimana,
      dalle,
      alle,
    })),
  );
  return OK;
}

export async function eliminaFascia(db: Db, attivitaId: string, id: string): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .delete(s.orari)
    .where(and(eq(s.orari.attivitaId, attivitaId), eq(s.orari.id, id)))
    .returning({ id: s.orari.id });
  return righe.length ? OK : NON_TROVATO;
}

export type NuovaChiusura = {
  risorsaId: string | null;
  dal: string; // AAAA-MM-GG
  al: string; // compreso
  dalle: string; // vuoto = dall'inizio del primo giorno
  alle: string; // vuoto = fino alla fine dell'ultimo giorno
  motivo: string;
};

export async function aggiungiChiusura(
  db: Db,
  attivitaId: string,
  c: NuovaChiusura,
  adesso: Date,
): Promise<Risultato> {
  const al = c.al || c.dal;
  const motivo = c.motivo.trim();
  if (!validaGiorno(c.dal) || !validaGiorno(al)) return errore("Scegli le date.");
  if ((c.dalle && !ORA.test(c.dalle)) || (c.alle && !ORA.test(c.alle)))
    return errore("Orario non valido.");
  if (motivo.length > 200) return errore("Il motivo può avere al massimo 200 caratteri.");
  const inizio = romaInUtc(c.dal, c.dalle || "00:00");
  const fine = c.alle ? romaInUtc(al, c.alle) : romaInUtc(aggiungiGiorni(al, 1), "00:00");
  if (!inizio || !fine) return errore("Quell'ora non esiste per il cambio dell'ora legale.");
  if (fine <= inizio) return errore("La fine deve essere dopo l'inizio.");
  if (fine <= adesso) return errore("Il periodo è già passato.");
  if (!(await risorsaPropria(db, attivitaId, c.risorsaId))) return NON_TROVATO;

  await db
    .insert(s.chiusure)
    .values({ attivitaId, risorsaId: c.risorsaId, inizio, fine, motivo: motivo || null });
  return OK;
}

export async function eliminaChiusura(
  db: Db,
  attivitaId: string,
  id: string,
): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .delete(s.chiusure)
    .where(and(eq(s.chiusure.attivitaId, attivitaId), eq(s.chiusure.id, id)))
    .returning({ id: s.chiusure.id });
  return righe.length ? OK : NON_TROVATO;
}

/** Chiusure non ancora finite, con le prenotazioni confermate che ci cadono dentro. */
export async function chiusureFuture(db: Db, c: Configurazione, adesso: Date) {
  const attivitaId = c.attivita.id;
  const chiusure = await db
    .select()
    .from(s.chiusure)
    .where(and(eq(s.chiusure.attivitaId, attivitaId), gt(s.chiusure.fine, adesso)))
    .orderBy(asc(s.chiusure.inizio));
  const nomi = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));

  const elenco = [];
  for (const chiusura of chiusure) {
    const righe = await db
      .selectDistinct({
        id: s.prenotazioni.id,
        inizio: s.appuntamenti.inizio,
        cliente: s.clienti.nome,
      })
      .from(s.prenotazioni)
      .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
      .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
      .innerJoin(s.occupazioni, eq(s.occupazioni.appuntamentoId, s.appuntamenti.id))
      .where(
        and(
          eq(s.prenotazioni.attivitaId, attivitaId),
          inArray(s.prenotazioni.stato, ["confermata", "in_attesa"]),
          lt(s.appuntamenti.inizio, chiusura.fine),
          gt(s.appuntamenti.fine, chiusura.inizio),
          chiusura.risorsaId
            ? eq(s.occupazioni.risorsaId, chiusura.risorsaId)
            : undefined,
        ),
      )
      .orderBy(asc(s.appuntamenti.inizio));
    elenco.push({
      ...chiusura,
      risorsa: chiusura.risorsaId ? nomi.get(chiusura.risorsaId)! : null,
      prenotazioni: righe,
    });
  }
  return elenco;
}
