// Dati dell'attività, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { leggiConfigurazione } from "./configurazione";
import { salvaDati, salvaLogo } from "./dati";
import { creaAttivitaDemo, DEMO } from "./demo";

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
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const leggi = async () => (await leggiConfigurazione(tx, slug))!.attivita;
  return { slug, leggi, id: (await leggi()).id };
}

const buoni = { nome: " La  Scuderia ", indirizzo: " Via Roma 1, Torino ", telefono: "+39 011 123 4567" };

describe("dati dell'attività", () => {
  afterAll(() => client.end());

  it("salva nome, indirizzo e telefono; il link non cambia", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      expect(await salvaDati(tx, a.id, buoni)).toEqual({ ok: true });
      expect(await a.leggi()).toMatchObject({
        slug: a.slug,
        nome: "La Scuderia",
        indirizzo: "Via Roma 1, Torino",
        telefono: "+39 011 123 4567",
      });
      await salvaDati(tx, a.id, { ...buoni, indirizzo: "", telefono: " " });
      expect(await a.leggi()).toMatchObject({ indirizzo: null, telefono: null });
    }), 60_000);

  it("rifiuta valori non validi", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      for (const m of [
        { nome: "x" },
        { nome: "x".repeat(81) },
        { indirizzo: "x".repeat(201) },
        { telefono: "chiamami" },
        { telefono: "123" },
        { telefono: "javascript:alert(1)" },
      ])
        expect(await salvaDati(tx, a.id, { ...buoni, ...m })).toMatchObject({ ok: false });
      expect((await a.leggi()).nome).toBe("La Dea Ranch");
    }), 60_000);

  it("sostituisce il logo restituendo quello di prima, solo per la propria attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      expect(await salvaLogo(tx, a.id, "uno")).toBeNull();
      expect(await salvaLogo(tx, a.id, "due")).toBe("uno");
      expect((await a.leggi()).logoUrl).toBe("due");
      expect((await b.leggi()).logoUrl).toBeNull();
      expect(await salvaLogo(tx, a.id, null)).toBe("due");
      expect((await a.leggi()).logoUrl).toBeNull();
    }), 60_000);
});
