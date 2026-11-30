import { and, eq, sql } from "drizzle-orm";
import { GIORNI_PROVA, slugValido } from "../lib/abbonamento";
import { VERSIONE_DOCUMENTI } from "../lib/legale";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

/** Registrazione autonoma: una sola attività da titolare per utente. */
export async function creaAttivita(
  db: Db,
  utenteId: string,
  nome: string,
  slug: string,
  adesso: Date,
  accettaAccordo: boolean,
): Promise<Risultato> {
  if (!accettaAccordo)
    return errore("Per continuare devi accettare l'accordo sul trattamento dei dati.");
  const pulito = nome.trim().replace(/\s+/g, " ");
  if (pulito.length < 2 || pulito.length > 80)
    return errore("Scrivi il nome dell'attività (da 2 a 80 caratteri).");
  if (!slugValido(slug))
    return errore(
      "L'indirizzo va da 3 a 40 caratteri: lettere minuscole, numeri e trattini. Alcune parole sono riservate.",
    );

  return db.transaction(async (tx): Promise<Risultato> => {
    // due invii insieme dello stesso utente passano uno alla volta
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${utenteId}))`);
    const [giaTitolare] = await tx
      .select({ id: s.membri.attivitaId })
      .from(s.membri)
      .where(and(eq(s.membri.utenteId, utenteId), eq(s.membri.ruolo, "titolare")))
      .limit(1);
    if (giaTitolare) return errore("Hai già un'attività collegata a questo account.");

    const [nuova] = await tx
      .insert(s.attivita)
      .values({
        nome: pulito,
        slug,
        accordoVersione: VERSIONE_DOCUMENTI,
        accordoAccettatoIl: adesso,
        provaFinoAl: new Date(adesso.getTime() + GIORNI_PROVA * 86_400_000),
      })
      .onConflictDoNothing({ target: s.attivita.slug })
      .returning({ id: s.attivita.id });
    if (!nuova) return errore("Questo indirizzo è già usato: scegline un altro.");
    await tx.insert(s.membri).values({ attivitaId: nuova.id, utenteId, ruolo: "titolare" });
    return OK;
  });
}

export const DURATE_MESI = [1, 12];

/** Aggiunge mesi partendo dalla scadenza più lontana (prova compresa) o da adesso. */
export async function prolungaAbbonamento(
  db: Db,
  attivitaId: string,
  mesi: number,
  adesso: Date,
): Promise<Risultato> {
  if (!idValido(attivitaId) || !DURATE_MESI.includes(mesi)) return NON_TROVATO;
  const a = s.attivita;
  const righe = await db
    .update(a)
    .set({
      abbonamentoFinoAl: sql`greatest(${a.abbonamentoFinoAl}, ${a.provaFinoAl}, ${adesso.toISOString()}::timestamptz) + make_interval(months => ${mesi}::int)`,
    })
    .where(eq(a.id, attivitaId))
    .returning({ id: a.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function togliAbbonamento(db: Db, attivitaId: string): Promise<Risultato> {
  if (!idValido(attivitaId)) return NON_TROVATO;
  const righe = await db
    .update(s.attivita)
    .set({ abbonamentoFinoAl: null })
    .where(eq(s.attivita.id, attivitaId))
    .returning({ id: s.attivita.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function superAdmin(db: Db, utenteId: string) {
  const [profilo] = await db
    .select()
    .from(s.profili)
    .where(and(eq(s.profili.utenteId, utenteId), eq(s.profili.superAdmin, true)));
  return Boolean(profilo);
}
