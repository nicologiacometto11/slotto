// `npm run db:cron`: ogni 10 minuti il database di Supabase richiama
// /api/email (promemoria, email rimaste in coda, pulizia dei dati vecchi).
// Usa i valori di produzione in `.env.vercel`. Si può rieseguire senza doppioni.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import postgres from "postgres";

const NOME = "slotto-email";
const SEGRETO = "slotto_cron_secret";

async function main() {
  if (!existsSync(".env.vercel"))
    throw new Error("Manca .env.vercel con SITO_URL, CRON_SECRET e DATABASE_URL");
  const produzione = parseEnv(readFileSync(".env.vercel", "utf8"));
  const locale = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
  const { SITO_URL: sito, CRON_SECRET: segreto } = produzione;
  const url = locale.DATABASE_URL ?? produzione.DATABASE_URL;
  if (!sito?.startsWith("https://") || !segreto || !url)
    throw new Error("Servono SITO_URL (https), CRON_SECRET e DATABASE_URL");

  const sql = postgres(url, { max: 1, prepare: false });
  try {
    await sql`create extension if not exists pg_cron`;
    await sql`create extension if not exists pg_net`;

    // il segreto sta cifrato nel Vault, non nel testo del compito
    const [esiste] = await sql`select id from vault.secrets where name = ${SEGRETO}`;
    if (esiste) await sql`select vault.update_secret(${esiste.id}, ${segreto})`;
    else await sql`select vault.create_secret(${segreto}, ${SEGRETO})`;

    const indirizzo = `${sito.replace(/\/+$/, "")}/api/email`.replace(/'/g, "''");
    const comando = `
      select net.http_get(
        url := '${indirizzo}',
        headers := jsonb_build_object('Authorization', 'Bearer ' ||
          (select decrypted_secret from vault.decrypted_secrets where name = '${SEGRETO}')),
        timeout_milliseconds := 30000
      )`;
    await sql`select cron.schedule(${NOME}, '*/10 * * * *', ${comando})`;
    // il registro delle esecuzioni non deve crescere all'infinito
    await sql`select cron.schedule('slotto-pulizia-registro', '17 3 * * *',
      'delete from cron.job_run_details where end_time < now() - interval ''7 days''')`;

    const compiti = await sql`select jobname, schedule, active from cron.job order by jobname`;
    console.log("Compiti programmati:", compiti.map((c) => `${c.jobname} (${c.schedule})`).join(", "));

    // prova immediata, con lo stesso comando del compito
    const [{ http_get: richiesta }] = await sql.unsafe(comando);
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const [r] = await sql`select status_code, content, error_msg from net._http_response where id = ${richiesta}`;
      if (r) {
        console.log(`Prova: ${r.status_code ?? "errore"} ${r.content ?? r.error_msg}`);
        if (r.status_code !== 200) process.exitCode = 1;
        return;
      }
    }
    console.log("Prova: nessuna risposta entro 40 secondi");
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

main().catch((errore) => {
  console.error(errore.message ?? errore);
  process.exit(1);
});
