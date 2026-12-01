"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getDb } from "@/db";
import { dimenticaUtente } from "@/db/dispositivi";
import {
  connessioneAttuale,
  permesso,
  sembraUnRobot,
  TROPPE,
} from "@/lib/protezioni";
import { ritornoValido, TIPI_LINK } from "@/lib/permessi";
import { mandaLink } from "@/lib/recupero";
import { clientSupabase } from "@/lib/supabase";

export type Stato = { errore: string | null; inviata?: boolean };

export async function chiedi(_precedente: Stato, form: FormData): Promise<Stato> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return { errore: "Scrivi un'email valida." };
  if (sembraUnRobot(form)) return { errore: null, inviata: true };
  // si conta comunque, esista o no l'account
  if (
    !(await permesso("password-connessione", await connessioneAttuale())) ||
    !(await permesso("password-email", email))
  )
    return { errore: TROPPE };
  // dopo la risposta: così i tempi non rivelano se l'account esiste
  after(() =>
    mandaLink(email, "password", null).catch((errore) => console.error(errore)),
  );
  return { errore: null, inviata: true };
}

export async function cambia(_precedente: Stato, form: FormData): Promise<Stato> {
  const password = String(form.get("password") ?? "");
  // si controlla prima di consumare il link, che vale una volta sola
  if (password.length < 8) return { errore: "La password deve avere almeno 8 caratteri." };
  const supabase = await clientSupabase();
  // il link si usa solo qui, all'invio: aprirlo non lo consuma
  const tipo = TIPI_LINK.find((t) => t === form.get("tipo")) ?? "recovery";
  const verifica = await supabase.auth.verifyOtp({
    type: tipo,
    token_hash: String(form.get("token") ?? ""),
  });
  if (verifica.error) return { errore: "Link scaduto o già usato: chiedine uno nuovo." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    await supabase.auth.signOut({ scope: "local" });
    return {
      errore:
        error.code === "same_password"
          ? "È uguale a quella di prima: chiedi un nuovo link e scegline una diversa."
          : "Password non accettata: chiedi un nuovo link e scegline una più lunga.",
    };
  }
  // chi era collegato altrove deve rientrare
  await supabase.auth.signOut({ scope: "others" });
  // e i loro telefoni smettono di ricevere le notifiche
  if (verifica.data.user) await dimenticaUtente(getDb(), verifica.data.user.id);
  redirect(ritornoValido(form.get("ritorno")) ?? "/agenda");
}
