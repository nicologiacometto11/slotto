import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { calcolaSlot, type Slot } from "../lib/slot";
import type { leggiConfigurazione } from "./configurazione";
import * as s from "./schema";
import { leggiAmmesse } from "./servizi";
import type { Db } from "./tipi";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;

const GIORNO_MS = 86_400_000;
const secondi = (valore: unknown) => new Date(Number(valore) * 1000);

/** Chiusure e occupazioni attive di un'attività tra due istanti. */
export async function leggiImpegni(
  db: Db,
  attivitaId: string,
  da: Date,
  a: Date,
  escludiAppuntamento?: string,
) {
  const chiusure = await db
    .select()
    .from(s.chiusure)
    .where(
      and(
        eq(s.chiusure.attivitaId, attivitaId),
        lt(s.chiusure.inizio, a),
        gt(s.chiusure.fine, da),
      ),
    );
  const occupazioni = await db
    .select({
      risorsaId: s.occupazioni.risorsaId,
      inizio: sql`extract(epoch from lower(${s.occupazioni.durante}))`.mapWith(secondi),
      fine: sql`extract(epoch from upper(${s.occupazioni.durante}))`.mapWith(secondi),
    })
    .from(s.occupazioni)
    .where(
      and(
        eq(s.occupazioni.attivitaId, attivitaId),
        eq(s.occupazioni.attiva, true),
        escludiAppuntamento
          ? ne(s.occupazioni.appuntamentoId, escludiAppuntamento)
          : undefined,
        sql`${s.occupazioni.durante} && tstzrange(${da.toISOString()}, ${a.toISOString()})`,
      ),
    );
  return { chiusure, occupazioni };
}

/** Orari liberi di un servizio individuale in un giorno, per una sola attività. */
export async function leggiSlot(
  db: Db,
  c: Configurazione,
  servizioId: string,
  giorno: string,
  adesso: Date,
  /** Chi sta spostando: il proprio appuntamento non conta come occupato. */
  escludiAppuntamento?: string,
): Promise<Slot[]> {
  // i gruppi sono a calendario fisso: non si generano dagli slot liberi
  const servizio = c.servizi.find(
    (x) => x.id === servizioId && x.attivo && x.capienzaMax === 1,
  );
  if (!servizio) return [];
  const attivitaId = c.attivita.id;

  // finestra larga: copre fuso, durata e pausa attorno al giorno chiesto
  const mezzanotte = Date.parse(`${giorno}T00:00:00Z`);
  const da = new Date(mezzanotte - GIORNO_MS);
  const a = new Date(mezzanotte + 3 * GIORNO_MS);

  const impegni = await leggiImpegni(db, attivitaId, da, a, escludiAppuntamento);
  const ammesse = (await leggiAmmesse(db, attivitaId)).get(servizio.id) ?? [];

  return calcolaSlot({
    giorno,
    adesso,
    servizio,
    risorse: c.tipi.flatMap((t) => t.risorse),
    risorseAmmesse: ammesse,
    orari: c.orari,
    ...impegni,
  });
}
