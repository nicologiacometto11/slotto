// Chiusura di un'attività: consegna dei suoi dati e cancellazione definitiva.
import { asc, eq, inArray, sql } from "drizzle-orm";
import { csv } from "../lib/csv";
import { oggiRoma, oraRoma } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import * as s from "./schema";
import type { Db } from "./tipi";

const GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
const quando = (d: Date | null) => (d ? `${oggiRoma(d)} ${oraRoma(d)}` : "");
const siNo = (v: boolean) => (v ? "sì" : "no");

/** Chi ha accesso, con l'email dell'account. */
function membri(db: Db, attivitaId: string) {
  return db
    .select({
      utenteId: s.membri.utenteId,
      ruolo: s.membri.ruolo,
      email: sql<string | null>`(select u.email from auth.users u where u.id = membri.utente_id)`,
    })
    .from(s.membri)
    .where(eq(s.membri.attivitaId, attivitaId))
    .orderBy(asc(s.membri.ruolo));
}

/** I dati di una sola attività come file CSV (nome del file → contenuto). */
export async function esportaAttivita(db: Db, slug: string) {
  const c = await leggiConfigurazione(db, slug);
  if (!c) return null;
  const a = c.attivita;
  const risorse = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));
  const clienti = await db
    .select()
    .from(s.clienti)
    .where(eq(s.clienti.attivitaId, a.id))
    .orderBy(asc(s.clienti.nome));
  const prenotazioni = await db
    .select({
      p: s.prenotazioni,
      inizio: s.appuntamenti.inizio,
      fine: s.appuntamenti.fine,
      servizio: s.servizi.nome,
      cliente: s.clienti,
    })
    .from(s.prenotazioni)
    .innerJoin(s.appuntamenti, eq(s.appuntamenti.id, s.prenotazioni.appuntamentoId))
    .innerJoin(s.servizi, eq(s.servizi.id, s.appuntamenti.servizioId))
    .innerJoin(s.clienti, eq(s.clienti.id, s.prenotazioni.clienteId))
    .where(eq(s.prenotazioni.attivitaId, a.id))
    .orderBy(asc(s.appuntamenti.inizio));
  const occupazioni = await db
    .select()
    .from(s.occupazioni)
    .where(eq(s.occupazioni.attivitaId, a.id));
  const chiusure = await db
    .select()
    .from(s.chiusure)
    .where(eq(s.chiusure.attivitaId, a.id))
    .orderBy(asc(s.chiusure.inizio));
  const chi = (id: string | null) => (id ? risorse.get(id) : "Tutta l'attività");

  return {
    attivita: a,
    file: {
      "attivita.csv": csv(
        ["Nome", "Indirizzo della pagina", "Indirizzo", "Telefono", "Logo", "Creata il"],
        [[a.nome, a.slug, a.indirizzo, a.telefono, a.logoUrl, quando(a.creatoIl)]],
      ),
      "accessi.csv": csv(
        ["Email", "Ruolo"],
        (await membri(db, a.id)).map((m) => [m.email, m.ruolo]),
      ),
      "clienti.csv": csv(
        ["Nome", "Telefono", "Email", "Registrato il", "Nota privata"],
        clienti.map((x) => [x.nome, x.telefono, x.email, quando(x.creatoIl), x.notaPrivata]),
      ),
      "prenotazioni.csv": csv(
        ["Giorno", "Dalle", "Alle", "Servizio", "Cliente", "Telefono", "Email", "Persone", "Stato", "Con", "Note"],
        prenotazioni.map(({ p, inizio, fine, servizio, cliente }) => [
          oggiRoma(inizio),
          oraRoma(inizio),
          oraRoma(fine),
          servizio,
          cliente.nome,
          cliente.telefono,
          cliente.email,
          p.nPartecipanti,
          p.stato,
          occupazioni
            .filter(
              (o) =>
                o.appuntamentoId === p.appuntamentoId &&
                (o.prenotazioneId === null || o.prenotazioneId === p.id),
            )
            .map((o) => risorse.get(o.risorsaId))
            .join(", "),
          p.note,
        ]),
      ),
      "servizi.csv": csv(
        ["Nome", "Durata (minuti)", "Pausa (minuti)", "Prezzo (€)", "Posti", "Attivo"],
        c.servizi.map((x) => [
          x.nome,
          x.durataMinuti,
          x.bufferMinuti,
          x.prezzoCentesimi === null ? "" : String(x.prezzoCentesimi / 100).replace(".", ","),
          x.capienzaMax,
          siNo(x.attivo),
        ]),
      ),
      "persone-e-cose.csv": csv(
        ["Gruppo", "Nome", "Attivo"],
        c.tipi.flatMap((t) => t.risorse.map((r) => [t.nomePlurale, r.nome, siNo(r.attiva)])),
      ),
      "orari.csv": csv(
        ["Di chi", "Giorno", "Dalle", "Alle"],
        c.orari.map((o) => [
          chi(o.risorsaId),
          GIORNI[o.giornoSettimana - 1],
          o.dalle.slice(0, 5),
          o.alle.slice(0, 5),
        ]),
      ),
      "chiusure.csv": csv(
        ["Di chi", "Dal", "Al", "Motivo"],
        chiusure.map((x) => [chi(x.risorsaId), quando(x.inizio), quando(x.fine), x.motivo]),
      ),
    },
  };
}

/** Che cosa sparirebbe, e quali account resterebbero senza motivo di esistere. */
export async function riepilogoChiusura(db: Db, slug: string) {
  const [a] = await db.select().from(s.attivita).where(eq(s.attivita.slug, slug));
  if (!a) return null;
  const quanti = async (tabella: typeof s.clienti | typeof s.prenotazioni | typeof s.servizi) =>
    (await db.select().from(tabella).where(eq(tabella.attivitaId, a.id))).length;
  const suoi = await membri(db, a.id);
  const ids = suoi.map((m) => m.utenteId);
  // si tengono gli account che servono altrove e i super admin
  const altrove = ids.length
    ? await db.select().from(s.membri).where(inArray(s.membri.utenteId, ids))
    : [];
  const admin = ids.length
    ? await db.select().from(s.profili).where(inArray(s.profili.utenteId, ids))
    : [];
  const daCancellare = suoi.filter(
    (m) =>
      !altrove.some((x) => x.utenteId === m.utenteId && x.attivitaId !== a.id) &&
      !admin.some((x) => x.utenteId === m.utenteId && x.superAdmin),
  );
  return {
    attivita: a,
    clienti: await quanti(s.clienti),
    prenotazioni: await quanti(s.prenotazioni),
    servizi: await quanti(s.servizi),
    accessi: suoi.length,
    account: daCancellare.map((m) => ({ id: m.utenteId, email: m.email })),
  };
}

/** Cancella l'attività: tutto ciò che le appartiene segue a cascata. */
export async function cancellaAttivita(db: Db, attivitaId: string) {
  const righe = await db
    .delete(s.attivita)
    .where(eq(s.attivita.id, attivitaId))
    .returning({ id: s.attivita.id });
  return righe.length === 1;
}
