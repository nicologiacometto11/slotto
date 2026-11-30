import { and, eq, isNull } from "drizzle-orm";
import type { Cliente } from "../lib/prenotazione";
import * as s from "./schema";
import type { Db } from "./tipi";

/** Stessa persona (nome, telefono ed email uguali) = stessa scheda cliente. */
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
  const [nuovo] = await db
    .insert(s.clienti)
    .values({ attivitaId, nome, telefono, email })
    .returning({ id: s.clienti.id });
  return nuovo.id;
}
