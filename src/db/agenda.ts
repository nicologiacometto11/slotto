import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { romaInUtc } from "../lib/tempo";
import type { leggiConfigurazione } from "./configurazione";
import { idValido } from "./esito";
import { accoda } from "./notifiche";
import * as s from "./schema";
import type { Db } from "./tipi";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;

/** Prenotazioni dal giorno `da` (compreso) al giorno `a` (escluso), ora italiana. */
export async function leggiAgenda(db: Db, c: Configurazione, da: string, a: string) {
  const attivitaId = c.attivita.id;
  const voci = await db
    .select({
      id: s.prenotazioni.id,
      token: s.prenotazioni.tokenDisdetta,
      disdettaClienteIl: s.prenotazioni.disdettaClienteIl,
      spostataClienteIl: s.prenotazioni.spostataClienteIl,
      appuntamentoId: s.appuntamenti.id,
      inizio: s.appuntamenti.inizio,
      fine: s.appuntamenti.fine,
      stato: s.prenotazioni.stato,
      note: s.prenotazioni.note,
      nPartecipanti: s.prenotazioni.nPartecipanti,
      cliente: s.clienti.nome,
      telefono: s.clienti.telefono,
      email: s.clienti.email,
      servizio: s.servizi.nome,
    })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
    .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
    .where(
      and(
        eq(s.prenotazioni.attivitaId, attivitaId),
        gte(s.appuntamenti.inizio, romaInUtc(da, "00:00")!),
        lt(s.appuntamenti.inizio, romaInUtc(a, "00:00")!),
      ),
    )
    .orderBy(asc(s.appuntamenti.inizio), asc(s.prenotazioni.creataIl));
  if (!voci.length) return [];

  const occupazioni = await db
    .select()
    .from(s.occupazioni)
    .where(
      and(
        eq(s.occupazioni.attivitaId, attivitaId),
        inArray(s.occupazioni.appuntamentoId, voci.map((v) => v.appuntamentoId)),
      ),
    );
  const nomi = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));

  return voci.map((v) => ({
    ...v,
    risorse: occupazioni
      .filter(
        (o) =>
          o.appuntamentoId === v.appuntamentoId &&
          (o.prenotazioneId === null || o.prenotazioneId === v.id),
      )
      .map((o) => nomi.get(o.risorsaId)!)
      .sort(),
  }));
}

export const AZIONI = {
  annulla: { da: "confermata", a: "annullata" },
  assente: { da: "confermata", a: "no_show" },
  presente: { da: "no_show", a: "confermata" },
} as const;
export type Azione = keyof typeof AZIONI;

/** Torna `false` se la prenotazione non è di questa attività o non è nello stato giusto. */
export function cambiaStato(
  db: Db,
  attivitaId: string,
  prenotazioneId: string,
  azione: Azione,
  adesso: Date,
  origine: "attivita" | "cliente" = "attivita",
): Promise<boolean> {
  if (!idValido(prenotazioneId)) return Promise.resolve(false);

  return db.transaction(async (tx) => {
    const questa = and(
      eq(s.prenotazioni.attivitaId, attivitaId),
      eq(s.prenotazioni.id, prenotazioneId),
    );
    const [info] = await tx
      .select({
        appuntamentoId: s.appuntamenti.id,
        inizio: s.appuntamenti.inizio,
        capienzaMax: s.servizi.capienzaMax,
      })
      .from(s.prenotazioni)
      .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
      .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
      .where(questa);
    if (!info || (azione === "assente" && info.inizio > adesso)) return false;

    const { da, a } = AZIONI[azione];
    const cambiate = await tx
      .update(s.prenotazioni)
      .set({ stato: a })
      .where(and(questa, eq(s.prenotazioni.stato, da)))
      .returning({ id: s.prenotazioni.id });
    if (!cambiate.length) return false;

    if (azione === "annulla") {
      await accoda(tx, {
        attivitaId,
        prenotazioneId,
        tipo: "disdetta",
        avvisaAttivita: origine === "cliente",
        adesso,
      });
      // individuale: si libera tutto; gruppo: solo le risorse di questa persona
      await tx
        .update(s.occupazioni)
        .set({ attiva: false })
        .where(
          and(
            eq(s.occupazioni.attivitaId, attivitaId),
            eq(s.occupazioni.appuntamentoId, info.appuntamentoId),
            info.capienzaMax > 1
              ? eq(s.occupazioni.prenotazioneId, prenotazioneId)
              : undefined,
          ),
        );
    }
    return true;
  });
}
