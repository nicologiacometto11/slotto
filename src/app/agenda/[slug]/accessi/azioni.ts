"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import * as accessi from "@/db/accessi";
import { attivitaSeAccessibile } from "@/db/accesso";
import { componiInvito } from "@/lib/messaggi";
import { postino } from "@/lib/posta";
import { permesso } from "@/lib/protezioni";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = {
  errore: string | null;
  /** Dopo un invito: il link, per poterlo anche mandare a mano. */
  invito?: { email: string; percorso: string; spedito: boolean };
};

// chiamabili da chiunque: solo il titolare può proseguire
async function delTitolare(form: FormData) {
  const utente = await utenteCollegato();
  const a = await attivitaSeAccessibile(getDb(), utente, String(form.get("slug")));
  return a?.ruolo === "titolare" ? a : null;
}
const NEGATO = { errore: "Solo il titolare può gestire i collaboratori." };

export async function invita(_precedente: Stato, form: FormData): Promise<Stato> {
  const a = await delTitolare(form);
  if (!a) return NEGATO;
  if (!(await permesso("inviti-attivita", a.id)))
    return { errore: "Hai raggiunto il limite di inviti per oggi: riprova domani." };
  const esito = await accessi.creaInvito(
    getDb(),
    a.id,
    String(form.get("email") ?? ""),
    new Date(),
  );
  if (!esito.ok) return { errore: esito.errore };

  const percorso = `/invito/${esito.token}`;
  const p = postino();
  let spedito = false;
  if (p) {
    try {
      await p.invia({
        id: `invito-${crypto.randomUUID()}`,
        a: [esito.email],
        nomeMittente: a.nome,
        ...componiInvito(a.nome, `${p.sito}${percorso}`, accessi.GIORNI_INVITO),
      });
      spedito = true;
    } catch (errore) {
      console.error(errore);
    }
  }
  refresh();
  return { errore: null, invito: { email: esito.email, percorso, spedito } };
}

export async function togli(form: FormData) {
  const a = await delTitolare(form);
  if (!a) return;
  const id = String(form.get("id"));
  if (form.get("cosa") === "invito") await accessi.annullaInvito(getDb(), a.id, id);
  else await accessi.rimuoviCollaboratore(getDb(), a.id, id);
  refresh();
}
