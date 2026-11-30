"use server";

import { redirect } from "next/navigation";
import { clientSupabase } from "@/lib/supabase";

export type Stato = { email: string; errore: string | null };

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
  redirect("/agenda");
}

export async function esci() {
  const supabase = await clientSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/accedi");
}
