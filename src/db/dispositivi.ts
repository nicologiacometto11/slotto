// Telefoni (e computer) che ricevono le notifiche di un'attività.
import { and, desc, eq, notInArray } from "drizzle-orm";
import { iscrizioneValida } from "../lib/push";
import * as s from "./schema";
import type { Db } from "./tipi";

export const MAX_DISPOSITIVI = 10;

const d = s.dispositivi;
const suo = (attivitaId: string, utenteId: string, endpoint: string) =>
  and(eq(d.attivitaId, attivitaId), eq(d.utenteId, utenteId), eq(d.endpoint, endpoint));

/** `utenteId` deve essere un membro dell'attività. */
export async function salvaDispositivo(
  db: Db,
  attivitaId: string,
  utenteId: string,
  dati: unknown,
  adesso = new Date(),
) {
  const iscrizione = iscrizioneValida(dati);
  if (!iscrizione) return false;
  const valori = { ...iscrizione, utenteId, creatoIl: adesso };
  await db
    .insert(d)
    .values({ attivitaId, ...valori })
    // lo stesso telefono passa a chi lo ha acceso per ultimo
    .onConflictDoUpdate({ target: [d.attivitaId, d.endpoint], set: valori });
  const suoi = and(eq(d.attivitaId, attivitaId), eq(d.utenteId, utenteId));
  // oltre il massimo si dimenticano i più vecchi; quello appena acceso resta
  const altri = await db
    .select({ id: d.id, endpoint: d.endpoint })
    .from(d)
    .where(suoi)
    .orderBy(desc(d.creatoIl), desc(d.id));
  if (altri.length > MAX_DISPOSITIVI) {
    const tenuti = [
      ...altri.filter((r) => r.endpoint === iscrizione.endpoint),
      ...altri.filter((r) => r.endpoint !== iscrizione.endpoint),
    ].slice(0, MAX_DISPOSITIVI);
    await db.delete(d).where(
      and(
        suoi,
        notInArray(
          d.id,
          tenuti.map((r) => r.id),
        ),
      ),
    );
  }
  return true;
}

export async function haDispositivo(db: Db, attivitaId: string, utenteId: string, endpoint: string) {
  const righe = await db.select({ id: d.id }).from(d).where(suo(attivitaId, utenteId, endpoint));
  return righe.length > 0;
}

export async function leggiDispositivo(
  db: Db,
  attivitaId: string,
  utenteId: string,
  endpoint: string,
) {
  const [riga] = await db
    .select({ endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth })
    .from(d)
    .where(suo(attivitaId, utenteId, endpoint));
  return riga ?? null;
}

export async function togliDispositivo(
  db: Db,
  attivitaId: string,
  utenteId: string,
  endpoint: string,
) {
  await db.delete(d).where(suo(attivitaId, utenteId, endpoint));
}

export const dispositiviDi = (db: Db, attivitaId: string) =>
  db
    .select({ endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth })
    .from(d)
    .where(eq(d.attivitaId, attivitaId));

/** Il telefono non esiste più per il servizio di notifica. */
export async function dimenticaDispositivo(db: Db, attivitaId: string, endpoint: string) {
  await db.delete(d).where(and(eq(d.attivitaId, attivitaId), eq(d.endpoint, endpoint)));
}

/** Dopo un cambio password: tutti i telefoni di quella persona vanno riaccesi. */
export async function dimenticaUtente(db: Db, utenteId: string) {
  await db.delete(d).where(eq(d.utenteId, utenteId));
}
