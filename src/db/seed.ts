// `npm run db:seed`: inserisce le attività demo mancanti.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { creaAttivitaDemo, DEMO } from "./demo";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mancante (vedi .env.example)");
  const client = postgres(url, { max: 1 });
  try {
    const db = drizzle(client);
    for (const demo of DEMO) {
      const creata = await creaAttivitaDemo(db, demo);
      console.log(`${demo.nome}: ${creata ? "creata" : "c'era già, non toccata"}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore);
  process.exit(1);
});
