// Protezioni contro lo spam, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import { consuma, pulisciLimiti, restituisci } from "./limiti";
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

const adesso = new Date("2029-12-01T10:30:00Z");
const ORA = 3_600_000;
const LIMITE = { ok: false, motivo: "limite" };

describe("limiti", () => {
  afterAll(() => client.end());

  it("concede fino al massimo, poi rifiuta fino alla finestra successiva", () =>
    inProva(async (tx) => {
      const chiave = `prova:${crypto.randomUUID()}`;
      const prova = (quando = adesso) => consuma(tx, chiave, 3, ORA, quando);
      for (let i = 0; i < 3; i++) expect(await prova()).toBe(true);
      expect(await prova()).toBe(false);
      expect(await prova(new Date(adesso.getTime() + ORA))).toBe(true);
      expect(await consuma(tx, `${chiave}-altra`, 3, ORA, adesso)).toBe(true);
    }), 60_000);

  it("un tentativo andato a vuoto si restituisce", () =>
    inProva(async (tx) => {
      const chiave = `prova:${crypto.randomUUID()}`;
      for (let i = 0; i < 6; i++) {
        expect(await consuma(tx, chiave, 1, ORA, adesso)).toBe(true);
        await restituisci(tx, chiave, ORA, adesso);
      }
    }), 60_000);

  it("le righe vecchie si cancellano", () =>
    inProva(async (tx) => {
      const chiave = `prova:${crypto.randomUUID()}`;
      await consuma(tx, chiave, 1, ORA, adesso);
      await pulisciLimiti(tx, new Date(adesso.getTime() + 3 * 24 * ORA));
      expect(await tx.select().from(s.limiti).where(eq(s.limiti.chiave, chiave))).toEqual([]);
    }), 60_000);

  it("online: al massimo 5 prenotazioni future per telefono, comunque sia scritto", () =>
    inProva(async (tx) => {
      const slug = `prova-${crypto.randomUUID()}`;
      await creaAttivitaDemo(tx, { ...DEMO[0], slug });
      const c = (await leggiConfigurazione(tx, slug))!;
      const singola = c.servizi.find((x) => x.nome === "Lezione singola")!;
      const gruppo = c.servizi.find((x) => x.capienzaMax > 1)!;
      const prenota = (ora: string, telefono = "333 1234567", manuale = false) =>
        creaPrenotazione(
          tx,
          {
            slug,
            servizioId: singola.id,
            inizio: romaInUtc("2030-01-15", ora)!,
            cliente: { nome: "Mario Rossi", telefono, email: "", note: "" },
          },
          adesso,
          manuale ? { preferite: [] } : undefined,
        );
      for (const ora of ["09:00", "10:30", "12:00", "15:00", "16:30"])
        expect(await prenota(ora)).toMatchObject({ ok: true });
      expect(await prenota("18:00")).toEqual(LIMITE);
      expect(await prenota("18:00", "+39 333 123 4567")).toEqual(LIMITE);
      // chi gestisce non ha limiti, e un altro numero nemmeno
      expect(await prenota("18:00", "333 1234567", true)).toMatchObject({ ok: true });
      expect(await prenota("18:00", "333 7654321")).toMatchObject({ ok: true });

      await creaSessioni(tx, c, { servizioId: gruppo.id, giorno: "2030-01-16", ora: "10:00", settimane: 1, preferite: [] }, adesso);
      const [data] = await leggiSessioni(tx, c, romaInUtc("2030-01-16", "09:00")!, romaInUtc("2030-01-16", "11:00")!);
      const iscrivi = () =>
        prenotaGruppo(tx, { slug, appuntamentoId: data.id, partecipanti: 1, cliente: { nome: "Mario", telefono: "3331234567", email: "", note: "" } }, adesso);
      expect(await iscrivi()).toEqual(LIMITE);

      // annullandone una torna possibile (la sesta inserita a mano conta comunque)
      const voci = (await leggiAgenda(tx, c, "2030-01-15", "2030-01-16")).filter((v) => v.telefono === "3331234567");
      for (const v of voci.slice(0, 2)) await cambiaStato(tx, c.attivita.id, v.id, "annulla", adesso);
      expect(await iscrivi()).toMatchObject({ ok: true });
    }), 120_000);
});
