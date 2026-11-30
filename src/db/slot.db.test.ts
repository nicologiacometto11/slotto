// Lettura dal database + calcolo, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { oraRoma } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import * as s from "./schema";
import { leggiSlot } from "./slot";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);

class Annulla extends Error {}

describe("slot dal database", () => {
  afterAll(() => client.end());

  it("usa chiusure e occupazioni della sola attività richiesta", async () => {
    await expect(
      db.transaction(async (tx) => {
        const salone = DEMO.find((d) => d.slug === "salone-demo")!;
        const [mia, altra] = [1, 2].map(() => `prova-${crypto.randomUUID()}`);
        await creaAttivitaDemo(tx, { ...salone, slug: mia });
        await creaAttivitaDemo(tx, { ...salone, slug: altra });
        const a = (await leggiConfigurazione(tx, mia))!;
        const b = (await leggiConfigurazione(tx, altra))!;
        const taglio = a.servizi.find((x) => x.nome === "Taglio")!;
        const adesso = new Date("2029-12-01T00:00:00Z");
        const martedi = "2030-01-15";
        const ore = async () =>
          (await leggiSlot(tx, a, taglio.id, martedi, adesso)).map((x) => oraRoma(x.inizio));

        const tutti = await ore();
        expect(tutti[0]).toBe("09:00");

        // chiusura di un'altra attività: non deve contare
        await tx.insert(s.chiusure).values({
          attivitaId: b.attivita.id,
          inizio: new Date("2030-01-15T00:00:00Z"),
          fine: new Date("2030-01-16T00:00:00Z"),
        });
        expect(await ore()).toEqual(tutti);

        // chiusura propria fino alle 10:00 italiane
        await tx.insert(s.chiusure).values({
          attivitaId: a.attivita.id,
          inizio: new Date("2030-01-15T00:00:00Z"),
          fine: new Date("2030-01-15T09:00:00Z"),
        });
        expect((await ore())[0]).toBe("10:00");

        // entrambi gli operatori occupati 10:00-11:00 italiane
        const [app] = await tx
          .insert(s.appuntamenti)
          .values({
            attivitaId: a.attivita.id,
            servizioId: taglio.id,
            inizio: new Date("2030-01-15T09:00:00Z"),
            fine: new Date("2030-01-15T10:00:00Z"),
          })
          .returning();
        const operatori = a.tipi.find((t) => t.nomeSingolare === "Operatore")!.risorse;
        await tx.insert(s.occupazioni).values(
          operatori.map((r) => ({
            attivitaId: a.attivita.id,
            appuntamentoId: app.id,
            risorsaId: r.id,
            durante: "[2030-01-15T09:00:00Z,2030-01-15T10:00:00Z)",
          })),
        );
        expect((await ore())[0]).toBe("11:00");

        // servizio di un'altra attività: nessuno slot
        expect(await leggiSlot(tx, a, b.servizi[0].id, martedi, adesso)).toEqual([]);
        throw new Annulla();
      }),
    ).rejects.toThrow(Annulla);
  }, 60_000);
});
