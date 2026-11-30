"use server";

import { redirect } from "next/navigation";
import { ritornoValido } from "@/lib/permessi";
import {
  connessioneAttuale,
  permesso,
  sembraUnRobot,
  TROPPE,
} from "@/lib/protezioni";
import { clientSupabase } from "@/lib/supabase";

export type Stato = { email: string; errore: string | null; messaggio?: string };

export async function accedi(_precedente: Stato, form: FormData): Promise<Stato> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const supabase = await clientSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code !== "invalid_credentials") console.error(error);
    return {
      email,
      errore:
        error.code === "invalid_credentials"
          ? "Email o password errate."
          : "Accesso non riuscito, riprova tra poco.",
    };
  }
  redirect(ritornoValido(form.get("ritorno")) ?? "/agenda");
}

export async function registra(_precedente: Stato, form: FormData): Promise<Stato> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (password.length < 8)
    return { email, errore: "La password deve avere almeno 8 caratteri." };
  if (sembraUnRobot(form))
    return { email, errore: "Registrazione non riuscita, riprova tra poco." };
  if (!(await permesso("registrazione-connessione", await connessioneAttuale())))
    return { email, errore: TROPPE };
  const supabase = await clientSupabase();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    const messaggi: Record<string, string> = {
      user_already_exists: "Esiste già un account con questa email: accedi.",
      weak_password: "Password troppo debole: scegline una più lunga.",
      email_address_invalid: "Questa email non è accettata.",
      signup_disabled: "Le registrazioni sono chiuse al momento.",
      over_email_send_rate_limit: "Troppe richieste: riprova più tardi.",
    };
    const noto = messaggi[error.code ?? ""];
    if (!noto) console.error(error);
    return { email, errore: noto ?? "Registrazione non riuscita, riprova tra poco." };
  }
  // con la conferma dell'email attiva non c'è ancora una sessione
  if (!data.session)
    return {
      email,
      errore: null,
      messaggio: "Controlla la posta e conferma l'email, poi accedi.",
    };
  redirect(ritornoValido(form.get("ritorno")) ?? "/agenda/nuova");
}

export async function esci() {
  const supabase = await clientSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/accedi");
}
