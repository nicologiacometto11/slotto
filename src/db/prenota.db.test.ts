// Prenotazione sul database vero.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { creaPrenotazione } from "./prenota";
import * as s from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 6 });
const db = drizzle(client);
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class Annulla extends Error {}

const salone = DEMO.find((d) => d.slug === "salone-demo")!;
const maneggio = DEMO.find((d) => d.slug === "ladearanch")!;
const adesso = new Date("2029-12-01T00:00:00Z");
const alle10 = romaInUtc("2030-01-15", "10:00")!; // martedì
const cliente = { nome: "Mario Rossi", telefono: "333 1234567", email: "", note: "" };

async function prepara(tx: Tx | typeof db, demo: typeof salone) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...demo, slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const servizio = (nome: string) => c.servizi.find((x) => x.nome === nome)!.id;
  return { slug, c, servizio };
}

function inProva(fn: (tx: Tx) => Promise<void>) {
  return expect(
    db.transaction(async (tx) => {
      await fn(tx);
      throw new Annulla();
    }),
  ).rejects.toThrow(Annulla);
}

describe("prenotazione", () => {
  afterAll(() => client.end());

  it("salva cliente, appuntamento e occupazioni con la pausa", () =>
    inProva(async (tx) => {
      const { slug, c, servizio } = await prepara(tx, maneggio);
      const id = c.attivita.id;
      const r = await creaPrenotazione(
        tx,
        { slug, servizioId: servizio("Lezione singola"), inizio: alle10, cliente },
        adesso,
      );
      expect(r).toMatchObject({ ok: true, inizio: alle10 });

      const [p] = await tx.select().from(s.prenotazioni).where(eq(s.prenotazioni.attivitaId, id));
      expect(p).toMatchObject({ stato: "confermata", nPartecipanti: 1 });
      const occ = await tx.select().from(s.occupazioni).where(eq(s.occupazioni.attivitaId, id));
      expect(occ).toHaveLength(2);
      // il cavallo (per partecipante) è legato alla prenotazione, l'istruttore alla sessione
      expect(occ.map((o) => o.prenotazioneId).sort()).toEqual([p.id, null].sort());
      // 10:00-11:00 italiane + 15 minuti di pausa, in UTC
      for (const o of occ) {
        expect(o.durante).toBe('["2030-01-15 09:00:00+00","2030-01-15 10:15:00+00")');
      }
    }), 60_000);

  it("assegna risorse diverse finché ce ne sono, poi dice che è occupato", () =>
    inProva(async (tx) => {
      const { slug, c, servizio } = await prepara(tx, salone);
      const richiesta = { slug, servizioId: servizio("Taglio"), inizio: alle10, cliente };
      expect(await creaPrenotazione(tx, richiesta, adesso)).toMatchObject({ ok: true });
      expect(await creaPrenotazione(tx, richiesta, adesso)).toMatchObject({ ok: true });
      expect(await creaPrenotazione(tx, richiesta, adesso)).toEqual({ ok: false, motivo: "occupato" });
      // stesso cliente = una sola scheda
      const clienti = await tx.select().from(s.clienti).where(eq(s.clienti.attivitaId, c.attivita.id));
      expect(clienti).toHaveLength(1);
    }), 60_000);

  it("rifiuta orari non proposti, gruppi, servizi altrui e dati errati", () =>
    inProva(async (tx) => {
      const mio = await prepara(tx, maneggio);
      const altro = await prepara(tx, salone);
      const base = {
        slug: mio.slug,
        servizioId: mio.servizio("Lezione singola"),
        inizio: alle10,
        cliente,
      };
      const occupato = { ok: false, motivo: "occupato" };
      const prova = (m: Partial<typeof base>) => creaPrenotazione(tx, { ...base, ...m }, adesso);

      expect(await prova({ inizio: romaInUtc("2030-01-15", "10:10")! })).toEqual(occupato);
      expect(await prova({ inizio: new Date("boh") })).toEqual(occupato);
      expect(await prova({ servizioId: mio.servizio("Lezione di gruppo") })).toEqual(occupato);
      expect(await prova({ servizioId: altro.servizio("Taglio") })).toEqual(occupato);
      expect(await prova({ slug: "non-esiste" })).toEqual(occupato);
      expect(await prova({ cliente: { ...cliente, telefono: "" } })).toMatchObject({
        ok: false,
        motivo: "dati",
      });
      const nessuna = await tx
        .select()
        .from(s.prenotazioni)
        .where(eq(s.prenotazioni.attivitaId, mio.c.attivita.id));
      expect(nessuna).toHaveLength(0);
    }), 60_000);

  // Qui servono transazioni vere in parallelo: attività temporanea, cancellata alla fine.
  it("con richieste simultanee non crea doppie prenotazioni", async () => {
    const { slug, c, servizio } = await prepara(db, salone);
    try {
      const richiesta = { slug, servizioId: servizio("Taglio"), inizio: alle10, cliente };
      const esiti = await Promise.all(
        Array.from({ length: 5 }, () => creaPrenotazione(db, richiesta, adesso)),
      );
      expect(esiti.filter((e) => e.ok)).toHaveLength(2); // 2 operatori, 2 poltrone
      expect(esiti.filter((e) => !e.ok && e.motivo === "occupato")).toHaveLength(3);
    } finally {
      await db.delete(s.attivita).where(eq(s.attivita.id, c.attivita.id));
    }
  }, 60_000);
});
