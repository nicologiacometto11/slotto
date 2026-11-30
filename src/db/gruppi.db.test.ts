// Calendario dei gruppi sul database vero.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { oraRoma, romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { annullaSessione, creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import * as s from "./schema";
import { leggiSlot } from "./slot";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 6 });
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
const cliente = { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" };
const OCCUPATO = { ok: false, motivo: "occupato" };

async function prepara(tx: Tx | typeof db) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "ladearanch")!, slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const id = c.attivita.id;
  const gruppo = c.servizi.find((x) => x.nome === "Lezione di gruppo")!;
  const singola = c.servizi.find((x) => x.nome === "Lezione singola")!;
  const risorsa = (nome: string) => c.tipi.flatMap((t) => t.risorse).find((r) => r.nome === nome)!.id;
  const serie = (m: Partial<Parameters<typeof creaSessioni>[2]> = {}) =>
    creaSessioni(
      tx,
      c,
      { servizioId: gruppo.id, giorno: martedi, ora: "10:00", settimane: 1, preferite: [], ...m },
      adesso,
    );
  const sessioni = () =>
    leggiSessioni(tx, c, new Date("2030-01-01T00:00:00Z"), new Date("2030-12-01T00:00:00Z"));
  const iscrivi = (appuntamentoId: string, partecipanti: number) =>
    prenotaGruppo(tx, { slug, appuntamentoId, partecipanti, cliente }, adesso);
  return { slug, id, c, gruppo, singola, risorsa, serie, sessioni, iscrivi };
}

describe("calendario dei gruppi", () => {
  afterAll(() => client.end());

  it("crea la serie settimanale alla stessa ora italiana, anche col cambio dell'ora", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const esito = await a.serie({ giorno: "2030-03-26", settimane: 3 });
      expect(esito).toEqual({ ok: true, create: 3, saltate: [] });
      const date = await a.sessioni();
      expect(date.map((x) => oraRoma(x.inizio))).toEqual(["10:00", "10:00", "10:00"]);
      expect(date.map((x) => x.inizio.getUTCHours())).toEqual([9, 8, 8]);
      expect(date[0]).toMatchObject({
        iscritti: 0,
        posti: 4,
        risorse: ["Giulia"],
        annullata: false,
      });
    }), 60_000);

  it("salta e segnala le date con chi la tiene occupato, chiusure, doppioni e passato", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.serie({ giorno: "2030-01-22", preferite: [a.risorsa("Marco")] });
      await tx.insert(s.chiusure).values({
        attivitaId: a.id,
        inizio: romaInUtc("2030-01-29", "00:00")!,
        fine: romaInUtc("2030-01-30", "00:00")!,
      });
      const esito = await a.serie({ settimane: 4, preferite: [a.risorsa("Marco")] });
      expect(esito).toMatchObject({ ok: true, create: 2 });
      expect(esito.ok && esito.saltate.map((x) => x.giorno)).toEqual(["2030-01-22", "2030-01-29"]);
      const passata = await a.serie({ giorno: "2029-11-20" });
      expect(passata).toMatchObject({ ok: true, create: 0 });
    }), 60_000);

  it("rifiuta richieste non valide", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      for (const m of [
        { servizioId: a.singola.id },
        { servizioId: b.gruppo.id },
        { giorno: "boh" },
        { ora: "25:00" },
        { settimane: 0 },
        { settimane: 27 },
        { preferite: [b.risorsa("Marco")] },
      ])
        expect(await a.serie(m)).toMatchObject({ ok: false });
      expect(await a.sessioni()).toEqual([]);
    }), 60_000);

  it("l'istruttore del gruppo non è prenotabile per una lezione singola", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      for (const nome of ["Giulia", "Marco"]) await a.serie({ ora: nome === "Giulia" ? "10:00" : "10:30", preferite: [a.risorsa(nome)] });
      const ore = (await leggiSlot(tx, a.c, a.singola.id, martedi, adesso)).map((x) => oraRoma(x.inizio));
      expect(ore).not.toContain("10:00");
      expect(ore).not.toContain("10:30");
      expect(ore).toContain("15:00");
    }), 60_000);

  it("iscrive più persone, assegna un cavallo a testa e si ferma alla capienza", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.serie();
      const [data] = await a.sessioni();
      expect(await a.iscrivi(data.id, 3)).toMatchObject({ ok: true, inizio: data.inizio });
      expect(await a.iscrivi(data.id, 2)).toEqual(OCCUPATO);
      expect(await a.iscrivi(data.id, 1)).toMatchObject({ ok: true });
      expect((await a.sessioni())[0]).toMatchObject({ iscritti: 4, posti: 0 });
      const voci = await leggiAgenda(tx, a.c, martedi, "2030-01-16");
      // nella stessa transazione hanno lo stesso istante: l'ordine non conta
      expect(voci.map((v) => v.nPartecipanti).sort()).toEqual([1, 3]);
      // istruttore + un cavallo per persona
      for (const v of voci) expect(v.risorse).toHaveLength(1 + v.nPartecipanti);
      for (const n of [0, 1.5, -1]) expect(await a.iscrivi(data.id, n)).toEqual(OCCUPATO);
    }), 60_000);

  it("annullare un iscritto libera i suoi posti ma non l'istruttore", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.serie();
      const [data] = await a.sessioni();
      await a.iscrivi(data.id, 3);
      const [voce] = await leggiAgenda(tx, a.c, martedi, "2030-01-16");
      await cambiaStato(tx, a.id, voce.id, "annulla", adesso);
      expect((await a.sessioni())[0]).toMatchObject({ iscritti: 0, posti: 4, risorse: ["Giulia"] });
    }), 60_000);

  it("annullare una data annulla tutti e libera le risorse; se vuota la toglie", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.serie({ settimane: 2 });
      const [piena, vuota] = await a.sessioni();
      await a.iscrivi(piena.id, 2);
      expect(await annullaSessione(tx, a.id, piena.id, adesso)).toBe(true);
      expect(await annullaSessione(tx, a.id, piena.id, adesso)).toBe(false);
      expect(await annullaSessione(tx, a.id, vuota.id, adesso)).toBe(true);
      const date = await a.sessioni();
      expect(date).toHaveLength(1);
      expect(date[0]).toMatchObject({ annullata: true, posti: 0 });
      const occ = await tx.select().from(s.occupazioni).where(eq(s.occupazioni.attivitaId, a.id));
      expect(occ.filter((o) => o.attiva)).toEqual([]);
      const voci = await leggiAgenda(tx, a.c, martedi, "2030-01-16");
      expect(voci.map((v) => v.stato)).toEqual(["annullata"]);
      expect(await a.iscrivi(piena.id, 1)).toEqual(OCCUPATO);
      // la stessa ora si può riprogrammare
      expect(await a.serie()).toMatchObject({ ok: true, create: 1 });
    }), 60_000);

  it("rispetta attività, anticipo minimo, abbonamento e chiusure successive", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await a.serie();
      const [data] = await a.sessioni();
      expect(await b.iscrivi(data.id, 1)).toEqual(OCCUPATO);
      expect(await annullaSessione(tx, b.id, data.id, adesso)).toBe(false);
      expect(await a.iscrivi("boh", 1)).toEqual(OCCUPATO);

      await tx.update(s.servizi).set({ anticipoMinimoMinuti: 60 }).where(eq(s.servizi.id, a.gruppo.id));
      const aRidosso = new Date(data.inizio.getTime() - 600_000);
      const richiesta = { slug: a.slug, appuntamentoId: data.id, partecipanti: 1, cliente };
      expect(await prenotaGruppo(tx, richiesta, aRidosso)).toEqual(OCCUPATO);
      expect(await prenotaGruppo(tx, richiesta, aRidosso, { preferite: [] })).toMatchObject({ ok: true });

      await tx.insert(s.chiusure).values({
        attivitaId: a.id,
        inizio: romaInUtc(martedi, "00:00")!,
        fine: romaInUtc("2030-01-16", "00:00")!,
      });
      expect((await a.sessioni())[0]).toMatchObject({ posti: 0, bloccata: true });
      expect(await a.iscrivi(data.id, 1)).toEqual(OCCUPATO);
    }), 60_000);

  // Transazioni vere in parallelo su un'attività temporanea, cancellata alla fine.
  it("con iscrizioni simultanee non supera i posti", async () => {
    const a = await prepara(db);
    try {
      await a.serie();
      const [data] = await a.sessioni();
      const esiti = await Promise.all(Array.from({ length: 5 }, () => a.iscrivi(data.id, 2)));
      expect(esiti.filter((e) => e.ok)).toHaveLength(2);
      expect((await a.sessioni())[0]).toMatchObject({ iscritti: 4, posti: 0 });
    } finally {
      await db.delete(s.attivita).where(eq(s.attivita.id, a.id));
    }
  }, 60_000);
});
