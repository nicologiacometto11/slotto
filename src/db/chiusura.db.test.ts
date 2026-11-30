// Esportazione e cancellazione di un'attività, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { aggiungiGiorni, giornoSettimana, oggiRoma, romaInUtc } from "../lib/tempo";
import { cancellaAttivita, esportaAttivita, riepilogoChiusura } from "./chiusura";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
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

/** Un'attività di prova con una prenotazione inserita a mano. */
async function prepara(tx: Tx, cliente: string) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const adesso = new Date();
  let giorno = aggiungiGiorni(oggiRoma(adesso), 7);
  while (!DEMO[0].giorni.includes(giornoSettimana(giorno))) giorno = aggiungiGiorni(giorno, 1);
  const esito = await creaPrenotazione(
    tx,
    {
      slug,
      servizioId: c.servizi.find((x) => x.capienzaMax === 1)!.id,
      inizio: romaInUtc(giorno, "10:00")!,
      cliente: { nome: cliente, telefono: "0110000000", email: "", note: "" },
    },
    adesso,
    { preferite: [] },
  );
  expect(esito.ok).toBe(true);
  return { slug, id: c.attivita.id };
}

describe("chiusura di un'attività", () => {
  afterAll(() => client.end());

  it("esporta solo i suoi dati", () =>
    inProva(async (tx) => {
      const a = await prepara(tx, "Cliente Mio");
      await prepara(tx, "Cliente Altrui");
      const { file } = (await esportaAttivita(tx, a.slug))!;
      expect(file["clienti.csv"]).toContain("Cliente Mio");
      expect(file["prenotazioni.csv"]).toContain("Cliente Mio");
      expect(Object.values(file).join()).not.toContain("Cliente Altrui");
      expect(await esportaAttivita(tx, "non-esiste")).toBeNull();
    }), 60_000);

  it("cancella tutto di quell'attività e niente delle altre", () =>
    inProva(async (tx) => {
      const a = await prepara(tx, "Cliente Mio");
      const b = await prepara(tx, "Cliente Altrui");
      const solo = crypto.randomUUID();
      const condiviso = crypto.randomUUID();
      const admin = crypto.randomUUID();
      await tx.insert(s.profili).values({ utenteId: admin, superAdmin: true });
      await tx.insert(s.membri).values([
        { attivitaId: a.id, utenteId: solo, ruolo: "titolare" },
        { attivitaId: a.id, utenteId: condiviso, ruolo: "staff" },
        { attivitaId: b.id, utenteId: condiviso, ruolo: "staff" },
        { attivitaId: a.id, utenteId: admin, ruolo: "staff" },
      ]);
      const prima = (await riepilogoChiusura(tx, a.slug))!;
      expect(prima).toMatchObject({ clienti: 1, prenotazioni: 1, accessi: 3 });
      expect(prima.account.map((x) => x.id)).toEqual([solo]);

      expect(await cancellaAttivita(tx, a.id)).toBe(true);
      expect(await leggiConfigurazione(tx, a.slug)).toBeNull();
      for (const tabella of [s.clienti, s.appuntamenti, s.prenotazioni, s.occupazioni, s.risorse, s.servizi, s.orari, s.membri]) {
        expect(await tx.select().from(tabella).where(eq(tabella.attivitaId, a.id))).toEqual([]);
      }
      expect((await riepilogoChiusura(tx, b.slug))!).toMatchObject({ clienti: 1, prenotazioni: 1, accessi: 1 });
    }), 60_000);
});
