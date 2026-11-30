// Calendario dei gruppi: date create da chi gestisce, iscrizioni dei clienti.
import { and, asc, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { statoAbbonamento } from "../lib/abbonamento";
import { postiLiberi } from "../lib/gruppi";
import { controllaCliente, type DatiCliente } from "../lib/prenotazione";
import { candidate, sovrapposti } from "../lib/slot";
import { aggiungiGiorni, romaInUtc, validaGiorno } from "../lib/tempo";
import { schedaCliente } from "./clienti";
import { leggiConfigurazione } from "./configurazione";
import { conflitto, conRitentativi } from "./conflitti";
import { idValido } from "./esito";
import { troppeFuture } from "./limiti";
import { accoda } from "./notifiche";
import type { Esito, Manuale } from "./prenota";
import * as s from "./schema";
import { leggiAmmesse } from "./servizi";
import { leggiImpegni } from "./slot";
import type { Db } from "./tipi";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;

export const MAX_SETTIMANE = 26;
const GIORNO_MS = 86_400_000;
const MINUTO = 60_000;
const OCCUPATO = { ok: false, motivo: "occupato" } as const;

export type Serie = {
  servizioId: string;
  giorno: string; // prima data, AAAA-MM-GG
  ora: string; // HH:MM italiane
  settimane: number;
  /** Chi la tiene; ciò che non è indicato si assegna in automatico. */
  preferite: string[];
};

export type EsitoSerie =
  | { ok: true; create: number; saltate: { giorno: string; motivo: string }[] }
  | { ok: false; errore: string };

/** Programma la stessa data per una o più settimane; quelle impossibili si saltano. */
export async function creaSessioni(
  db: Db,
  c: Configurazione,
  serie: Serie,
  adesso: Date,
): Promise<EsitoSerie> {
  const no = (errore: string) => ({ ok: false as const, errore });
  if (!statoAbbonamento(c.attivita, adesso).attivo)
    return no("Abbonamento scaduto: non si possono programmare nuove date.");
  const servizio = c.servizi.find(
    (x) => x.id === serie.servizioId && x.attivo && x.capienzaMax > 1,
  );
  if (!servizio) return no("Scegli un servizio di gruppo.");
  if (!validaGiorno(serie.giorno) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(serie.ora))
    return no("Scegli giorno e ora.");
  const { settimane, preferite } = serie;
  if (!Number.isInteger(settimane) || settimane < 1 || settimane > MAX_SETTIMANE)
    return no(`Le settimane vanno da 1 a ${MAX_SETTIMANE}.`);

  const attivitaId = c.attivita.id;
  const risorse = c.tipi.flatMap((t) => t.risorse);
  const ammesse = (await leggiAmmesse(db, attivitaId)).get(servizio.id) ?? [];
  const diSessione = servizio.requisiti
    .filter((r) => r.per === "sessione")
    .map((r) => ({
      ...r,
      possibili: candidate(risorse, ammesse, r.tipoId).map((x) => x.id),
    }));
  if (!preferite.every((id) => diSessione.some((r) => r.possibili.includes(id))))
    return no("Una delle scelte non è più disponibile: ricarica la pagina.");

  let create = 0;
  const saltate: { giorno: string; motivo: string }[] = [];

  for (let i = 0; i < settimane; i++) {
    const giorno = aggiungiGiorni(serie.giorno, i * 7);
    const salta = (motivo: string) => void saltate.push({ giorno, motivo });
    const inizio = romaInUtc(giorno, serie.ora);
    if (!inizio) {
      salta("quell'ora non esiste (cambio dell'ora legale)");
      continue;
    }
    if (inizio <= adesso) {
      salta("è nel passato");
      continue;
    }
    const fine = new Date(inizio.getTime() + servizio.durataMinuti * MINUTO);
    const impegno = { inizio, fine: new Date(fine.getTime() + servizio.bufferMinuti * MINUTO) };

    try {
      await db.transaction(async (tx) => {
        const [doppione] = await tx
          .select({ id: s.appuntamenti.id })
          .from(s.appuntamenti)
          .where(
            and(
              eq(s.appuntamenti.attivitaId, attivitaId),
              eq(s.appuntamenti.servizioId, servizio.id),
              eq(s.appuntamenti.inizio, inizio),
              isNull(s.appuntamenti.annullatoIl),
            ),
          )
          .limit(1);
        if (doppione) return salta("è già in programma");

        const { chiusure, occupazioni } = await leggiImpegni(
          tx,
          attivitaId,
          new Date(inizio.getTime() - GIORNO_MS),
          new Date(inizio.getTime() + 2 * GIORNO_MS),
        );
        const chiusa = (id: string | null) =>
          chiusure.some((x) => x.risorsaId === id && sovrapposti({ inizio, fine }, x));
        if (chiusa(null)) return salta("l'attività è chiusa");

        const scelte: string[] = [];
        for (const r of diSessione) {
          const libera = (id: string) =>
            !chiusa(id) &&
            !occupazioni.some((o) => o.risorsaId === id && sovrapposti(impegno, o));
          // chi è stato scelto a mano non viene sostituito di nascosto
          const volute = r.possibili.filter((id) => preferite.includes(id));
          const altre = r.possibili.filter((id) => !preferite.includes(id) && libera(id));
          const prese = [...volute, ...altre].slice(0, r.quantita);
          if (prese.length < r.quantita || !prese.every(libera))
            return salta(`${r.tipo.nomeSingolare}: non disponibile`);
          scelte.push(...prese);
        }

        const [nuovo] = await tx
          .insert(s.appuntamenti)
          .values({ attivitaId, servizioId: servizio.id, inizio, fine })
          .returning({ id: s.appuntamenti.id });
        if (scelte.length)
          await tx.insert(s.occupazioni).values(
            scelte.map((risorsaId) => ({
              attivitaId,
              appuntamentoId: nuovo.id,
              risorsaId,
              durante: `[${inizio.toISOString()},${impegno.fine.toISOString()})`,
            })),
          );
        create++;
      });
    } catch (errore) {
      if (!conflitto(errore)) throw errore;
      salta("l'orario è stato appena occupato");
    }
  }
  return { ok: true, create, saltate };
}

/** Date di gruppo che iniziano tra `da` (compreso) e `a` (escluso), con i posti. */
export async function leggiSessioni(db: Db, c: Configurazione, da: Date, a: Date) {
  const attivitaId = c.attivita.id;
  const gruppi = c.servizi.filter((x) => x.capienzaMax > 1);
  if (!gruppi.length) return [];
  const date = await db
    .select()
    .from(s.appuntamenti)
    .where(
      and(
        eq(s.appuntamenti.attivitaId, attivitaId),
        inArray(s.appuntamenti.servizioId, gruppi.map((x) => x.id)),
        gte(s.appuntamenti.inizio, da),
        lt(s.appuntamenti.inizio, a),
      ),
    )
    .orderBy(asc(s.appuntamenti.inizio));
  if (!date.length) return [];
  const ids = date.map((x) => x.id);

  const iscritti = await db
    .select({
      id: s.prenotazioni.appuntamentoId,
      quanti: sql<number>`sum(${s.prenotazioni.nPartecipanti})::int`,
    })
    .from(s.prenotazioni)
    .where(
      and(
        eq(s.prenotazioni.attivitaId, attivitaId),
        inArray(s.prenotazioni.appuntamentoId, ids),
        ne(s.prenotazioni.stato, "annullata"),
      ),
    )
    .groupBy(s.prenotazioni.appuntamentoId);
  const diSessione = await db
    .select()
    .from(s.occupazioni)
    .where(
      and(
        eq(s.occupazioni.attivitaId, attivitaId),
        inArray(s.occupazioni.appuntamentoId, ids),
        isNull(s.occupazioni.prenotazioneId),
      ),
    );
  const impegni = await leggiImpegni(
    db,
    attivitaId,
    new Date(date[0].inizio.getTime() - GIORNO_MS),
    new Date(date.at(-1)!.inizio.getTime() + 3 * GIORNO_MS),
  );
  const ammesse = await leggiAmmesse(db, attivitaId);
  const risorse = c.tipi.flatMap((t) => t.risorse);

  return date.map((x) => {
    const servizio = gruppi.find((g) => g.id === x.servizioId)!;
    const sue = diSessione.filter((o) => o.appuntamentoId === x.id).map((o) => o.risorsaId);
    const quanti = iscritti.find((i) => i.id === x.id)?.quanti ?? 0;
    const annullata = x.annullatoIl !== null;
    const esito = postiLiberi({
      inizio: x.inizio,
      fine: x.fine,
      bufferMinuti: servizio.bufferMinuti,
      capienzaMax: servizio.capienzaMax,
      iscritti: quanti,
      requisiti: servizio.requisiti,
      risorseSessione: annullata ? [] : sue,
      risorse,
      risorseAmmesse: ammesse.get(servizio.id) ?? [],
      orari: c.orari,
      ...impegni,
    });
    return {
      id: x.id,
      servizio,
      inizio: x.inizio,
      fine: x.fine,
      annullata,
      iscritti: quanti,
      posti: annullata ? 0 : esito.posti,
      bloccata: !annullata && esito.bloccata,
      libere: esito.libere,
      risorse: risorse.filter((r) => sue.includes(r.id)).map((r) => r.nome).sort(),
    };
  });
}

type Sessione = Awaited<ReturnType<typeof leggiSessioni>>[number];

/** Assegna le risorse "per partecipante" di una data, prima quelle preferite. */
export async function occupaPartecipanti(
  db: Db,
  attivitaId: string,
  prenotazioneId: string,
  data: Sessione,
  partecipanti: number,
  preferite: string[] = [],
) {
  const preferita = (id: string) => Number(preferite.includes(id));
  const fineImpegno = new Date(data.fine.getTime() + data.servizio.bufferMinuti * MINUTO);
  const righe = data.servizio.requisiti
    .filter((r) => r.per === "partecipante")
    .flatMap((r) =>
      [...data.libere[r.tipoId]]
        .sort((a, b) => preferita(b) - preferita(a))
        .slice(0, r.quantita * partecipanti)
        .map((risorsaId) => ({
          attivitaId,
          appuntamentoId: data.id,
          prenotazioneId,
          risorsaId,
          durante: `[${data.inizio.toISOString()},${fineImpegno.toISOString()})`,
        })),
    );
  if (righe.length) await db.insert(s.occupazioni).values(righe);
}

export type Iscrizione = {
  slug: string;
  appuntamentoId: string;
  partecipanti: number;
  cliente: DatiCliente;
};

/** Iscrive a una data. Il blocco sulla data mette in fila le richieste simultanee. */
export async function prenotaGruppo(
  db: Db,
  richiesta: Iscrizione,
  adesso: Date,
  manuale?: Manuale,
): Promise<Esito> {
  const controllo = controllaCliente(richiesta.cliente);
  if (!controllo.ok) return { ok: false, motivo: "dati", errori: controllo.errori };
  const { slug, appuntamentoId, partecipanti } = richiesta;
  if (!idValido(appuntamentoId) || !Number.isInteger(partecipanti) || partecipanti < 1)
    return OCCUPATO;

  return conRitentativi<Esito>(OCCUPATO, () =>
    db.transaction(async (tx): Promise<Esito> => {
      const c = await leggiConfigurazione(tx, slug);
      if (!c || !statoAbbonamento(c.attivita, adesso).attivo) return OCCUPATO;
      const attivitaId = c.attivita.id;
      const [bloccata] = await tx
        .select()
        .from(s.appuntamenti)
        .where(
          and(
            eq(s.appuntamenti.attivitaId, attivitaId),
            eq(s.appuntamenti.id, appuntamentoId),
          ),
        )
        .for("update");
      if (!bloccata) return OCCUPATO;

      const data = (
        await leggiSessioni(tx, c, bloccata.inizio, new Date(bloccata.inizio.getTime() + 1))
      ).find((x) => x.id === appuntamentoId);
      if (!data || !data.servizio.attivo || partecipanti > data.posti) return OCCUPATO;
      // il titolare può iscrivere anche all'ultimo momento
      const anticipo = manuale ? 0 : data.servizio.anticipoMinimoMinuti;
      if (data.inizio.getTime() < adesso.getTime() + anticipo * MINUTO) return OCCUPATO;

      if (!manuale && (await troppeFuture(tx, attivitaId, controllo.cliente.telefono, adesso)))
        return { ok: false, motivo: "limite" };

      const clienteId = await schedaCliente(tx, attivitaId, controllo.cliente);
      const inAttesa = !manuale && c.attivita.confermaManuale;
      const [prenotazione] = await tx
        .insert(s.prenotazioni)
        .values({
          attivitaId,
          appuntamentoId,
          clienteId,
          nPartecipanti: partecipanti,
          note: controllo.cliente.note,
          stato: inAttesa ? "in_attesa" : "confermata",
        })
        .returning({ id: s.prenotazioni.id, token: s.prenotazioni.tokenDisdetta });

      await occupaPartecipanti(tx, attivitaId, prenotazione.id, data, partecipanti);
      await accoda(tx, {
        attivitaId,
        prenotazioneId: prenotazione.id,
        tipo: inAttesa ? "richiesta" : "conferma",
        avvisaAttivita: !manuale,
        inizio: inAttesa ? undefined : data.inizio,
        adesso,
      });
      return { ok: true, inizio: data.inizio, token: prenotazione.token, inAttesa };
    }),
  );
}

/**
 * Annulla una data futura: senza iscritti si toglie, altrimenti resta segnata
 * come annullata con gli iscritti da avvisare.
 */
export async function annullaSessione(
  db: Db,
  attivitaId: string,
  id: string,
  adesso: Date,
): Promise<boolean> {
  if (!idValido(id)) return false;

  return db.transaction(async (tx) => {
    const questa = and(eq(s.appuntamenti.attivitaId, attivitaId), eq(s.appuntamenti.id, id));
    const [data] = await tx
      .select({ inizio: s.appuntamenti.inizio, annullato: s.appuntamenti.annullatoIl, capienza: s.servizi.capienzaMax })
      .from(s.appuntamenti)
      .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
      .where(questa)
      .for("update", { of: s.appuntamenti });
    if (!data || data.annullato || data.capienza < 2 || data.inizio <= adesso) return false;

    const [iscritto] = await tx
      .select({ id: s.prenotazioni.id })
      .from(s.prenotazioni)
      .where(
        and(eq(s.prenotazioni.attivitaId, attivitaId), eq(s.prenotazioni.appuntamentoId, id)),
      )
      .limit(1);
    if (!iscritto) {
      await tx.delete(s.appuntamenti).where(questa);
      return true;
    }
    await tx.update(s.appuntamenti).set({ annullatoIl: adesso }).where(questa);
    const annullate = await tx
      .update(s.prenotazioni)
      .set({ stato: "annullata" })
      .where(
        and(
          eq(s.prenotazioni.attivitaId, attivitaId),
          eq(s.prenotazioni.appuntamentoId, id),
          inArray(s.prenotazioni.stato, ["confermata", "in_attesa"]),
        ),
      )
      .returning({ id: s.prenotazioni.id });
    for (const p of annullate)
      await accoda(tx, {
        attivitaId,
        prenotazioneId: p.id,
        tipo: "disdetta",
        avvisaAttivita: false,
        adesso,
      });
    await tx
      .update(s.occupazioni)
      .set({ attiva: false })
      .where(
        and(eq(s.occupazioni.attivitaId, attivitaId), eq(s.occupazioni.appuntamentoId, id)),
      );
    return true;
  });
}
