// `npm run db:membro -- email slug [titolare|staff]`: dà a un utente già creato
// in Supabase l'accesso all'agenda di un'attività.
import { existsSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const [email, slug, ruolo = "titolare"] = process.argv.slice(2);
  if (!email || !slug || (ruolo !== "titolare" && ruolo !== "staff"))
    throw new Error("Uso: npm run db:membro -- email slug [titolare|staff]");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mancante (vedi .env.example)");
  const client = postgres(url, { max: 1 });
  try {
    const db = drizzle(client);
    const [utente] = await db.execute<{ id: string }>(
      sql`select id from auth.users where lower(email) = lower(${email})`,
    );
    if (!utente) throw new Error(`Nessun utente con email ${email}: crealo prima in Supabase.`);
    const [attivita] = await db.select().from(s.attivita).where(eq(s.attivita.slug, slug));
    if (!attivita) throw new Error(`Nessuna attività con slug ${slug}.`);
    await db
      .insert(s.membri)
      .values({ attivitaId: attivita.id, utenteId: utente.id, ruolo })
      .onConflictDoUpdate({
        target: [s.membri.attivitaId, s.membri.utenteId],
        set: { ruolo },
      });
    console.log(`${email} ora è ${ruolo} di ${attivita.nome}.`);
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
