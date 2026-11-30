// Disdetta e spostamento dal link del cliente.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { oraRoma, romaInUtc } from "../lib/tempo";
import { leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { disdiciDaCliente, leggiPerToken, salvaPreavviso, spostaDaCliente } from "./gestione";
import { creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import { creaPrenotazione } from "./prenota";
import * as s from "./schema";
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
const alle = (ora: string, giorno = martedi) => romaInUtc(giorno, ora)!;
const cliente = { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" };
const OCCUPATO = { ok: false, motivo: "occupato" };

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "ladearanch")!, slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const id = c.attivita.id;
  const singola = c.servizi.find((x) => x.nome === "Lezione singola")!;
  const gruppo = c.servizi.find((x) => x.nome === "Lezione di gruppo")!;
  const prenota = async (ora = "10:00") => {
    const r = await creaPrenotazione(
      tx,
      { slug, servizioId: singola.id, inizio: alle(ora), cliente },
      adesso,
    );
    if (!r.ok) throw new Error("prenotazione non riuscita");
    return r.token;
  };
  const ore = async () =>
    (await leggiSlot(tx, c, singola.id, martedi, adesso)).map((x) => oraRoma(x.inizio));
  const agenda = () => leggiAgenda(tx, c, martedi, "2030-01-16");
  const date = () =>
    leggiSessioni(tx, c, new Date("2030-01-01T00:00:00Z"), new Date("2030-12-01T00:00:00Z"));
  const serie = (ora: string, settimane = 1) =>
    creaSessioni(
      tx,
      c,
      { servizioId: gruppo.id, giorno: martedi, ora, settimane, preferite: [] },
      adesso,
    );
  const iscrivi = async (data: string, partecipanti: number) => {
    const r = await prenotaGruppo(tx, { slug, appuntamentoId: data, partecipanti, cliente }, adesso);
    if (!r.ok) throw new Error("iscrizione non riuscita");
    return r.token;
  };
  return { slug, c, id, prenota, ore, agenda, date, serie, iscrivi };
}

describe("gestione dal link del cliente", () => {
  afterAll(() => client.end());

  it("mostra solo la propria prenotazione e rifiuta link inventati", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      expect(await leggiPerToken(tx, token, adesso)).toMatchObject({
        nome: "Mario Rossi",
        inizio: alle("10:00"),
        stato: "confermata",
        modificabile: true,
        servizio: { nome: "Lezione singola" },
      });
      expect(await leggiPerToken(tx, crypto.randomUUID(), adesso)).toBeNull();
      expect(await leggiPerToken(tx, "boh", adesso)).toBeNull();
      expect(await disdiciDaCliente(tx, "boh", adesso)).toBe(false);
    }), 60_000);

  it("la disdetta libera il posto e si vede in agenda", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      await a.prenota();
      expect(await a.ore()).not.toContain("10:00");
      expect(await disdiciDaCliente(tx, token, adesso)).toBe(true);
      expect(await disdiciDaCliente(tx, token, adesso)).toBe(false);
      expect(await a.ore()).toContain("10:00");
      const voce = (await a.agenda()).find((v) => v.token === token)!;
      expect(voce).toMatchObject({ stato: "annullata", disdettaClienteIl: adesso });
    }), 60_000);

  it("oltre il preavviso non si disdice né si sposta; l'attività può cambiarlo", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      const traDueOre = new Date(alle("10:00").getTime() - 2 * 3_600_000);
      expect(await leggiPerToken(tx, token, traDueOre)).toMatchObject({ modificabile: false });
      expect(await disdiciDaCliente(tx, token, traDueOre)).toBe(false);
      expect(await spostaDaCliente(tx, token, { inizio: alle("16:00") }, traDueOre)).toEqual(OCCUPATO);
      for (const valore of ["-1", "abc", "721", "1.5"])
        expect(await salvaPreavviso(tx, a.id, valore)).toMatchObject({ ok: false });
      expect(await salvaPreavviso(tx, a.id, "1")).toEqual({ ok: true });
      expect(await disdiciDaCliente(tx, token, traDueOre)).toBe(true);
    }), 60_000);

  it("sposta mantenendo link e, se libere, le stesse risorse", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      const [prima] = await a.agenda();
      // per spostare, i propri orari occupati tornano disponibili nell'elenco
      await a.prenota("10:00"); // ora istruttori entrambi impegnati
      const servizioId = a.c.servizi.find((x) => x.nome === "Lezione singola")!.id;
      const proposti = async (escludi?: string) =>
        (await leggiSlot(tx, a.c, servizioId, martedi, adesso, escludi)).map((x) => oraRoma(x.inizio));
      expect(await proposti()).not.toContain("10:30");
      expect(await proposti(prima.appuntamentoId)).toContain("10:30");
      const altra = (await a.agenda()).find((v) => v.token !== token)!;
      await disdiciDaCliente(tx, altra.token, adesso);
      await tx.delete(s.appuntamenti).where(eq(s.appuntamenti.id, altra.appuntamentoId));
      // 10:30 si sovrappone alla propria: deve poterci andare comunque
      expect(await spostaDaCliente(tx, token, { inizio: alle("10:30") }, adesso)).toMatchObject({
        ok: true,
        token,
      });
      const voci = await a.agenda();
      expect(voci).toHaveLength(1);
      expect(voci[0]).toMatchObject({
        token,
        inizio: alle("10:30"),
        risorse: prima.risorse,
        spostataClienteIl: adesso,
      });
      const occ = await tx.select().from(s.occupazioni).where(eq(s.occupazioni.attivitaId, a.id));
      expect(occ).toHaveLength(2);
      const app = await tx.select().from(s.appuntamenti).where(eq(s.appuntamenti.attivitaId, a.id));
      expect(app).toHaveLength(1);
    }), 60_000);

  it("se il nuovo orario non va bene resta quello vecchio", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      await a.prenota("16:00");
      await a.prenota("16:00");
      for (const inizio of [alle("16:00"), alle("13:30"), alle("10:00"), new Date("boh")])
        expect(await spostaDaCliente(tx, token, { inizio }, adesso)).toEqual(OCCUPATO);
      const voce = (await a.agenda()).find((v) => v.token === token)!;
      expect(voce).toMatchObject({ inizio: alle("10:00"), stato: "confermata", spostataClienteIl: null });
      expect(voce.risorse).toHaveLength(2);
    }), 60_000);

  it("sposta un'iscrizione a un'altra data di gruppo solo se ci stanno tutti", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.serie("17:00", 3);
      const [uno, due, tre] = await a.date();
      const token = await a.iscrivi(uno.id, 3);
      await a.iscrivi(tre.id, 2);
      expect(await spostaDaCliente(tx, token, { data: tre.id }, adesso)).toEqual(OCCUPATO);
      expect(await spostaDaCliente(tx, token, { data: uno.id }, adesso)).toEqual(OCCUPATO);
      expect((await a.date())[0]).toMatchObject({ iscritti: 3 });
      expect(await spostaDaCliente(tx, token, { data: due.id }, adesso)).toMatchObject({ ok: true });
      expect((await a.date()).map((x) => x.iscritti)).toEqual([0, 3, 2]);
      // un gruppo non diventa una lezione singola
      expect(await spostaDaCliente(tx, token, { inizio: alle("16:00") }, adesso)).toEqual(OCCUPATO);
    }), 60_000);

  it("con abbonamento scaduto si può disdire ma non spostare", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.prenota();
      await tx
        .update(s.attivita)
        .set({ abbonamentoFinoAl: null, provaFinoAl: new Date("2029-01-01T00:00:00Z") })
        .where(eq(s.attivita.id, a.id));
      expect(await spostaDaCliente(tx, token, { inizio: alle("16:00") }, adesso)).toEqual(OCCUPATO);
      expect(await disdiciDaCliente(tx, token, adesso)).toBe(true);
    }), 60_000);
});
