// Dati demo e lettura della configurazione, sul database vero con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);

class Annulla extends Error {}

describe("dati demo", () => {
  afterAll(() => client.end());

  it("crea ogni attività una volta sola e la rilegge senza mescolare i dati", async () => {
    await expect(
      db.transaction(async (tx) => {
        const copie = DEMO.map((d) => ({ ...d, slug: `prova-${crypto.randomUUID()}` }));
        for (const d of copie) {
          expect(await creaAttivitaDemo(tx, d)).toBe(true);
          expect(await creaAttivitaDemo(tx, d)).toBe(false); // non sovrascrive
        }
        for (const d of copie) {
          const c = (await leggiConfigurazione(tx, d.slug))!;
          expect(c.attivita.nome).toBe(d.nome);
          expect(c.tipi.map((t) => t.nomePlurale).sort()).toEqual(
            d.tipi.map((t) => t.plurale).sort(),
          );
          expect(c.tipi.flatMap((t) => t.risorse.map((r) => r.nome)).sort()).toEqual(
            d.tipi.flatMap((t) => t.risorse).sort(),
          );
          expect(c.servizi.map((s) => s.nome).sort()).toEqual(
            d.servizi.map((s) => s.nome).sort(),
          );
          for (const s of c.servizi) expect(s.requisiti.length).toBeGreaterThan(0);
          expect(c.orari).toHaveLength(d.giorni.length * d.fasce.length);
        }
        expect(await leggiConfigurazione(tx, "non-esiste")).toBeNull();
        throw new Annulla();
      }),
    ).rejects.toThrow(Annulla);
  }, 60_000);
});
