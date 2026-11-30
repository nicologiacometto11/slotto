// Regole sul logo di un'attività (funzioni pure).

export const MAX_LOGO = 2 * 1024 * 1024;
export const CARTELLA_LOGHI = "loghi";

const FORMATI = [
  { tipo: "image/png", estensione: "png", firma: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { tipo: "image/jpeg", estensione: "jpg", firma: [0xff, 0xd8, 0xff] },
] as const;

/** Il formato si decide dai primi byte: nome e tipo dichiarati non fanno fede. */
export function controllaLogo(byte: Uint8Array) {
  const no = (errore: string) => ({ ok: false as const, errore });
  if (!byte.length) return no("Scegli un'immagine.");
  if (byte.length > MAX_LOGO) return no("L'immagine supera i 2 MB.");
  const f = FORMATI.find((x) => x.firma.every((b, i) => byte[i] === b));
  if (!f) return no("Sono accettate solo immagini PNG o JPG.");
  return { ok: true as const, tipo: f.tipo, estensione: f.estensione };
}

/** Percorso dentro l'archivio di un logo salvato da Slotto, o `null`. */
export function percorsoLogo(url: string | null, base: string) {
  const prefisso = `${base}/storage/v1/object/public/${CARTELLA_LOGHI}/`;
  return url?.startsWith(prefisso) ? url.slice(prefisso.length) : null;
}
