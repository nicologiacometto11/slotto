// Servizi dal pannello, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { oraRoma, romaInUtc } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { creaPrenotazione } from "./prenota";
import { attivaServizio, type DatiServizio, leggiAmmesse, salvaServizio } from "./servizi";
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

const adesso = new Date("2029-12-01T00:00:00Z");
const martedi = "2030-01-15";
const OK = { ok: true };
const NO = { ok: false, errore: expect.any(String) };

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "salone-demo")!, slug });
  const leggi = async () => (await leggiConfigurazione(tx, slug))!;
  const c = await leggi();
  const tipo = (nome: string) => c.tipi.find((t) => t.nomeSingolare === nome)!;
  const risorsa = (nome: string) => c.tipi.flatMap((t) => t.risorse).find((r) => r.nome === nome)!.id;
  const dati: DatiServizio = {
    nome: " Piega ",
    durata: "45",
    pausa: "15",
    prezzo: "17,50",
    posti: "1",
    anticipoOre: "2",
    requisiti: [{ tipoId: tipo("Operatore").id, quantita: 1, per: "sessione" }],
    ammesse: [],
  };
  const trova = async (nome: string) => (await leggi()).servizi.find((s) => s.nome === nome)!;
  const ore = async (id: string) =>
    (await leggiSlot(tx, await leggi(), id, martedi, adesso)).map((x) => oraRoma(x.inizio));
  return { slug, id: c.attivita.id, c, tipo, risorsa, dati, trova, leggi, ore };
}

describe("servizi", () => {
  afterAll(() => client.end());

  it("crea un servizio prenotabile con i suoi requisiti", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await salvaServizio(tx, a.id, null, a.dati)).toEqual(OK);
      const piega = await a.trova("Piega");
      expect(piega).toMatchObject({
        durataMinuti: 45,
        bufferMinuti: 15,
        prezzoCentesimi: 1750,
        capienzaMax: 1,
        anticipoMinimoMinuti: 120,
        attivo: true,
      });
      expect(piega.requisiti).toEqual([expect.objectContaining({ quantita: 1, per: "sessione" })]);
      expect((await a.ore(piega.id))[0]).toBe("09:00");
    }), 60_000);

  it("modifica dati, requisiti e risorse ammesse", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await salvaServizio(tx, a.id, null, a.dati);
      const { id } = await a.trova("Piega");
      const nuovi: DatiServizio = {
        ...a.dati,
        nome: "Piega lunga",
        prezzo: "",
        requisiti: [{ tipoId: a.tipo("Poltrona").id, quantita: 2, per: "sessione" }],
        // Anna è un'operatrice: il tipo non è più richiesto, quindi viene ignorata
        ammesse: [a.risorsa("Anna"), a.risorsa("Poltrona 1")],
      };
      expect(await salvaServizio(tx, a.id, id, nuovi)).toEqual(OK);
      const s = await a.trova("Piega lunga");
      expect(s.prezzoCentesimi).toBeNull();
      expect(s.requisiti.map((r) => [r.tipo.nomeSingolare, r.quantita])).toEqual([["Poltrona", 2]]);
      expect(await leggiAmmesse(tx, a.id)).toEqual(new Map([[id, [a.risorsa("Poltrona 1")]]]));
      expect((await a.leggi()).servizi).toHaveLength(3);
    }), 60_000);

  it("rifiuta valori non validi senza salvare niente", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const operatore = a.tipo("Operatore").id;
      for (const m of [
        { nome: " " },
        { durata: "0" },
        { durata: "abc" },
        { durata: "30.5" },
        { pausa: "-1" },
        { prezzo: "-3" },
        { prezzo: "10,999" },
        { posti: "0" },
        { anticipoOre: "x" },
        { requisiti: [] },
        { requisiti: [{ tipoId: operatore, quantita: 21, per: "sessione" as const }] },
        { requisiti: [{ tipoId: operatore, quantita: 1, per: "boh" as "sessione" }] },
      ])
        expect(await salvaServizio(tx, a.id, null, { ...a.dati, ...m })).toEqual(NO);
      expect((await a.leggi()).servizi).toHaveLength(2);
    }), 60_000);

  it("non usa né tocca dati di un'altra attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      const altrui = b.c.servizi[0].id;
      expect(await salvaServizio(tx, a.id, altrui, a.dati)).toEqual(NO);
      expect(await attivaServizio(tx, a.id, altrui, false)).toEqual(NO);
      expect(await salvaServizio(tx, a.id, null, { ...a.dati, requisiti: b.dati.requisiti })).toEqual(NO);
      expect(
        await salvaServizio(tx, a.id, null, { ...a.dati, ammesse: [b.risorsa("Anna")] }),
      ).toEqual(NO);
      expect(await b.leggi()).toEqual(b.c);
    }), 60_000);

  it("un servizio disattivato non è più prenotabile", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const { id } = await a.trova("Taglio");
      expect(await attivaServizio(tx, a.id, id, false)).toEqual(OK);
      expect(await a.ore(id)).toEqual([]);
      expect(await attivaServizio(tx, a.id, id, true)).toEqual(OK);
      expect((await a.ore(id)).length).toBeGreaterThan(0);
    }), 60_000);

  it("con prenotazioni non cambia da individuale a gruppo", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await salvaServizio(tx, a.id, null, { ...a.dati, anticipoOre: "0" });
      const { id } = await a.trova("Piega");
      await creaPrenotazione(
        tx,
        {
          slug: a.slug,
          servizioId: id,
          inizio: romaInUtc(martedi, "10:00")!,
          cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" },
        },
        adesso,
      );
      expect(await salvaServizio(tx, a.id, id, { ...a.dati, posti: "4" })).toEqual(NO);
      expect(await salvaServizio(tx, a.id, id, { ...a.dati, durata: "60" })).toEqual(OK);
    }), 60_000);
});
