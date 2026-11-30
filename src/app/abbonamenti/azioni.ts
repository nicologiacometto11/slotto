"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { prolungaAbbonamento, superAdmin, togliAbbonamento } from "@/db/abbonamento";
import { utenteCollegato } from "@/lib/sessione";

export async function cambiaAbbonamento(form: FormData) {
  // chiamabile da chiunque: solo il super admin può proseguire
  const utente = await utenteCollegato();
  const db = getDb();
  if (!(await superAdmin(db, utente))) return;
  const id = String(form.get("id"));
  const mesi = Number(form.get("mesi"));
  if (mesi === 0) await togliAbbonamento(db, id);
  else await prolungaAbbonamento(db, id, mesi, new Date());
  refresh();
}
