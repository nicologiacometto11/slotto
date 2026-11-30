import "server-only";
import { createClient } from "@supabase/supabase-js";
import { componiPassword } from "./messaggi";
import { postino } from "./posta";

// limite semplice contro le richieste ripetute (le protezioni vere al passo 14)
const ultime = new Map<string, number>();
const ATTESA_MS = 60_000;

/** Manda il link per la nuova password, se l'account esiste. Non dice se esiste. */
export async function mandaRecupero(email: string) {
  const chiave = process.env.SUPABASE_SECRET_KEY;
  const p = postino();
  if (!chiave || !p) return console.error("Recupero password: email non configurate");
  const adesso = Date.now();
  if (adesso - (ultime.get(email) ?? 0) < ATTESA_MS) return;
  ultime.set(email, adesso);

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chiave, {
    auth: { persistSession: false },
  });
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (error) {
    if (error.code !== "user_not_found") console.error(error);
    return;
  }
  const url = `${p.sito}/password/nuova?token=${encodeURIComponent(data.properties.hashed_token)}`;
  await p.invia({
    id: `password-${crypto.randomUUID()}`,
    a: [email],
    nomeMittente: "Slotto",
    ...componiPassword(url),
  });
}
