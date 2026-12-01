// Notifiche sul telefono: cosa si accetta dal browser. Regole pure.
export type Iscrizione = { endpoint: string; p256dh: string; auth: string };
export type Notifica = { titolo: string; testo: string; url: string };

// Il server chiama l'indirizzo che arriva dal browser: solo i servizi di
// notifica dei browser, mai un indirizzo qualsiasi.
const SERVIZI = [
  /^fcm\.googleapis\.com$/,
  /^([a-z0-9-]+\.)*push\.apple\.com$/,
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/,
];

const chiave = (valore: unknown, min: number, max: number): valore is string =>
  typeof valore === "string" &&
  valore.length >= min &&
  valore.length <= max &&
  /^[A-Za-z0-9_-]+={0,2}$/.test(valore);

/** L'iscrizione ripulita, o `null` se non è credibile. */
export function iscrizioneValida(dati: unknown): Iscrizione | null {
  if (!dati || typeof dati !== "object") return null;
  const { endpoint, p256dh, auth } = dati as Record<string, unknown>;
  if (typeof endpoint !== "string" || endpoint.length > 1000) return null;
  const url = URL.parse(endpoint);
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (!SERVIZI.some((s) => s.test(url.hostname))) return null;
  if (!chiave(p256dh, 80, 100) || !chiave(auth, 16, 40)) return null;
  return { endpoint, p256dh, auth };
}
