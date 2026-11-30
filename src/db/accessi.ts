// Collaboratori di un'attività e inviti via email.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

export const GIORNI_INVITO = 7;
const MAX_IN_ATTESA = 20;

const impronta = (token: string) => createHash("sha256").update(token).digest("hex");
const normalizza = (email: string) => email.trim().toLowerCase();

const aperto = (adesso: Date) =>
  and(isNull(s.inviti.accettatoIl), gt(s.inviti.scadeIl, adesso));

/** Crea (o rinnova) l'invito e torna il segreto da mettere nel link. */
export async function creaInvito(
  db: Db,
  attivitaId: string,
  emailScritta: string,
  adesso: Date,
): Promise<{ ok: true; token: string; email: string } | { ok: false; errore: string }> {
  const email = normalizza(emailScritta);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { ok: false, errore: "Scrivi un'email valida." };
  const attesa = await db
    .select({ email: s.inviti.email })
    .from(s.inviti)
    .where(and(eq(s.inviti.attivitaId, attivitaId), aperto(adesso)));
  if (attesa.length >= MAX_IN_ATTESA && !attesa.some((i) => i.email === email))
    return { ok: false, errore: "Hai troppi inviti in attesa: annullane qualcuno." };

  const token = randomBytes(32).toString("base64url");
  const valori = {
    improntaToken: impronta(token),
    scadeIl: new Date(adesso.getTime() + GIORNI_INVITO * 86_400_000),
    accettatoIl: null,
  };
  await db
    .insert(s.inviti)
    .values({ attivitaId, email, ...valori })
    .onConflictDoUpdate({ target: [s.inviti.attivitaId, s.inviti.email], set: valori });
  return { ok: true, token, email };
}

/** Invito ancora valido, o `null`. */
export async function leggiInvito(db: Db, token: string, adesso: Date) {
  const [invito] = await db
    .select({ email: s.inviti.email, attivita: s.attivita.nome })
    .from(s.inviti)
    .innerJoin(s.attivita, eq(s.attivita.id, s.inviti.attivitaId))
    .where(and(eq(s.inviti.improntaToken, impronta(token)), aperto(adesso)));
  return invito ?? null;
}

/** Vale solo per chi è collegato con l'email invitata. */
export function accettaInvito(
  db: Db,
  token: string,
  utente: { id: string; email: string },
  adesso: Date,
): Promise<{ ok: true; slug: string } | { ok: false; errore: string }> {
  return db.transaction(async (tx) => {
    const [invito] = await tx
      .select()
      .from(s.inviti)
      .where(and(eq(s.inviti.improntaToken, impronta(token)), aperto(adesso)))
      .for("update");
    if (!invito || invito.email !== normalizza(utente.email))
      return {
        ok: false as const,
        errore: "Questo invito non è valido per il tuo account o è scaduto.",
      };
    const { attivitaId } = invito;
    await tx
      .insert(s.membri)
      .values({ attivitaId, utenteId: utente.id, ruolo: "staff" })
      .onConflictDoNothing();
    await tx
      .update(s.inviti)
      .set({ accettatoIl: adesso })
      .where(and(eq(s.inviti.attivitaId, attivitaId), eq(s.inviti.id, invito.id)));
    const [a] = await tx.select().from(s.attivita).where(eq(s.attivita.id, attivitaId));
    return { ok: true as const, slug: a.slug };
  });
}

export async function elencoAccessi(db: Db, attivitaId: string, adesso: Date) {
  const righe: unknown = await db.execute(sql`
    select m.utente_id as "utenteId", m.ruolo, u.email
    from membri m left join auth.users u on u.id = m.utente_id
    where m.attivita_id = ${attivitaId}
    order by m.ruolo, u.email`);
  const inviti = await db
    .select({ id: s.inviti.id, email: s.inviti.email, scadeIl: s.inviti.scadeIl })
    .from(s.inviti)
    .where(and(eq(s.inviti.attivitaId, attivitaId), aperto(adesso)))
    .orderBy(s.inviti.email);
  return {
    membri: [...(righe as { utenteId: string; ruolo: "titolare" | "staff"; email: string | null }[])],
    inviti,
  };
}

export async function annullaInvito(db: Db, attivitaId: string, id: string): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .delete(s.inviti)
    .where(and(eq(s.inviti.attivitaId, attivitaId), eq(s.inviti.id, id)))
    .returning({ id: s.inviti.id });
  return righe.length ? OK : NON_TROVATO;
}

export async function rimuoviCollaboratore(
  db: Db,
  attivitaId: string,
  utenteId: string,
): Promise<Risultato> {
  if (!idValido(utenteId)) return NON_TROVATO;
  const righe = await db
    .delete(s.membri)
    .where(
      and(
        eq(s.membri.attivitaId, attivitaId),
        eq(s.membri.utenteId, utenteId),
        // il titolare non si può togliere
        eq(s.membri.ruolo, "staff"),
      ),
    )
    .returning({ id: s.membri.utenteId });
  return righe.length ? OK : errore("Si possono togliere solo i collaboratori.");
}
