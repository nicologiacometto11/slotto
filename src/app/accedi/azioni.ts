"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { ritornoValido } from "@/lib/permessi";
import {
  connessioneAttuale,
  permesso,
  sembraUnRobot,
  TROPPE,
} from "@/lib/protezioni";
import { mandaLink } from "@/lib/recupero";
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

/** Registrazione: si lascia l'email, la password si sceglie dal link ricevuto. */
export async function registra(_precedente: Stato, form: FormData): Promise<Stato> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { email, errore: "Scrivi un'email valida." };
  const fatto = {
    email,
    errore: null,
    messaggio: `Controlla la posta di ${email}: ti abbiamo mandato un link per continuare (guarda anche lo spam).`,
  };
  if (sembraUnRobot(form)) return fatto;
  if (
    !(await permesso("registrazione-connessione", await connessioneAttuale())) ||
    !(await permesso("password-email", email))
  )
    return { email, errore: TROPPE };
  const ritorno = ritornoValido(form.get("ritorno"));
  // dopo la risposta: così i tempi non rivelano se l'account esiste
  after(() =>
    mandaLink(email, "registrazione", ritorno).catch((errore) => console.error(errore)),
  );
  return fatto;
}

export async function esci() {
  const supabase = await clientSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/accedi");
}
