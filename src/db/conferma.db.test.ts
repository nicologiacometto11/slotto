// Prenotazioni da accettare a mano, con rollback.
import { existsSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { aggiungiGiorni, giornoSettimana, oggiRoma, romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiRichieste, scadiRichieste } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { disdiciDaCliente, leggiPerToken, salvaConferma, spostaDaCliente } from "./gestione";
import { annullaSessione, creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import { inviaNotifiche, type Spedizione } from "./notifiche";
import { creaPrenotazione } from "./prenota";
import * as s from "./schema";
import { leggiSlot } from "./slot";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class Annulla extends Error {}

function inProva(fn: (tx: Tx) => Promise<void>) {
  return expect(
    db.transaction(async (tx) => {
      await fn(tx);
      throw new Annulla();
    }),
  ).rejects.toThrow(Annulla);
}

const ADESSO = new Date();
let giorno = aggiungiGiorni(oggiRoma(ADESSO), 7);
while (!DEMO[0].giorni.includes(giornoSettimana(giorno))) giorno = aggiungiGiorni(giorno, 1);
const alle = (ora: string) => romaInUtc(giorno, ora)!;
const cliente = { nome: "Mario Prova", telefono: "3330001111", email: "mario@example.com", note: "" };

async function prepara(tx: Tx, scelta: "manuale" | "automatica" = "manuale") {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const id = (await leggiConfigurazione(tx, slug))!.attivita.id;
  expect(await salvaConferma(tx, id, scelta)).toEqual({ ok: true });
  const c = (await leggiConfigurazione(tx, slug))!;
  const lezione = c.servizi.find((x) => x.capienzaMax === 1)!;
  const prenota = async (ora = "10:00", manuale = false) => {
    const esito = await creaPrenotazione(
      tx,
      { slug, servizioId: lezione.id, inizio: alle(ora), cliente },
      ADESSO,
      manuale ? { preferite: [] } : undefined,
    );
    if (!esito.ok) throw new Error(esito.motivo);
    return { ...esito, p: (await leggiPerToken(tx, esito.token, ADESSO))! };
  };
  const spedite = async (adesso = ADESSO) => {
    const messaggi: Spedizione[] = [];
    await inviaNotifiche(tx, adesso, {
      attivitaId: id,
      sito: "https://example.com",
      titolari: async () => ["titolare@example.com"],
      invia: async (m) => void messaggi.push(m),
    });
    return messaggi.map((m) => `${m.a[0].split("@")[0]}: ${m.oggetto.split(/ - |:/)[0]}`).sort();
  };
  const promemoria = () =>
    tx
      .select()
      .from(s.notifiche)
      .where(and(eq(s.notifiche.attivitaId, id), eq(s.notifiche.tipo, "promemoria")));
  const orari = async () =>
    (await leggiSlot(tx, c, lezione.id, giorno, ADESSO)).map((x) => x.inizio.getTime());
  return { slug, id, c, lezione, prenota, spedite, promemoria, orari };
}

describe("conferma delle prenotazioni", () => {
  afterAll(() => client.end());

  it("in automatico resta tutto come prima", () =>
    inProva(async (tx) => {
      const a = await prepara(tx, "automatica");
      const r = await a.prenota();
      expect(r).toMatchObject({ inAttesa: false, p: { stato: "confermata" } });
      expect(await a.promemoria()).toHaveLength(1);
      expect(await salvaConferma(tx, a.id, "boh")).toMatchObject({ ok: false });
    }), 60_000);

  it("la richiesta blocca l'orario; accettata, conferma e promemoria", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const r = await a.prenota();
      expect(r).toMatchObject({ inAttesa: true, p: { stato: "in_attesa", modificabile: true } });
      expect(await leggiRichieste(tx, a.c, ADESSO)).toHaveLength(1);
      expect(await a.promemoria()).toHaveLength(0);
      expect(await a.spedite()).toEqual(["mario: Richiesta ricevuta", "titolare: Richiesta da confermare"]);
      // le risorse della demo sono quattro cavalli e più istruttori: si riempie tutto
      while ((await a.orari()).includes(alle("10:00").getTime())) await a.prenota();

      expect(await cambiaStato(tx, a.id, r.p.id, "accetta", ADESSO)).toBe(true);
      expect(await cambiaStato(tx, a.id, r.p.id, "accetta", ADESSO)).toBe(false);
      expect(await a.promemoria()).toHaveLength(1);
      expect(await a.spedite()).toContain("mario: Prenotazione confermata");
    }), 60_000);

  it("rifiutata, l'orario torna libero e il cliente è avvisato", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = await a.orari();
      const r = await a.prenota();
      expect(await cambiaStato(tx, a.id, r.p.id, "rifiuta", ADESSO)).toBe(true);
      expect(await a.orari()).toEqual(prima);
      expect((await leggiPerToken(tx, r.token, ADESSO))!.rifiutataIl).toEqual(ADESSO);
      expect(await a.spedite()).toEqual(["mario: Richiesta non accettata", "titolare: Richiesta da confermare"]);
    }), 60_000);

  it("senza risposta scade all'orario, non prima", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const r = await a.prenota();
      await a.spedite();
      expect(await scadiRichieste(tx, ADESSO, a.id)).toBe(0);
      const dopo = alle("10:05");
      expect(await cambiaStato(tx, a.id, r.p.id, "accetta", dopo)).toBe(false);
      expect(await scadiRichieste(tx, dopo, a.id)).toBe(1);
      expect((await leggiPerToken(tx, r.token, dopo))!).toMatchObject({ stato: "annullata", scadutaIl: dopo });
      expect(await a.spedite(dopo)).toEqual(["mario: Richiesta scaduta"]);
    }), 60_000);

  it("le telefonate sono già confermate", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await a.prenota("10:00", true)).toMatchObject({ inAttesa: false, p: { stato: "confermata" } });
    }), 60_000);

  it("spostare una prenotazione accettata la rimette in attesa", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const r = await a.prenota();
      await cambiaStato(tx, a.id, r.p.id, "accetta", ADESSO);
      await a.spedite();
      const nuovo = new Date((await a.orari()).at(-1)!);
      expect(await spostaDaCliente(tx, r.token, { inizio: nuovo }, ADESSO)).toMatchObject({ ok: true, inAttesa: true });
      expect((await leggiPerToken(tx, r.token, ADESSO))!.stato).toBe("in_attesa");
      expect(await a.promemoria()).toHaveLength(0);
      expect(await a.spedite()).toEqual(["mario: Richiesta ricevuta", "titolare: Spostamento da confermare"]);
      expect(await disdiciDaCliente(tx, r.token, ADESSO)).toBe(true);
    }), 60_000);

  it("nei gruppi la richiesta occupa il posto e segue la data annullata", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const gruppo = a.c.servizi.find((x) => x.capienzaMax > 1)!;
      await creaSessioni(tx, a.c, { servizioId: gruppo.id, giorno, ora: "16:00", settimane: 1, preferite: [] }, ADESSO);
      const leggi = async () => (await leggiSessioni(tx, a.c, alle("16:00"), alle("17:00")))[0];
      const data = await leggi();
      const esito = await prenotaGruppo(tx, { slug: a.slug, appuntamentoId: data.id, partecipanti: 2, cliente }, ADESSO);
      expect(esito).toMatchObject({ ok: true, inAttesa: true });
      expect(await leggi()).toMatchObject({ iscritti: 2, posti: data.posti - 2 });
      expect(await annullaSessione(tx, a.id, data.id, ADESSO)).toBe(true);
      expect(await leggiRichieste(tx, a.c, ADESSO)).toHaveLength(0);
    }), 60_000);
});
