import { and, eq, gt, lt, sql } from "drizzle-orm";
import { calcolaSlot, type Slot } from "../lib/slot";
import type { leggiConfigurazione } from "./configurazione";
import * as s from "./schema";
import type { Db } from "./tipi";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;

const GIORNO_MS = 86_400_000;
const secondi = (valore: unknown) => new Date(Number(valore) * 1000);

/** Orari liberi di un servizio individuale in un giorno, per una sola attività. */
export async function leggiSlot(
  db: Db,
  c: Configurazione,
  servizioId: string,
  giorno: string,
  adesso: Date,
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

  const ammesse = await db
    .select({ risorsaId: s.serviziRisorseAmmesse.risorsaId })
    .from(s.serviziRisorseAmmesse)
    .where(
      and(
        eq(s.serviziRisorseAmmesse.attivitaId, attivitaId),
        eq(s.serviziRisorseAmmesse.servizioId, servizio.id),
      ),
    );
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
        sql`${s.occupazioni.durante} && tstzrange(${da.toISOString()}, ${a.toISOString()})`,
      ),
    );

  return calcolaSlot({
    giorno,
    adesso,
    servizio,
    risorse: c.tipi.flatMap((t) => t.risorse),
    risorseAmmesse: ammesse.map((r) => r.risorsaId),
    orari: c.orari,
    chiusure,
    occupazioni,
  });
}
