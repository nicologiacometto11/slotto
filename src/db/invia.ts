// `npm run email:invia`: spedisce le email in coda (compresi i promemoria scaduti).
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { postino } from "../lib/posta";
import { scadiRichieste } from "./agenda";
import { inviaNotifiche } from "./notifiche";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const url = process.env.DATABASE_URL;
  const p = postino();
  if (!url || !p)
    throw new Error("Servono DATABASE_URL, RESEND_API_KEY e SITO_URL (vedi .env.example)");
  const client = postgres(url, { max: 1 });
  try {
    await scadiRichieste(drizzle(client), new Date());
    const esito = await inviaNotifiche(drizzle(client), new Date(), p);
    console.log(`Spedite: ${esito.spedite} · non riuscite: ${esito.fallite}`);
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
