// Gestione di categorie e risorse dal pannello, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { creaPrenotazione } from "./prenota";
import {
  aggiungiRisorsa,
  aggiungiTipo,
  eliminaRisorsa,
  eliminaTipo,
  impegniFuturi,
  modificaRisorsa,
  modificaTipo,
} from "./risorse";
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

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "salone-demo")!, slug });
  const leggi = async () => (await leggiConfigurazione(tx, slug))!;
  const c = await leggi();
  const operatori = c.tipi.find((t) => t.nomeSingolare === "Operatore")!;
  return { slug, id: c.attivita.id, operatori, leggi, c };
}

const OK = { ok: true };
const NO = { ok: false, errore: expect.any(String) };

describe("risorse", () => {
  afterAll(() => client.end());

  it("aggiunge, rinomina ed elimina una categoria vuota", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await aggiungiTipo(tx, a.id, " Campo ", "Campi")).toEqual(OK);
      const campo = (await a.leggi()).tipi.find((t) => t.nomeSingolare === "Campo")!;
      expect(await modificaTipo(tx, a.id, campo.id, "Sala", "Sale")).toEqual(OK);
      expect((await a.leggi()).tipi.map((t) => t.nomePlurale)).toContain("Sale");
      expect(await eliminaTipo(tx, a.id, campo.id)).toEqual(OK);
      expect((await a.leggi()).tipi).toHaveLength(2);
    }), 60_000);

  it("non elimina categorie con risorse o usate da un servizio", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await eliminaTipo(tx, a.id, a.operatori.id)).toEqual(NO);
      expect((await a.leggi()).tipi).toHaveLength(2);
    }), 60_000);

  it("aggiunge, rinomina e disattiva una risorsa", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await aggiungiRisorsa(tx, a.id, a.operatori.id, "Sara")).toEqual(OK);
      const trova = async () =>
        (await a.leggi()).tipi.flatMap((t) => t.risorse).find((r) => r.nome.startsWith("Sara"))!;
      const sara = await trova();
      expect(await modificaRisorsa(tx, a.id, sara.id, { nome: "Sara B." })).toEqual(OK);
      expect(await modificaRisorsa(tx, a.id, sara.id, { attiva: false })).toEqual(OK);
      expect(await trova()).toMatchObject({ nome: "Sara B.", attiva: false });
    }), 60_000);

  it("rifiuta nomi vuoti o troppo lunghi e identificativi non validi", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await aggiungiTipo(tx, a.id, "  ", "Campi")).toEqual(NO);
      expect(await aggiungiRisorsa(tx, a.id, a.operatori.id, "x".repeat(61))).toEqual(NO);
      expect(await aggiungiRisorsa(tx, a.id, "boh", "Sara")).toEqual(NO);
      expect(await modificaRisorsa(tx, a.id, "boh", { nome: "Sara" })).toEqual(NO);
    }), 60_000);

  it("non tocca le risorse di un'altra attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      const altrui = b.operatori.risorse[0];
      expect(await aggiungiRisorsa(tx, a.id, b.operatori.id, "Intruso")).toEqual(NO);
      expect(await modificaRisorsa(tx, a.id, altrui.id, { attiva: false })).toEqual(NO);
      expect(await modificaTipo(tx, a.id, b.operatori.id, "X", "Y")).toEqual(NO);
      expect(await eliminaTipo(tx, a.id, b.operatori.id)).toEqual(NO);
      expect(await b.leggi()).toEqual(b.c);
    }), 60_000);

  it("elimina un nome senza prenotazioni attive, con i suoi orari", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const anna = a.operatori.risorse.find((r) => r.nome === "Anna")!;
      await tx.insert(s.orari).values({
        attivitaId: a.id,
        risorsaId: anna.id,
        giornoSettimana: 2,
        dalle: "09:00",
        alle: "10:00",
      });
      expect(await eliminaRisorsa(tx, a.id, anna.id)).toEqual(OK);
      expect((await a.leggi()).tipi.flatMap((t) => t.risorse.map((r) => r.nome))).not.toContain("Anna");
      expect((await a.leggi()).orari.filter((o) => o.risorsaId)).toEqual([]);
    }), 60_000);

  it("non elimina chi ha prenotazioni attive; dopo l'annullamento sì", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = new Date("2029-12-01T00:00:00Z");
      await creaPrenotazione(
        tx,
        {
          slug: a.slug,
          servizioId: a.c.servizi.find((x) => x.nome === "Taglio")!.id,
          inizio: romaInUtc("2030-01-15", "10:00")!,
          cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" },
        },
        prima,
      );
      // la prenotazione usa la prima operatrice libera: Anna
      const anna = a.operatori.risorse.find((r) => r.nome === "Anna")!;
      expect(await eliminaRisorsa(tx, a.id, anna.id)).toEqual(NO);
      const [voce] = await leggiAgenda(tx, a.c, "2030-01-15", "2030-01-16");
      await cambiaStato(tx, a.id, voce.id, "annulla", prima);
      expect(await eliminaRisorsa(tx, a.id, anna.id)).toEqual(OK);
    }), 60_000);

  it("non elimina l'unico nome ammesso da un servizio, né quelli altrui", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      const [anna] = a.operatori.risorse;
      await tx.insert(s.serviziRisorseAmmesse).values({
        attivitaId: a.id,
        servizioId: a.c.servizi[0].id,
        risorsaId: anna.id,
      });
      // senza di lei il servizio accetterebbe chiunque: va prima modificato
      expect(await eliminaRisorsa(tx, a.id, anna.id)).toEqual(NO);
      expect(await eliminaRisorsa(tx, a.id, b.operatori.risorse[0].id)).toEqual(NO);
      expect(await eliminaRisorsa(tx, a.id, "boh")).toEqual(NO);
      expect(await b.leggi()).toEqual(b.c);
    }), 60_000);

  it("conta le prenotazioni future di ogni risorsa", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = new Date("2029-12-01T00:00:00Z");
      await creaPrenotazione(
        tx,
        {
          slug: a.slug,
          servizioId: a.c.servizi.find((x) => x.nome === "Taglio")!.id,
          inizio: romaInUtc("2030-01-15", "10:00")!,
          cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" },
        },
        prima,
      );
      expect([...(await impegniFuturi(tx, a.id, prima)).values()]).toEqual([1, 1]);
      expect((await impegniFuturi(tx, a.id, new Date("2030-02-01T00:00:00Z"))).size).toBe(0);
    }), 60_000);
});
