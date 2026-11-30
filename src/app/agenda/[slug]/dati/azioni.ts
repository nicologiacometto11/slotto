"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { salvaDati, salvaLogo } from "@/db/dati";
import { caricaLogo, eliminaLogo } from "@/lib/archivio";
import { controllaLogo, MAX_LOGO } from "@/lib/dati";
import { utenteCollegato } from "@/lib/sessione";

export type Stato = { errore: string | null; salvato?: boolean };

// chiamabili da chiunque: prima di tutto si controlla chi è
async function propria(form: FormData) {
  const utente = await utenteCollegato();
  const a = await attivitaSeAccessibile(getDb(), utente, String(form.get("slug")));
  return a?.ruolo === "titolare" ? a : null;
}
const NEGATO = { errore: "Solo il titolare può modificare questi dati." };

export async function salva(_precedente: Stato, form: FormData): Promise<Stato> {
  const attivita = await propria(form);
  if (!attivita) return NEGATO;
  const testo = (campo: string) => String(form.get(campo) ?? "");
  const esito = await salvaDati(getDb(), attivita.id, {
    nome: testo("nome"),
    indirizzo: testo("indirizzo"),
    telefono: testo("telefono"),
  });
  if (!esito.ok) return { errore: esito.errore };
  refresh();
  return { errore: null, salvato: true };
}

export async function cambiaLogo(_precedente: Stato, form: FormData): Promise<Stato> {
  const attivita = await propria(form);
  if (!attivita) return NEGATO;
  let url: string | null = null;

  if (form.get("togli") === null) {
    const file = form.get("logo");
    if (!(file instanceof File) || file.size > MAX_LOGO)
      return { errore: "Scegli un'immagine di massimo 2 MB." };
    const byte = new Uint8Array(await file.arrayBuffer());
    const controllo = controllaLogo(byte);
    if (!controllo.ok) return { errore: controllo.errore };
    try {
      // nome sempre nuovo: il browser non mostra quello vecchio
      url = await caricaLogo(
        `${attivita.id}/${crypto.randomUUID()}.${controllo.estensione}`,
        byte,
        controllo.tipo,
      );
    } catch (errore) {
      console.error(errore);
      return { errore: "Caricamento non riuscito, riprova tra poco." };
    }
  }
  await eliminaLogo(await salvaLogo(getDb(), attivita.id, url));
  refresh();
  return { errore: null, salvato: true };
}
