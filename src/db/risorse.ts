// Categorie di risorse e risorse di un'attività. Ogni modifica filtra per
// `attivita_id`: un identificativo di un'altra attività non ha effetto.
import { and, eq, sql } from "drizzle-orm";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

export type { Risultato };

const NOME = errore("Scrivi un nome (massimo 60 caratteri).");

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
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .update(s.tipiRisorsa)
    .set({ nomeSingolare, nomePlurale })
    .where(tipo(attivitaId, id))
    .returning({ id: s.tipiRisorsa.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function eliminaTipo(db: Db, attivitaId: string, id: string): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;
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
    return errore("Questo gruppo contiene dei nomi o serve a un servizio: non si può eliminare.");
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
  if (!idValido(tipoId)) return NON_TROVATO;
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
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .update(s.risorse)
    .set(valori)
    .where(and(eq(s.risorse.attivitaId, attivitaId), eq(s.risorse.id, id)))
    .returning({ id: s.risorse.id });
  return righe.length ? OK : NON_TROVATO;
}

/**
 * Cancella una risorsa mai usata o usata solo da prenotazioni annullate.
 * Chi ha uno storico attivo si può solo disattivare.
 */
export async function eliminaRisorsa(
  db: Db,
  attivitaId: string,
  id: string,
): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;

  return db.transaction(async (tx): Promise<Risultato> => {
    const questa = and(eq(s.risorse.attivitaId, attivitaId), eq(s.risorse.id, id));
    // il blocco impedisce che arrivi una prenotazione mentre si cancella
    const [risorsa] = await tx.select().from(s.risorse).where(questa).for("update");
    if (!risorsa) return NON_TROVATO;

    const sue = and(
      eq(s.occupazioni.attivitaId, attivitaId),
      eq(s.occupazioni.risorsaId, id),
    );
    const [attiva] = await tx
      .select({ id: s.occupazioni.id })
      .from(s.occupazioni)
      .where(and(sue, eq(s.occupazioni.attiva, true)))
      .limit(1);
    if (attiva)
      return errore(`${risorsa.nome} ha prenotazioni attive: si può solo disattivare.`);

    // se è l'unico ammesso, il servizio finirebbe per accettare chiunque
    // con una query grezza il tipo delle righe va indicato a mano
    const esito: unknown = await tx.execute(sql`
      select sv.nome from servizi_risorse_ammesse x
      join servizi sv on sv.id = x.servizio_id
      where x.attivita_id = ${attivitaId} and x.risorsa_id = ${id}
        and not exists (
          select 1 from servizi_risorse_ammesse y
          join risorse r on r.id = y.risorsa_id
          where y.servizio_id = x.servizio_id and y.risorsa_id <> ${id}
            and r.tipo_id = ${risorsa.tipoId}
        )
      limit 1`);
    const [unico] = esito as { nome: string }[];
    if (unico)
      return errore(
        `${risorsa.nome} è l'unico scelto per il servizio «${unico.nome}»: modifica prima il servizio.`,
      );

    await tx.delete(s.occupazioni).where(sue);
    await tx.delete(s.risorse).where(questa);
    return OK;
  });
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
