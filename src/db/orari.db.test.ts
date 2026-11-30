// Orari e chiusure dal pannello, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { oraRoma, romaInUtc } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import {
  aggiungiChiusura,
  aggiungiFascia,
  chiusureFuture,
  eliminaChiusura,
  eliminaFascia,
} from "./orari";
import { creaPrenotazione } from "./prenota";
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
  const taglio = c.servizi.find((x) => x.nome === "Taglio")!;
  const risorsa = (nome: string) => c.tipi.flatMap((t) => t.risorse).find((r) => r.nome === nome)!.id;
  const ore = async (giorno = martedi) =>
    (await leggiSlot(tx, await leggi(), taglio.id, giorno, adesso)).map((x) => oraRoma(x.inizio));
  return { slug, id: c.attivita.id, c, leggi, risorsa, ore, taglio };
}

const chiusura = {
  risorsaId: null,
  dal: martedi,
  al: martedi,
  dalle: "",
  alle: "",
  motivo: "",
};

describe("orari", () => {
  afterAll(() => client.end());

  it("aggiunge una fascia su più giorni e la elimina", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const lunedi = "2030-01-14";
      expect(await a.ore(lunedi)).toEqual([]);
      expect(await aggiungiFascia(tx, a.id, null, [1, 7], "10:00", "11:00")).toEqual(OK);
      expect(await a.ore(lunedi)).toEqual(["10:00", "10:30"]);
      const nuove = (await a.leggi()).orari.filter((o) => o.dalle.startsWith("10:00"));
      expect(nuove.map((o) => o.giornoSettimana)).toEqual([1, 7]);
      for (const o of nuove) expect(await eliminaFascia(tx, a.id, o.id)).toEqual(OK);
      expect(await a.ore(lunedi)).toEqual([]);
    }), 60_000);

  it("rifiuta fasce sovrapposte, rovesciate o senza giorni", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = (await a.leggi()).orari.length;
      // il salone apre già 09:00-13:00 il martedì: nessun giorno deve essere salvato
      expect(await aggiungiFascia(tx, a.id, null, [1, 2], "12:00", "14:00")).toEqual(NO);
      expect(await aggiungiFascia(tx, a.id, null, [1], "11:00", "10:00")).toEqual(NO);
      expect(await aggiungiFascia(tx, a.id, null, [], "10:00", "11:00")).toEqual(NO);
      expect(await aggiungiFascia(tx, a.id, null, [8], "10:00", "11:00")).toEqual(NO);
      expect(await aggiungiFascia(tx, a.id, null, [1], "boh", "11:00")).toEqual(NO);
      expect((await a.leggi()).orari).toHaveLength(prima);
    }), 60_000);

  it("dà a una risorsa orari propri, anche sovrapposti all'apertura", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      for (const nome of ["Anna", "Luca"])
        expect(await aggiungiFascia(tx, a.id, a.risorsa(nome), [2], "09:00", "10:00")).toEqual(OK);
      expect(await a.ore()).toEqual(["09:00", "09:30"]);
    }), 60_000);

  it("chiude giornate intere o poche ore, a tutti o a una risorsa", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const tutti = await a.ore();
      expect(await aggiungiChiusura(tx, a.id, { ...chiusura, motivo: " Festa " }, adesso)).toEqual(OK);
      expect(await a.ore()).toEqual([]);
      const [festa] = await chiusureFuture(tx, await a.leggi(), adesso);
      expect(festa).toMatchObject({
        motivo: "Festa",
        risorsa: null,
        inizio: romaInUtc(martedi, "00:00"),
        fine: romaInUtc("2030-01-16", "00:00"),
      });
      expect(await eliminaChiusura(tx, a.id, festa.id)).toEqual(OK);
      expect(await a.ore()).toEqual(tutti);

      const mattina = { ...chiusura, dalle: "09:00", alle: "13:00" };
      expect(await aggiungiChiusura(tx, a.id, mattina, adesso)).toEqual(OK);
      expect((await a.ore())[0]).toBe("14:30");
    }), 60_000);

  it("rifiuta chiusure rovesciate, passate o con date non valide", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      for (const m of [
        { al: "2030-01-14" },
        { dal: "boh" },
        { dalle: "12:00", alle: "11:00" },
        { dal: "2029-01-01", al: "2029-01-01" },
        { motivo: "x".repeat(201) },
      ])
        expect(await aggiungiChiusura(tx, a.id, { ...chiusura, ...m }, adesso)).toEqual(NO);
    }), 60_000);

  it("elenca le prenotazioni toccate da una chiusura senza annullarle", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await creaPrenotazione(
        tx,
        {
          slug: a.slug,
          servizioId: a.taglio.id,
          inizio: romaInUtc(martedi, "10:00")!,
          cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" },
        },
        adesso,
      );
      // la prenotazione usa la prima operatrice libera: Anna
      await aggiungiChiusura(tx, a.id, { ...chiusura, risorsaId: a.risorsa("Anna") }, adesso);
      await aggiungiChiusura(tx, a.id, { ...chiusura, risorsaId: a.risorsa("Luca") }, adesso);
      const elenco = await chiusureFuture(tx, await a.leggi(), adesso);
      const di = (nome: string) => elenco.find((x) => x.risorsa === nome)!.prenotazioni;
      expect(di("Anna")).toEqual([expect.objectContaining({ cliente: "Mario Rossi" })]);
      expect(di("Luca")).toEqual([]);
    }), 60_000);

  it("non tocca orari, chiusure e risorse di un'altra attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await aggiungiChiusura(tx, b.id, chiusura, adesso);
      const [chiusa] = await chiusureFuture(tx, await b.leggi(), adesso);
      const fascia = b.c.orari[0];
      expect(await eliminaFascia(tx, a.id, fascia.id)).toEqual(NO);
      expect(await eliminaChiusura(tx, a.id, chiusa.id)).toEqual(NO);
      expect(await aggiungiFascia(tx, a.id, b.risorsa("Anna"), [1], "10:00", "11:00")).toEqual(NO);
      expect(
        await aggiungiChiusura(tx, a.id, { ...chiusura, risorsaId: b.risorsa("Anna") }, adesso),
      ).toEqual(NO);
      expect(await chiusureFuture(tx, await a.leggi(), adesso)).toEqual([]);
    }), 60_000);
});
