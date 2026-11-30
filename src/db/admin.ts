// `npm run db:admin -- email`: rende super admin un utente già creato in
// Supabase (Authentication → Users).
import { existsSync } from "node:fs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { profili } from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Uso: npm run db:admin -- email");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mancante (vedi .env.example)");
  const client = postgres(url, { max: 1 });
  try {
    const db = drizzle(client);
    const [utente] = await db.execute<{ id: string }>(
      sql`select id from auth.users where lower(email) = lower(${email})`,
    );
    if (!utente) throw new Error(`Nessun utente con email ${email}: crealo prima in Supabase.`);
    await db
      .insert(profili)
      .values({ utenteId: utente.id, superAdmin: true })
      .onConflictDoUpdate({ target: profili.utenteId, set: { superAdmin: true } });
    console.log(`${email} ora è super admin.`);
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
