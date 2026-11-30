// Chi può gestire cosa: solo i membri di un'attività. Il super admin non vede
// i dati dei clienti, a meno che non sia aggiunto come membro.
import { and, asc, eq, getTableColumns } from "drizzle-orm";
import * as s from "./schema";
import type { Db } from "./tipi";

function delMembro(db: Db, utenteId: string, slug?: string) {
  return db
    .select({ ...getTableColumns(s.attivita), ruolo: s.membri.ruolo })
    .from(s.attivita)
    .innerJoin(s.membri, eq(s.membri.attivitaId, s.attivita.id))
    .where(
      and(
        eq(s.membri.utenteId, utenteId),
        slug === undefined ? undefined : eq(s.attivita.slug, slug),
      ),
    )
    .orderBy(asc(s.attivita.nome));
}

export function attivitaAccessibili(db: Db, utenteId: string) {
  return delMembro(db, utenteId);
}

export async function attivitaSeAccessibile(db: Db, utenteId: string, slug: string) {
  const [trovata] = await delMembro(db, utenteId, slug);
  return trovata ?? null;
}
