// Coda delle email e delle notifiche sul telefono. Si accoda nella stessa transazione della prenotazione; la
// spedizione avviene dopo, e si può ripetere senza doppioni.
import { and, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { componi, componiNotifica, type DatiMessaggio } from "../lib/messaggi";
import type { Iscrizione, Notifica } from "../lib/push";
import { dimenticaDispositivo, dispositiviDi } from "./dispositivi";
import * as s from "./schema";
import type { Db } from "./tipi";

export const ORE_PROMEMORIA = 24;
const MAX_TENTATIVI = 5;
const ATTESA_MS = 10 * 60_000;

export type Evento = {
  attivitaId: string;
  prenotazioneId: string;
  tipo: "conferma" | "spostamento" | "disdetta" | "richiesta" | "rifiuto";
  avvisaAttivita: boolean;
  /** Se c'è, si programma il promemoria. */
  inizio?: Date;
  adesso: Date;
};

export async function accoda(db: Db, e: Evento) {
  const { attivitaId, prenotazioneId, tipo, adesso } = e;
  // i messaggi al cliente non ancora partiti sono superati
  if (tipo !== "conferma")
    await db
      .delete(s.notifiche)
      .where(
        and(
          eq(s.notifiche.attivitaId, attivitaId),
          eq(s.notifiche.prenotazioneId, prenotazioneId),
          eq(s.notifiche.destinatario, "cliente"),
          isNull(s.notifiche.inviataIl),
        ),
      );

  const base = { attivitaId, prenotazioneId };
  const righe: (typeof s.notifiche.$inferInsert)[] = [
    { ...base, tipo, destinatario: "cliente", programmataPer: adesso },
  ];
  if (e.avvisaAttivita)
    righe.push({ ...base, tipo, destinatario: "attivita", programmataPer: adesso });
  if (e.inizio) {
    const promemoria = new Date(e.inizio.getTime() - ORE_PROMEMORIA * 3_600_000);
    if (promemoria > adesso)
      righe.push({
        ...base,
        tipo: "promemoria",
        destinatario: "cliente",
        programmataPer: promemoria,
      });
  }
  await db.insert(s.notifiche).values(righe);
}

export type Spedizione = {
  /** Serve a non spedire due volte lo stesso messaggio. */
  id: string;
  a: string[];
  nomeMittente: string;
  oggetto: string;
  testo: string;
  html: string;
};

export type Postino = {
  invia: (m: Spedizione) => Promise<void>;
  sito: string;
  titolari?: (attivitaId: string) => Promise<string[]>;
  /** Notifica sul telefono; se manca si mandano solo le email. */
  telefono?: (
    a: Iscrizione,
    m: Notifica & { id: string },
  ) => Promise<"inviata" | "scaduta">;
  /** Limita a un'attività (nei test). */
  attivitaId?: string;
};

/** Email di accesso dei titolari (tabella di Supabase Auth). */
async function emailTitolari(db: Db, attivitaId: string) {
  const righe: unknown = await db.execute(sql`
    select u.email from membri m join auth.users u on u.id = m.utente_id
    where m.attivita_id = ${attivitaId} and m.ruolo = 'titolare' and u.email is not null`);
  return (righe as { email: string }[]).map((r) => r.email);
}

/** Spedisce i messaggi scaduti. */
export async function inviaNotifiche(db: Db, adesso: Date, postino: Postino) {
  const n = s.notifiche;
  // prenotazione dei messaggi: chi arriva insieme non prende gli stessi
  const daFare = db
    .select({ id: n.id })
    .from(n)
    .where(
      and(
        isNull(n.inviataIl),
        lte(n.programmataPer, adesso),
        lt(n.tentativi, MAX_TENTATIVI),
        postino.attivitaId ? eq(n.attivitaId, postino.attivitaId) : undefined,
      ),
    )
    .orderBy(n.programmataPer)
    .limit(50)
    .for("update", { skipLocked: true });
  const prese = await db
    .update(n)
    .set({
      tentativi: sql`${n.tentativi} + 1`,
      programmataPer: new Date(adesso.getTime() + ATTESA_MS),
    })
    .where(inArray(n.id, daFare))
    .returning();

  let spedite = 0;
  let fallite = 0;
  for (const riga of prese) {
    const questa = and(eq(n.attivitaId, riga.attivitaId), eq(n.id, riga.id));
    try {
      const dati = await leggiDati(db, riga, adesso, postino.sito);
      // una volta sola, al primo giro, e senza dipendere dall'email
      if (dati && riga.destinatario === "attivita" && riga.tentativi === 1)
        await suiTelefoni(db, riga, dati, postino);
      const messaggio = dati && (await prepara(db, riga, dati, postino));
      if (!messaggio) {
        await db.delete(n).where(questa); // non ha più senso o nessuno a cui scrivere
        continue;
      }
      await postino.invia(messaggio);
      await db.update(n).set({ inviataIl: adesso }).where(questa);
      spedite++;
    } catch (errore) {
      console.error(`Email ${riga.id} non spedita:`, errore);
      fallite++;
    }
  }
  return { spedite, fallite };
}

/** Non fallisce mai: un telefono irraggiungibile non deve fermare le email. */
async function suiTelefoni(
  db: Db,
  riga: typeof s.notifiche.$inferSelect,
  dati: DatiMessaggio,
  { telefono }: Postino,
) {
  if (!telefono) return;
  try {
    const notifica = { id: riga.id, ...componiNotifica(dati) };
    const esiti = await Promise.all(
      (await dispositiviDi(db, riga.attivitaId)).map(async (a) => {
        try {
          return { a, esito: await telefono(a, notifica) };
        } catch (errore) {
          console.error(`Notifica ${riga.id} non arrivata:`, errore);
          return null;
        }
      }),
    );
    for (const x of esiti)
      if (x?.esito === "scaduta")
        await dimenticaDispositivo(db, riga.attivitaId, x.a.endpoint);
  } catch (errore) {
    console.error(`Notifica ${riga.id} non spedita:`, errore);
  }
}

/** Cosa raccontare, o `null` se il messaggio non ha più senso. */
async function leggiDati(
  db: Db,
  riga: typeof s.notifiche.$inferSelect,
  adesso: Date,
  sito: string,
): Promise<DatiMessaggio | null> {
  const [d] = await db
    .select({
      stato: s.prenotazioni.stato,
      token: s.prenotazioni.tokenDisdetta,
      partecipanti: s.prenotazioni.nPartecipanti,
      note: s.prenotazioni.note,
      disdettaClienteIl: s.prenotazioni.disdettaClienteIl,
      spostataClienteIl: s.prenotazioni.spostataClienteIl,
      scadutaIl: s.prenotazioni.scadutaIl,
      inizio: s.appuntamenti.inizio,
      servizio: s.servizi.nome,
      cliente: s.clienti,
      attivita: s.attivita,
    })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
    .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
    .innerJoin(s.attivita, eq(s.attivita.id, s.prenotazioni.attivitaId))
    .where(
      and(
        eq(s.prenotazioni.attivitaId, riga.attivitaId),
        eq(s.prenotazioni.id, riga.prenotazioneId),
      ),
    );
  if (!d) return null;
  // all'attività si racconta cosa è successo; al cliente solo ciò che vale ancora
  if (riga.destinatario === "cliente") {
    const chiusa = riga.tipo === "disdetta" || riga.tipo === "rifiuto";
    if (chiusa !== (d.stato === "annullata")) return null;
    if ((riga.tipo === "richiesta") !== (d.stato === "in_attesa") && !chiusa) return null;
    if (riga.tipo === "promemoria" && d.inizio <= adesso) return null;
  }
  return {
    tipo: riga.tipo,
    destinatario: riga.destinatario,
    attivita: d.attivita,
    servizio: d.servizio,
    inizio: d.inizio,
    partecipanti: d.partecipanti,
    cliente: {
      nome: d.cliente.nome,
      telefono: d.cliente.telefono,
      email: d.cliente.email,
      note: d.note,
    },
    token: d.token,
    dalCliente: d.disdettaClienteIl !== null,
    spostata: d.spostataClienteIl !== null,
    scaduta: d.scadutaIl !== null,
    sito,
  };
}

/** L'email da spedire, o `null` se non c'è nessuno a cui scrivere. */
async function prepara(
  db: Db,
  riga: typeof s.notifiche.$inferSelect,
  dati: DatiMessaggio,
  postino: Postino,
): Promise<Spedizione | null> {
  const a =
    riga.destinatario === "cliente"
      ? dati.cliente.email
        ? [dati.cliente.email]
        : []
      : await (postino.titolari ?? ((id) => emailTitolari(db, id)))(riga.attivitaId);
  if (!a.length) return null;
  return { id: riga.id, a, nomeMittente: dati.attivita.nome, ...componi(dati) };
}
