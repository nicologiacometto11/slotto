// Ciò che il cliente può fare dal suo link personale: disdire e spostare.
import { and, eq } from "drizzle-orm";
import { statoAbbonamento } from "../lib/abbonamento";
import { oggiRoma } from "../lib/tempo";
import { cambiaStato } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { conRitentativi } from "./conflitti";
import { errore, idValido, OK, type Risultato } from "./esito";
import { leggiSessioni, occupaPartecipanti } from "./gruppi";
import { type Esito, occupaSlot } from "./prenota";
import { accoda } from "./notifiche";
import * as s from "./schema";
import { leggiSlot } from "./slot";
import type { Db } from "./tipi";

const ORA_MS = 3_600_000;
const OCCUPATO = { ok: false, motivo: "occupato" } as const;

/** La prenotazione di un link, con ciò che serve a mostrarla; `null` se non esiste. */
export async function leggiPerToken(db: Db, token: string, adesso: Date) {
  if (!idValido(token)) return null;
  const [r] = await db
    .select({
      id: s.prenotazioni.id,
      stato: s.prenotazioni.stato,
      nPartecipanti: s.prenotazioni.nPartecipanti,
      appuntamentoId: s.appuntamenti.id,
      inizio: s.appuntamenti.inizio,
      fine: s.appuntamenti.fine,
      servizioId: s.appuntamenti.servizioId,
      nome: s.clienti.nome,
      rifiutataIl: s.prenotazioni.rifiutataIl,
      scadutaIl: s.prenotazioni.scadutaIl,
      slug: s.attivita.slug,
    })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
    .innerJoin(s.attivita, eq(s.attivita.id, s.prenotazioni.attivitaId))
    .where(eq(s.prenotazioni.tokenDisdetta, token));
  if (!r) return null;
  const c = (await leggiConfigurazione(db, r.slug))!;
  const servizio = c.servizi.find((x) => x.id === r.servizioId)!;
  const mancano = r.inizio.getTime() - adesso.getTime();
  return {
    ...r,
    c,
    servizio,
    // una richiesta non ancora accettata si può ritirare fino all'ultimo
    modificabile:
      mancano > 0 &&
      (r.stato === "in_attesa" ||
        (r.stato === "confermata" && mancano >= c.attivita.preavvisoOre * ORA_MS)),
  };
}

/** Blocca la prenotazione e la rilegge: due richieste insieme passano in fila. */
async function bloccata(db: Db, token: string, adesso: Date) {
  if (!idValido(token)) return null;
  await db
    .select({ id: s.prenotazioni.id })
    .from(s.prenotazioni)
    .where(eq(s.prenotazioni.tokenDisdetta, token))
    .for("update");
  const p = await leggiPerToken(db, token, adesso);
  return p?.modificabile ? p : null;
}

export function disdiciDaCliente(db: Db, token: string, adesso: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const p = await bloccata(tx, token, adesso);
    if (!p) return false;
    const attivitaId = p.c.attivita.id;
    if (!(await cambiaStato(tx, attivitaId, p.id, "annulla", adesso, "cliente")))
      return false;
    await tx
      .update(s.prenotazioni)
      .set({ disdettaClienteIl: adesso })
      .where(and(eq(s.prenotazioni.attivitaId, attivitaId), eq(s.prenotazioni.id, p.id)));
    return true;
  });
}

class NonDisponibile extends Error {}

export type Destinazione = { inizio: Date } | { data: string };

type Prenotata = NonNullable<Awaited<ReturnType<typeof leggiPerToken>>>;
type Transazione = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Trasferisce la prenotazione (stesso servizio, stesso link) dentro una
 * transazione: le vecchie risorse si liberano e le nuove si prendono insieme.
 * Se qualcosa non va si lancia `NonDisponibile` e resta tutto com'era.
 */
async function trasferisci(
  tx: Transazione,
  p: Prenotata,
  token: string,
  a: Destinazione,
  adesso: Date,
  chi:
    | { cliente: true }
    // chi gestisce non ha preavvisi, e può scegliere con chi
    | { cliente: false; preferite: string[] },
): Promise<Esito> {
  if (!statoAbbonamento(p.c.attivita, adesso).attivo || !p.servizio.attivo)
    throw new NonDisponibile();
  const attivitaId = p.c.attivita.id;
  const gruppo = p.servizio.capienzaMax > 1;
  if (gruppo !== "data" in a) throw new NonDisponibile();
  const anticipo = chi.cliente ? p.servizio.anticipoMinimoMinuti : 0;
  const c = chi.cliente
    ? p.c
    : { ...p.c, servizi: p.c.servizi.map((x) => ({ ...x, anticipoMinimoMinuti: 0 })) };
  const scelte = chi.cliente ? [] : chi.preferite;

  // il nuovo orario del cliente va approvato, se l'attività conferma a mano
  const inAttesa = chi.cliente && (c.attivita.confermaManuale || p.stato === "in_attesa");
  const cambio = {
    stato: inAttesa ? ("in_attesa" as const) : ("confermata" as const),
    // l'etichetta in agenda vale solo per l'ultimo spostamento
    spostataClienteIl: chi.cliente ? adesso : null,
  };
  const avvisa = (inizio: Date) =>
    accoda(tx, {
      attivitaId,
      prenotazioneId: p.id,
      tipo: inAttesa ? "richiesta" : "spostamento",
      // ciò che il titolare fa da sé non serve segnalarglielo
      avvisaAttivita: chi.cliente,
      inizio: inAttesa ? undefined : inizio,
      adesso,
    });
  const questa = and(
    eq(s.prenotazioni.attivitaId, attivitaId),
    eq(s.prenotazioni.id, p.id),
  );
  // le risorse di prima: si liberano e si riprendono se possibile
  const sue = and(
    eq(s.occupazioni.attivitaId, attivitaId),
    eq(s.occupazioni.appuntamentoId, p.appuntamentoId),
    gruppo ? eq(s.occupazioni.prenotazioneId, p.id) : undefined,
  );
  const prima = (await tx.delete(s.occupazioni).where(sue).returning()).map(
    (o) => o.risorsaId,
  );

  if ("data" in a) {
    if (!idValido(a.data) || a.data === p.appuntamentoId) throw new NonDisponibile();
    const [riga] = await tx
      .select()
      .from(s.appuntamenti)
      .where(and(eq(s.appuntamenti.attivitaId, attivitaId), eq(s.appuntamenti.id, a.data)))
      .for("update");
    if (!riga || riga.servizioId !== p.servizioId) throw new NonDisponibile();
    const data = (
      await leggiSessioni(tx, c, riga.inizio, new Date(riga.inizio.getTime() + 1))
    ).find((x) => x.id === a.data);
    const primaUtile = adesso.getTime() + anticipo * 60_000;
    if (!data || p.nPartecipanti > data.posti || data.inizio.getTime() < primaUtile)
      throw new NonDisponibile();
    await tx
      .update(s.prenotazioni)
      .set({ ...cambio, appuntamentoId: data.id })
      .where(questa);
    await occupaPartecipanti(tx, attivitaId, p.id, data, p.nPartecipanti, prima);
    await avvisa(data.inizio);
    return { ok: true, inizio: data.inizio, token, inAttesa };
  }

  const { inizio } = a;
  if (Number.isNaN(inizio.getTime()) || inizio.getTime() === p.inizio.getTime())
    throw new NonDisponibile();
  const slot = (await leggiSlot(tx, c, p.servizioId, oggiRoma(inizio), adesso)).find(
    (x) => x.inizio.getTime() === inizio.getTime(),
  );
  if (!slot) throw new NonDisponibile();
  // una scelta non libera blocca tutto: niente sostituzioni di nascosto
  const libere = Object.values(slot.libere).flat();
  if (!scelte.every((id) => libere.includes(id))) throw new NonDisponibile();
  const [nuovo] = await tx
    .insert(s.appuntamenti)
    .values({ attivitaId, servizioId: p.servizioId, inizio, fine: slot.fine })
    .returning({ id: s.appuntamenti.id });
  await tx
    .update(s.prenotazioni)
    .set({ ...cambio, appuntamentoId: nuovo.id })
    .where(questa);
  // prima chi è stato scelto, poi chi c'era già
  const preferite = [
    ...scelte,
    ...prima.filter((id) => {
      const stessoTipo = (altro: string) =>
        Object.values(slot.libere).some((ids) => ids.includes(id) && ids.includes(altro));
      return !scelte.some(stessoTipo);
    }),
  ];
  await occupaSlot(tx, {
    attivitaId,
    appuntamentoId: nuovo.id,
    prenotazioneId: p.id,
    servizio: p.servizio,
    slot,
    preferite,
  });
  await tx
    .delete(s.appuntamenti)
    .where(
      and(
        eq(s.appuntamenti.attivitaId, attivitaId),
        eq(s.appuntamenti.id, p.appuntamentoId),
      ),
    );
  await avvisa(inizio);
  return { ok: true, inizio, token, inAttesa };
}

/** Esegue uno spostamento: se non si può, torna "occupato" senza cambiare niente. */
function inTransazione(db: Db, fn: (tx: Transazione) => Promise<Esito>): Promise<Esito> {
  return conRitentativi<Esito>(OCCUPATO, async () => {
    try {
      return await db.transaction(fn);
    } catch (e) {
      if (e instanceof NonDisponibile) return OCCUPATO;
      throw e;
    }
  });
}

/** Il cliente sposta dal suo link, rispettando il preavviso. */
export function spostaDaCliente(
  db: Db,
  token: string,
  a: Destinazione,
  adesso: Date,
): Promise<Esito> {
  return inTransazione(db, async (tx) => {
    const p = await bloccata(tx, token, adesso);
    if (!p) throw new NonDisponibile();
    return trasferisci(tx, p, token, a, adesso, { cliente: true });
  });
}

/**
 * La prenotazione di questa attività che chi gestisce può spostare: confermata
 * e non ancora iniziata. `null` altrimenti.
 */
export async function daSpostare(db: Db, attivitaId: string, id: string, adesso: Date) {
  if (!idValido(id)) return null;
  const [r] = await db
    .select({ token: s.prenotazioni.tokenDisdetta })
    .from(s.prenotazioni)
    .where(and(eq(s.prenotazioni.attivitaId, attivitaId), eq(s.prenotazioni.id, id)));
  if (!r) return null;
  const p = await leggiPerToken(db, r.token, adesso);
  return p && p.stato === "confermata" && p.inizio > adesso ? { ...p, token: r.token } : null;
}

/** Spostamento dall'agenda. Il cliente riceve l'email, se l'ha lasciata. */
export function spostaDaAttivita(
  db: Db,
  attivitaId: string,
  id: string,
  a: Destinazione,
  adesso: Date,
  preferite: string[] = [],
): Promise<Esito> {
  return inTransazione(db, async (tx) => {
    // due modifiche insieme alla stessa prenotazione passano in fila
    if (idValido(id))
      await tx
        .select({ id: s.prenotazioni.id })
        .from(s.prenotazioni)
        .where(and(eq(s.prenotazioni.attivitaId, attivitaId), eq(s.prenotazioni.id, id)))
        .for("update");
    const p = await daSpostare(tx, attivitaId, id, adesso);
    if (!p) throw new NonDisponibile();
    return trasferisci(tx, p, p.token, a, adesso, { cliente: false, preferite });
  });
}

export async function salvaPreavviso(
  db: Db,
  attivitaId: string,
  ore: string,
): Promise<Risultato> {
  const n = /^\d+$/.test(ore.trim()) ? Number(ore) : NaN;
  if (!(n >= 0 && n <= 720)) return errore("Indica le ore, da 0 a 720.");
  await db
    .update(s.attivita)
    .set({ preavvisoOre: n })
    .where(eq(s.attivita.id, attivitaId));
  return OK;
}

export async function salvaConferma(
  db: Db,
  attivitaId: string,
  scelta: string,
): Promise<Risultato> {
  if (scelta !== "automatica" && scelta !== "manuale")
    return errore("Scegli come confermare le prenotazioni.");
  await db
    .update(s.attivita)
    .set({ confermaManuale: scelta === "manuale" })
    .where(eq(s.attivita.id, attivitaId));
  return OK;
}
