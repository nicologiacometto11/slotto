import "server-only";
import { createClient } from "@supabase/supabase-js";
import { componiPassword, componiRegistrazione } from "./messaggi";
import { postino } from "./posta";

/**
 * Manda il link con cui si sceglie la password: per chi si registra (l'account
 * nasce qui, ma si usa solo dal link ricevuto per email) o per chi l'ha persa.
 * Chi chiama risponde sempre allo stesso modo: non si rivela se l'account esiste.
 */
export async function mandaLink(
  email: string,
  scopo: "registrazione" | "password",
  ritorno: string | null,
) {
  const chiave = process.env.SUPABASE_SECRET_KEY;
  const p = postino();
  if (!chiave || !p) return console.error("Accesso via email: email non configurate");

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chiave, {
    auth: { persistSession: false },
  });
  // "magiclink" crea l'account se non c'è; "recovery" vale solo se esiste
  const { data, error } = await admin.auth.admin.generateLink({
    type: scopo === "registrazione" ? "magiclink" : "recovery",
    email,
  });
  if (error) {
    if (error.code !== "user_not_found") console.error(error);
    return;
  }
  const { hashed_token, verification_type } = data.properties;
  const url = new URL(`${p.sito}/password/nuova`);
  url.searchParams.set("token", hashed_token);
  url.searchParams.set("tipo", verification_type);
  if (ritorno) url.searchParams.set("ritorno", ritorno);
  // chi si registra ma ha già un account riceve l'email della password
  const nuovo = verification_type === "signup";
  await p.invia({
    id: `accesso-${crypto.randomUUID()}`,
    a: [email],
    nomeMittente: "Slotto",
    ...(nuovo ? componiRegistrazione : componiPassword)(url.toString()),
  });
}
