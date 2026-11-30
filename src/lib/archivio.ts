import "server-only";
import { createClient } from "@supabase/supabase-js";
import { CARTELLA_LOGHI, MAX_LOGO, percorsoLogo } from "./dati";

// La chiave segreta può tutto: resta solo sul server, e si usa soltanto dopo
// aver controllato che chi carica gestisca davvero l'attività.
function archivio() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const chiave = process.env.SUPABASE_SECRET_KEY;
  return chiave
    ? { url, storage: createClient(url, chiave, { auth: { persistSession: false } }).storage }
    : null;
}

export const archivioConfigurato = () => archivio() !== null;

/** Carica l'immagine e torna il suo indirizzo pubblico. */
export async function caricaLogo(percorso: string, byte: Uint8Array, tipo: string) {
  const a = archivio();
  if (!a) throw new Error("SUPABASE_SECRET_KEY mancante (vedi .env.example)");
  const invia = () =>
    a.storage.from(CARTELLA_LOGHI).upload(percorso, byte, { contentType: tipo });
  let { error } = await invia();
  if (error && /bucket not found/i.test(error.message)) {
    // primo logo in assoluto: si crea lo spazio, leggibile da tutti
    const creato = await a.storage.createBucket(CARTELLA_LOGHI, {
      public: true,
      fileSizeLimit: MAX_LOGO,
      allowedMimeTypes: ["image/png", "image/jpeg"],
    });
    if (creato.error) throw creato.error;
    ({ error } = await invia());
  }
  if (error) throw error;
  return a.storage.from(CARTELLA_LOGHI).getPublicUrl(percorso).data.publicUrl;
}

export async function eliminaLogo(url: string | null) {
  const a = archivio();
  const percorso = a && percorsoLogo(url, a.url);
  if (!a || !percorso) return;
  const { error } = await a.storage.from(CARTELLA_LOGHI).remove([percorso]);
  // un file rimasto non è un problema per chi usa Slotto
  if (error) console.error(error);
}
