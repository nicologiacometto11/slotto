// Coda delle email: cosa si accoda e cosa si spedisce (con un postino finto).
import { existsSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import {
  dimenticaUtente,
  dispositiviDi,
  haDispositivo,
  salvaDispositivo,
  togliDispositivo,
} from "./dispositivi";
import { disdiciDaCliente, spostaDaCliente } from "./gestione";
import { annullaSessione, creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import { inviaNotifiche, type Spedizione } from "./notifiche";
import { creaPrenotazione } from "./prenota";
import * as s from "./schema";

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

const adesso = new Date("2029-12-01T00:00:00Z");
const martedi = "2030-01-15";
const alle = (ora: string) => romaInUtc(martedi, ora)!;
const giornoPrima = new Date(alle("10:00").getTime() - 24 * 3_600_000);

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "ladearanch")!, slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const id = c.attivita.id;
  const singola = c.servizi.find((x) => x.nome === "Lezione singola")!;
  const prenota = async (email = "mario@example.com", manuale = false, quando = adesso) => {
    const r = await creaPrenotazione(
      tx,
      {
        slug,
        servizioId: singola.id,
        inizio: alle("10:00"),
        cliente: { nome: "Mario Rossi", telefono: "3331234567", email, note: "" },
      },
      quando,
      manuale ? { preferite: [] } : undefined,
    );
    if (!r.ok) throw new Error("prenotazione non riuscita");
    return r.token;
  };
  const spedite: Spedizione[] = [];
  const spedisci = async (quando = adesso, fallisce = false) => {
    spedite.length = 0;
    const esito = await inviaNotifiche(tx, quando, {
      attivitaId: id,
      sito: "https://slotto.eu",
      titolari: async () => ["titolare@example.com"],
      invia: async (m) => {
        if (fallisce) throw new Error("posta giù");
        spedite.push(m);
      },
    });
    return esito;
  };
  const a = () => spedite.map((m) => `${m.a.join(",")} | ${m.oggetto.split(/[-:]/)[0].trim()}`).sort();
  const inCoda = async () =>
    (
      await tx
        .select()
        .from(s.notifiche)
        .where(and(eq(s.notifiche.attivitaId, id), isNull(s.notifiche.inviataIl)))
    )
      .map((n) => `${n.destinatario}:${n.tipo}`)
      .sort();
  return { slug, c, id, prenota, spedisci, spedite, a, inCoda };
}

describe("email", () => {
  afterAll(() => client.end());

  it("alla prenotazione online scrive a cliente e titolare, una volta sola", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      await x.prenota();
      expect(await x.spedisci()).toEqual({ spedite: 2, fallite: 0 });
      expect(x.a()).toEqual([
        "mario@example.com | Prenotazione confermata",
        "titolare@example.com | Nuova prenotazione",
      ]);
      expect(await x.spedisci()).toEqual({ spedite: 0, fallite: 0 });
      expect(await x.inCoda()).toEqual(["cliente:promemoria"]);
    }), 60_000);

  it("inserita a mano: solo il cliente; senza email: nessun messaggio a lui", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      await x.prenota("mario@example.com", true);
      await x.prenota("");
      await x.spedisci();
      expect(x.a()).toEqual([
        "mario@example.com | Prenotazione confermata",
        "titolare@example.com | Nuova prenotazione",
      ]);
    }), 60_000);

  it("il promemoria parte 24 ore prima; non c'è se si prenota più tardi", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      await x.prenota();
      await x.spedisci();
      await x.spedisci(new Date(giornoPrima.getTime() - 60_000));
      expect(x.spedite).toEqual([]);
      await x.spedisci(giornoPrima);
      expect(x.a()).toEqual(["mario@example.com | Promemoria"]);

      const y = await prepara(tx);
      await y.prenota("mario@example.com", false, new Date(giornoPrima.getTime() + 60_000));
      expect(await y.inCoda()).not.toContain("cliente:promemoria");
    }), 60_000);

  it("disdetta del cliente: scrive a entrambi e toglie il promemoria", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      const token = await x.prenota();
      await x.spedisci();
      await disdiciDaCliente(tx, token, adesso);
      await x.spedisci();
      expect(x.a()).toEqual([
        "mario@example.com | Prenotazione disdetta",
        "titolare@example.com | Disdetta",
      ]);
      expect(await x.inCoda()).toEqual([]);
    }), 60_000);

  it("spostamento: un solo messaggio aggiornato e nuovo promemoria", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      const token = await x.prenota();
      // spostata prima che la conferma partisse
      await spostaDaCliente(tx, token, { inizio: alle("16:00") }, adesso);
      await x.spedisci();
      expect(x.a()).toEqual([
        "mario@example.com | Prenotazione spostata",
        "titolare@example.com | Nuova prenotazione",
        "titolare@example.com | Prenotazione spostata",
      ]);
      await x.spedisci(giornoPrima);
      expect(x.spedite).toEqual([]);
      await x.spedisci(new Date(alle("16:00").getTime() - 24 * 3_600_000));
      expect(x.spedite).toHaveLength(1);
    }), 60_000);

  it("annullata dall'attività (singola o data di gruppo): solo i clienti", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      await x.prenota();
      await x.spedisci();
      const [voce] = await leggiAgenda(tx, x.c, martedi, "2030-01-16");
      await cambiaStato(tx, x.id, voce.id, "annulla", adesso);
      await x.spedisci();
      expect(x.a()).toEqual(["mario@example.com | Prenotazione annullata"]);

      const gruppo = x.c.servizi.find((v) => v.capienzaMax > 1)!;
      await creaSessioni(tx, x.c, { servizioId: gruppo.id, giorno: martedi, ora: "17:00", settimane: 1, preferite: [] }, adesso);
      const [data] = await leggiSessioni(tx, x.c, alle("16:59"), alle("17:01"));
      await prenotaGruppo(tx, { slug: x.slug, appuntamentoId: data.id, partecipanti: 1, cliente: { nome: "Lia", telefono: "3330000000", email: "lia@example.com", note: "" } }, adesso);
      await x.spedisci();
      await annullaSessione(tx, x.id, data.id, adesso);
      await x.spedisci();
      expect(x.a()).toEqual(["lia@example.com | Prenotazione annullata"]);
    }), 60_000);

  it("se l'invio fallisce riprova più tardi, al massimo cinque volte", () =>
    inProva(async (tx) => {
      const x = await prepara(tx);
      await x.prenota("mario@example.com", true);
      let quando = adesso;
      for (let i = 0; i < 5; i++) {
        expect(await x.spedisci(quando, true)).toEqual({ spedite: 0, fallite: 1 });
        expect(await x.spedisci(quando)).toEqual({ spedite: 0, fallite: 0 });
        quando = new Date(quando.getTime() + 11 * 60_000);
      }
      expect(await x.spedisci(quando)).toEqual({ spedite: 0, fallite: 0 });
    }), 60_000);

  const telefono = (endpoint: string) => ({
    endpoint: `https://web.push.apple.com/${endpoint}`,
    p256dh: "B".repeat(87),
    auth: "a".repeat(22),
  });

  async function conTelefono(tx: Tx) {
    const x = await prepara(tx);
    const utenteId = crypto.randomUUID();
    await tx.insert(s.membri).values({ attivitaId: x.id, utenteId, ruolo: "staff" });
    expect(await salvaDispositivo(tx, x.id, utenteId, telefono("uno"))).toBe(true);
    const arrivate: string[] = [];
    const invia = (opzioni: { email?: boolean; esito?: "inviata" | "scaduta"; quando?: Date } = {}) =>
      inviaNotifiche(tx, opzioni.quando ?? adesso, {
        attivitaId: x.id,
        sito: "https://slotto.eu",
        titolari: async () => ["titolare@example.com"],
        invia: async () => {
          if (opzioni.email === false) throw new Error("posta giù");
        },
        telefono: async (d, m) => {
          arrivate.push(`${d.endpoint.split("/").pop()} | ${m.titolo} | ${m.testo}`);
          return opzioni.esito ?? "inviata";
        },
      });
    return { ...x, utenteId, arrivate, invia };
  }

  it("avvisa sul telefono dell'attività, una volta sola", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      await x.prenota();
      await x.invia();
      await x.invia();
      expect(x.arrivate).toHaveLength(1);
      expect(x.arrivate[0]).toContain("uno | Nuova prenotazione | Mario Rossi · Lezione singola");
    }));

  it("ciò che inserisce chi gestisce non suona", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      await x.prenota("mario@example.com", true);
      await x.invia();
      expect(x.arrivate).toEqual([]);
    }));

  it("se l'email fallisce la notifica parte lo stesso e non si ripete", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      await x.prenota();
      await x.invia({ email: false });
      await x.invia({ quando: new Date(adesso.getTime() + 11 * 60_000) });
      expect(x.arrivate).toHaveLength(1);
    }));

  it("un telefono che non risponde più si dimentica", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      await x.prenota();
      await x.invia({ esito: "scaduta" });
      expect(await dispositiviDi(tx, x.id)).toEqual([]);
    }));

  it("un telefono di un'altra attività non riceve niente", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      const altra = await prepara(tx);
      const utenteId = crypto.randomUUID();
      await tx.insert(s.membri).values({ attivitaId: altra.id, utenteId, ruolo: "titolare" });
      await salvaDispositivo(tx, altra.id, utenteId, telefono("altrui"));
      await x.prenota();
      await x.invia();
      expect(x.arrivate.map((r) => r.split(" | ")[0])).toEqual(["uno"]);
    }));

  it("chi non è più collaboratore non riceve più", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      await tx
        .delete(s.membri)
        .where(and(eq(s.membri.attivitaId, x.id), eq(s.membri.utenteId, x.utenteId)));
      expect(await dispositiviDi(tx, x.id)).toEqual([]);
    }));

  it("accende, spegne e tiene al massimo dieci telefoni a persona", () =>
    inProva(async (tx) => {
      const x = await conTelefono(tx);
      const uno = telefono("uno").endpoint;
      expect(await haDispositivo(tx, x.id, x.utenteId, uno)).toBe(true);
      expect(await haDispositivo(tx, x.id, crypto.randomUUID(), uno)).toBe(false);
      await togliDispositivo(tx, x.id, crypto.randomUUID(), uno);
      expect(await dispositiviDi(tx, x.id)).toHaveLength(1);
      for (let i = 0; i < 12; i++) await salvaDispositivo(tx, x.id, x.utenteId, telefono(`n${i}`));
      expect(await dispositiviDi(tx, x.id)).toHaveLength(10);
      expect(await haDispositivo(tx, x.id, x.utenteId, telefono("n11").endpoint)).toBe(true);
      await togliDispositivo(tx, x.id, x.utenteId, telefono("n11").endpoint);
      expect(await dispositiviDi(tx, x.id)).toHaveLength(9);
      await dimenticaUtente(tx, x.utenteId);
      expect(await dispositiviDi(tx, x.id)).toEqual([]);
    }));
});

