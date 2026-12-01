"use server";

import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import {
  haDispositivo,
  leggiDispositivo,
  salvaDispositivo,
  togliDispositivo,
} from "@/db/dispositivi";
import { utenteCollegato } from "@/lib/sessione";
import { spinta } from "@/lib/spinta";

// chiamabili da chiunque: prima di tutto si controlla chi è e di quale attività
async function chi(slug: string) {
  const utenteId = await utenteCollegato();
  const db = getDb();
  const a = await attivitaSeAccessibile(db, utenteId, String(slug));
  return a ? { db, utenteId, attivita: a } : null;
}

export async function notificheAccese(slug: string, endpoint: string) {
  const x = await chi(slug);
  return x ? haDispositivo(x.db, x.attivita.id, x.utenteId, String(endpoint)) : false;
}

export async function accendiNotifiche(slug: string, iscrizione: unknown) {
  const x = await chi(slug);
  return x ? salvaDispositivo(x.db, x.attivita.id, x.utenteId, iscrizione) : false;
}

export async function spegniNotifiche(slug: string, endpoint: string) {
  const x = await chi(slug);
  if (x) await togliDispositivo(x.db, x.attivita.id, x.utenteId, String(endpoint));
}

/** Una notifica di esempio al telefono da cui si chiede. */
export async function provaNotifica(slug: string, endpoint: string) {
  const x = await chi(slug);
  const invia = spinta(process.env.EMAIL_MITTENTE || "info@slotto.eu");
  if (!x || !invia) return false;
  const a = await leggiDispositivo(x.db, x.attivita.id, x.utenteId, String(endpoint));
  if (!a) return false;
  try {
    const esito = await invia(a, {
      id: "prova",
      titolo: "Prova riuscita",
      testo: `Le notifiche di ${x.attivita.nome} arrivano su questo telefono.`,
      url: `/agenda/${x.attivita.slug}`,
    });
    if (esito === "scaduta") await togliDispositivo(x.db, x.attivita.id, x.utenteId, a.endpoint);
    return esito === "inviata";
  } catch (errore) {
    console.error(errore);
    return false;
  }
}
