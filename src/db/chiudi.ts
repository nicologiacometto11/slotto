// `npm run db:chiudi -- indirizzo`: cancella per sempre un'attività, il suo logo
// e gli account che non servono ad altro. Prima chiede conferma.
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { CARTELLA_LOGHI, percorsoLogo } from "../lib/dati";
import { cancellaAttivita, riepilogoChiusura } from "./chiusura";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const slug = process.argv[2];
  if (!slug) throw new Error("Uso: npm run db:chiudi -- indirizzo-della-pagina");
  const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL: base, SUPABASE_SECRET_KEY: chiave } = process.env;
  // senza chiave resterebbero logo e account: meglio non cominciare
  if (!DATABASE_URL || !base || !chiave)
    throw new Error("Servono DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY in .env");
  const supabase = createClient(base, chiave, { auth: { persistSession: false } });
  const client = postgres(DATABASE_URL, { max: 1 });
  try {
    const db = drizzle(client);
    const r = await riepilogoChiusura(db, slug);
    if (!r) throw new Error(`Nessuna attività con indirizzo "${slug}".`);

    console.log(`\nStai per cancellare "${r.attivita.nome}" (${r.attivita.slug}):`);
    console.log(`  ${r.prenotazioni} prenotazioni, ${r.clienti} clienti, ${r.servizi} servizi`);
    console.log(`  ${r.accessi} accessi; account che verranno eliminati:`);
    console.log(r.account.map((x) => `    - ${x.email ?? x.id}`).join("\n") || "    nessuno");
    console.log(`\nNon si può annullare. Hai già salvato i dati? (npm run db:esporta -- ${slug})`);

    const domanda = createInterface({ input: process.stdin, output: process.stdout });
    const risposta = await domanda.question(`Per confermare scrivi ${r.attivita.slug}: `);
    domanda.close();
    if (risposta.trim() !== r.attivita.slug) {
      console.log("Non corrisponde: non ho cancellato niente.");
      return;
    }

    if (!(await cancellaAttivita(db, r.attivita.id))) throw new Error("Cancellazione non riuscita.");
    console.log("Attività cancellata.");

    const avanzi: string[] = [];
    const logo = percorsoLogo(r.attivita.logoUrl, base);
    if (logo) {
      const { error } = await supabase.storage.from(CARTELLA_LOGHI).remove([logo]);
      if (error) avanzi.push(`logo ${logo}`);
    }
    for (const account of r.account) {
      const { error } = await supabase.auth.admin.deleteUser(account.id);
      if (error) avanzi.push(`account ${account.email ?? account.id}`);
    }
    if (avanzi.length) {
      console.error(`Da eliminare a mano in Supabase: ${avanzi.join(", ")}`);
      process.exitCode = 1;
    } else console.log("Logo e account eliminati.");
  } finally {
    await client.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
