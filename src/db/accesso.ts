// Chi può gestire cosa: i membri la propria attività, il super admin tutte.
import { and, asc, eq, exists, or, sql } from "drizzle-orm";
import * as s from "./schema";
import type { Db } from "./tipi";

function consentite(db: Db, utenteId: string) {
  return or(
    exists(
      db
        .select({ uno: sql`1` })
        .from(s.membri)
        .where(and(eq(s.membri.attivitaId, s.attivita.id), eq(s.membri.utenteId, utenteId))),
    ),
    exists(
      db
        .select({ uno: sql`1` })
        .from(s.profili)
        .where(and(eq(s.profili.utenteId, utenteId), eq(s.profili.superAdmin, true))),
    ),
  );
}

export function attivitaAccessibili(db: Db, utenteId: string) {
  return db
    .select()
    .from(s.attivita)
    .where(consentite(db, utenteId))
    .orderBy(asc(s.attivita.nome));
}

export async function attivitaSeAccessibile(db: Db, utenteId: string, slug: string) {
  const [trovata] = await db
    .select()
    .from(s.attivita)
    .where(and(eq(s.attivita.slug, slug), consentite(db, utenteId)));
  return trovata ?? null;
}
