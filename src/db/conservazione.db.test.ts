// Cancellazione automatica dei dati vecchi, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import { pulisciStorico } from "./conservazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { creaPrenotazione } from "./prenota";
import * as s from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);

class Annulla extends Error {}

describe("conservazione", () => {
  afterAll(() => client.end());

  it("dopo 24 mesi cancella appuntamenti e clienti rimasti senza prenotazioni", async () => {
    await expect(
      db.transaction(async (tx) => {
        const slug = `prova-${crypto.randomUUID()}`;
        await creaAttivitaDemo(tx, { ...DEMO[0], slug });
        const c = (await leggiConfigurazione(tx, slug))!;
        const id = c.attivita.id;
        const servizio = c.servizi.find((x) => x.nome === "Lezione singola")!;
        const prenota = (giorno: string, nome: string) =>
          creaPrenotazione(
            tx,
            {
              slug,
              servizioId: servizio.id,
              inizio: romaInUtc(giorno, "10:00")!,
              cliente: { nome, telefono: "3331234567", email: "", note: "" },
            },
            new Date("2029-12-01T00:00:00Z"),
          );
        await prenota("2030-01-15", "Vecchio Cliente");
        await prenota("2030-01-16", "Cliente Fedele");
        await prenota("2031-06-17", "Cliente Fedele");
        // clienti creati "allora"
        await tx
          .update(s.clienti)
          .set({ creatoIl: new Date("2029-12-01T00:00:00Z") })
          .where(eq(s.clienti.attivitaId, id));
        const conta = async () => ({
          appuntamenti: (await tx.select().from(s.appuntamenti).where(eq(s.appuntamenti.attivitaId, id))).length,
          occupazioni: (await tx.select().from(s.occupazioni).where(eq(s.occupazioni.attivitaId, id))).length,
          clienti: (await tx.select().from(s.clienti).where(eq(s.clienti.attivitaId, id))).map((x) => x.nome),
        });

        await pulisciStorico(tx, new Date("2031-12-01T00:00:00Z"));
        expect((await conta()).appuntamenti).toBe(3);
        await pulisciStorico(tx, new Date("2032-02-01T00:00:00Z"));
        expect(await conta()).toEqual({ appuntamenti: 1, occupazioni: 2, clienti: ["Cliente Fedele"] });
        throw new Annulla();
      }),
    ).rejects.toThrow(Annulla);
  }, 60_000);
});
