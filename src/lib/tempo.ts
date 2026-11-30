// Istanti in UTC <-> date e orari italiani (Europe/Rome), senza librerie.
const FUSO = "Europe/Rome";

const formato = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parti(istante: Date) {
  const p = Object.fromEntries(formato.formatToParts(istante).map((x) => [x.type, x.value]));
  return { giorno: `${p.year}-${p.month}-${p.day}`, ora: `${p.hour}:${p.minute}` };
}

export const oraRoma = (istante: Date) => parti(istante).ora;
export const oggiRoma = (adesso: Date) => parti(adesso).giorno;

function scartoMs(istante: number) {
  const { giorno, ora } = parti(new Date(istante));
  return Date.parse(`${giorno}T${ora}:00Z`) - Math.floor(istante / 60_000) * 60_000;
}

/**
 * `giorno` AAAA-MM-GG e `ora` HH:MM italiani -> istante. Torna `null` se quell'ora
 * non esiste (passaggio all'ora legale); se esiste due volte vale la prima.
 */
export function romaInUtc(giorno: string, ora: string): Date | null {
  const [h, m] = ora.split(":").map(Number);
  const locale = Date.parse(`${giorno}T00:00:00Z`) + (h * 60 + m) * 60_000;
  const GIORNO_MS = 86_400_000;
  // scarti possibili: quelli del giorno prima e del giorno dopo
  const validi = [locale - GIORNO_MS, locale + GIORNO_MS]
    .map((vicino) => locale - scartoMs(vicino))
    .filter((istante) => istante + scartoMs(istante) === locale);
  return validi.length ? new Date(Math.min(...validi)) : null;
}

/** 1 = lunedì … 7 = domenica */
export function giornoSettimana(giorno: string) {
  return new Date(`${giorno}T00:00:00Z`).getUTCDay() || 7;
}

export function validaGiorno(testo: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(testo)) return false;
  const data = new Date(`${testo}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(testo);
}

export function aggiungiGiorni(giorno: string, quanti: number) {
  const data = new Date(`${giorno}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + quanti);
  return data.toISOString().slice(0, 10);
}

/** Il lunedì della settimana di `giorno`. */
export const lunedi = (giorno: string) => aggiungiGiorni(giorno, 1 - giornoSettimana(giorno));
