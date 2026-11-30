// `npm run db:esporta -- indirizzo`: salva i dati di un'attività in
// esportazioni/<indirizzo>-<data>/, da consegnare al titolare.
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { oggiRoma } from "../lib/tempo";
import { esportaAttivita } from "./chiusura";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const slug = process.argv[2];
  if (!slug) throw new Error("Uso: npm run db:esporta -- indirizzo-della-pagina");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mancante (vedi .env.example)");
  const client = postgres(url, { max: 1 });
  try {
    const dati = await esportaAttivita(drizzle(client), slug);
    if (!dati) throw new Error(`Nessuna attività con indirizzo "${slug}".`);
    const cartella = `esportazioni/${dati.attivita.slug}-${oggiRoma(new Date())}`;
    await mkdir(cartella, { recursive: true });
    for (const [nome, testo] of Object.entries(dati.file))
      await writeFile(`${cartella}/${nome}`, testo);
    const logo = dati.attivita.logoUrl;
    if (logo) {
      const risposta = await fetch(logo);
      if (risposta.ok)
        await writeFile(
          `${cartella}/logo.${logo.split(".").pop()!.split("?")[0]}`,
          Buffer.from(await risposta.arrayBuffer()),
        );
      else console.warn("Il logo non è stato scaricato.");
    }
    console.log(`Dati di "${dati.attivita.nome}" salvati in ${cartella}/`);
    console.log("Contengono dati personali: dopo averli consegnati, cancella la cartella.");
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
