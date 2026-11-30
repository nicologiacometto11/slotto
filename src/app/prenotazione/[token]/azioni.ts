"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { disdiciDaCliente, spostaDaCliente } from "@/db/gestione";
import { spedisciDopo } from "@/lib/spedisci";

// Chi ha il link (segreto) può agire solo sulla sua prenotazione: tutto il
// resto si ricontrolla in db/gestione.

export type Stato = { avviso: string | null };

export async function disdici(_precedente: Stato, form: FormData): Promise<Stato> {
  const token = String(form.get("token"));
  if (!(await disdiciDaCliente(getDb(), token, new Date())))
    return { avviso: "Non è più possibile disdire online: ricarica la pagina." };
  spedisciDopo();
  redirect(`/prenotazione/${token}?fatto=disdetta`);
}

export async function sposta(_precedente: Stato, form: FormData): Promise<Stato> {
  const token = String(form.get("token"));
  const data = String(form.get("data") ?? "");
  const esito = await spostaDaCliente(
    getDb(),
    token,
    data ? { data } : { inizio: new Date(String(form.get("inizio"))) },
    new Date(),
  );
  if (!esito.ok)
    return {
      avviso: "Questo orario non è più disponibile: la tua prenotazione non è cambiata.",
    };
  spedisciDopo();
  redirect(`/prenotazione/${token}?fatto=spostata`);
}
