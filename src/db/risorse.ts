// Categorie di risorse e risorse di un'attività. Ogni modifica filtra per
// `attivita_id`: un identificativo di un'altra attività non ha effetto.
import { and, eq, sql } from "drizzle-orm";
import * as s from "./schema";
import type { Db } from "./tipi";

export type Risultato = { ok: true } | { ok: false; errore: string };

const OK: Risultato = { ok: true };
const errore = (testo: string): Risultato => ({ ok: false, errore: testo });
const NON_TROVATO = errore("Elemento non trovato: ricarica la pagina.");
const NOME = errore("Scrivi un nome (massimo 60 caratteri).");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pulisci(nome: string) {
  const n = nome.trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 60 ? n : null;
}

const tipo = (attivitaId: string, id: string) =>
  and(eq(s.tipiRisorsa.attivitaId, attivitaId), eq(s.tipiRisorsa.id, id));

export async function aggiungiTipo(
  db: Db,
  attivitaId: string,
  singolare: string,
  plurale: string,
): Promise<Risultato> {
  const nomeSingolare = pulisci(singolare);
  const nomePlurale = pulisci(plurale);
  if (!nomeSingolare || !nomePlurale) return NOME;
  await db.insert(s.tipiRisorsa).values({ attivitaId, nomeSingolare, nomePlurale });
  return OK;
}

export async function modificaTipo(
  db: Db,
  attivitaId: string,
  id: string,
  singolare: string,
  plurale: string,
): Promise<Risultato> {
  const nomeSingolare = pulisci(singolare);
  const nomePlurale = pulisci(plurale);
  if (!nomeSingolare || !nomePlurale) return NOME;
  if (!UUID.test(id)) return NON_TROVATO;
  const righe = await db
    .update(s.tipiRisorsa)
    .set({ nomeSingolare, nomePlurale })
    .where(tipo(attivitaId, id))
    .returning({ id: s.tipiRisorsa.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function eliminaTipo(db: Db, attivitaId: string, id: string): Promise<Risultato> {
  if (!UUID.test(id)) return NON_TROVATO;
  const [risorsa] = await db
    .select({ id: s.risorse.id })
    .from(s.risorse)
    .where(and(eq(s.risorse.attivitaId, attivitaId), eq(s.risorse.tipoId, id)))
    .limit(1);
  const [requisito] = await db
    .select({ id: s.serviziRequisiti.servizioId })
    .from(s.serviziRequisiti)
    .where(
      and(eq(s.serviziRequisiti.attivitaId, attivitaId), eq(s.serviziRequisiti.tipoId, id)),
    )
    .limit(1);
  if (risorsa || requisito)
    return errore("Questa categoria contiene risorse o serve a un servizio: non si può eliminare.");
  const righe = await db
    .delete(s.tipiRisorsa)
    .where(tipo(attivitaId, id))
    .returning({ id: s.tipiRisorsa.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function aggiungiRisorsa(
  db: Db,
  attivitaId: string,
  tipoId: string,
  nome: string,
): Promise<Risultato> {
  const pulito = pulisci(nome);
  if (!pulito) return NOME;
  if (!UUID.test(tipoId)) return NON_TROVATO;
  const [esiste] = await db
    .select({ id: s.tipiRisorsa.id })
    .from(s.tipiRisorsa)
    .where(tipo(attivitaId, tipoId));
  if (!esiste) return NON_TROVATO;
  await db.insert(s.risorse).values({ attivitaId, tipoId, nome: pulito });
  return OK;
}

/** Le risorse non si cancellano (restano nello storico): si disattivano. */
export async function modificaRisorsa(
  db: Db,
  attivitaId: string,
  id: string,
  modifica: { nome: string } | { attiva: boolean },
): Promise<Risultato> {
  let valori: { nome: string } | { attiva: boolean } = modifica;
  if ("nome" in modifica) {
    const nome = pulisci(modifica.nome);
    if (!nome) return NOME;
    valori = { nome };
  }
  if (!UUID.test(id)) return NON_TROVATO;
  const righe = await db
    .update(s.risorse)
    .set(valori)
    .where(and(eq(s.risorse.attivitaId, attivitaId), eq(s.risorse.id, id)))
    .returning({ id: s.risorse.id });
  return righe.length ? OK : NON_TROVATO;
}

/** Quante occupazioni attive non ancora finite ha ogni risorsa. */
export async function impegniFuturi(db: Db, attivitaId: string, adesso: Date) {
  const righe = await db
    .select({ id: s.occupazioni.risorsaId, quanti: sql<number>`count(*)::int` })
    .from(s.occupazioni)
    .where(
      and(
        eq(s.occupazioni.attivitaId, attivitaId),
        eq(s.occupazioni.attiva, true),
        sql`upper(${s.occupazioni.durante}) > ${adesso.toISOString()}::timestamptz`,
      ),
    )
    .groupBy(s.occupazioni.risorsaId);
  return new Map(righe.map((r) => [r.id, r.quanti]));
}
