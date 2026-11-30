// Dati che l'attività mostra ai clienti.
import { eq } from "drizzle-orm";
import { errore, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

export type DatiAttivita = { nome: string; indirizzo: string; telefono: string };

const pulisci = (t: string) => t.trim().replace(/\s+/g, " ");

export async function salvaDati(
  db: Db,
  attivitaId: string,
  dati: DatiAttivita,
): Promise<Risultato> {
  const nome = pulisci(dati.nome);
  const indirizzo = pulisci(dati.indirizzo);
  const telefono = pulisci(dati.telefono);
  if (nome.length < 2 || nome.length > 80)
    return errore("Scrivi il nome dell'attività (da 2 a 80 caratteri).");
  if (indirizzo.length > 200) return errore("L'indirizzo può avere al massimo 200 caratteri.");
  const cifre = telefono.replace(/[\s./()-]/g, "");
  if (telefono && !/^\+?\d{6,15}$/.test(cifre))
    return errore("Scrivi un numero di telefono valido.");
  await db
    .update(s.attivita)
    .set({ nome, indirizzo: indirizzo || null, telefono: telefono || null })
    .where(eq(s.attivita.id, attivitaId));
  return OK;
}

/** Imposta (o toglie) il logo e torna l'indirizzo di quello precedente. */
export function salvaLogo(db: Db, attivitaId: string, url: string | null) {
  return db.transaction(async (tx) => {
    const questa = eq(s.attivita.id, attivitaId);
    const [prima] = await tx
      .select({ url: s.attivita.logoUrl })
      .from(s.attivita)
      .where(questa)
      .for("update");
    await tx.update(s.attivita).set({ logoUrl: url }).where(questa);
    return prima?.url ?? null;
  });
}
