import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// In sviluppo il modulo viene ricaricato: si riusa la stessa connessione.
const globale = globalThis as unknown as { pg?: postgres.Sql };

function connetti() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mancante (vedi .env.example)");
  return postgres(url, { max: 5 });
}

export function getDb() {
  globale.pg ??= connetti();
  return drizzle(globale.pg, { schema });
}
