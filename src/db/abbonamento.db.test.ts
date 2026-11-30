// Registrazione di un'attività e abbonamento, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { VERSIONE_DOCUMENTI } from "../lib/legale";
import { romaInUtc } from "../lib/tempo";
import { attivitaSeAccessibile } from "./accesso";
import {
  creaAttivita,
  prolungaAbbonamento,
  superAdmin,
  togliAbbonamento,
} from "./abbonamento";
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

const adesso = new Date("2027-01-10T12:00:00Z");
const nuovoSlug = () => `prova-${crypto.randomUUID().slice(0, 30)}`;
const OK = { ok: true };
const NO = { ok: false, errore: expect.any(String) };

describe("registrazione", () => {
  afterAll(() => client.end());

  it("crea l'attività con 14 giorni di prova e chi la crea come titolare", () =>
    inProva(async (tx) => {
      const utente = crypto.randomUUID();
      const slug = nuovoSlug();
      expect(await creaAttivita(tx, utente, " Maneggio Rossi ", slug, adesso, true)).toEqual(OK);
      expect(await attivitaSeAccessibile(tx, utente, slug)).toMatchObject({
        nome: "Maneggio Rossi",
        provaFinoAl: new Date("2027-01-24T12:00:00Z"),
        abbonamentoFinoAl: null,
      });
    }), 60_000);

  it("richiede di accettare l'accordo sui dati e ricorda quale", () =>
    inProva(async (tx) => {
      const utente = crypto.randomUUID();
      const slug = nuovoSlug();
      expect(await creaAttivita(tx, utente, "Uno", slug, adesso, false)).toEqual(NO);
      await creaAttivita(tx, utente, "Uno", slug, adesso, true);
      expect(await attivitaSeAccessibile(tx, utente, slug)).toMatchObject({
        accordoVersione: VERSIONE_DOCUMENTI,
        accordoAccettatoIl: adesso,
      });
    }), 60_000);

  it("rifiuta indirizzi occupati o non validi e una seconda attività", () =>
    inProva(async (tx) => {
      const [primo, secondo] = [crypto.randomUUID(), crypto.randomUUID()];
      const slug = nuovoSlug();
      await creaAttivita(tx, primo, "Uno", slug, adesso, true);
      expect(await creaAttivita(tx, secondo, "Due", slug, adesso, true)).toEqual(NO);
      expect(await creaAttivita(tx, secondo, "Due", "agenda", adesso, true)).toEqual(NO);
      expect(await creaAttivita(tx, secondo, " ", nuovoSlug(), adesso, true)).toEqual(NO);
      expect(await creaAttivita(tx, primo, "Altra", nuovoSlug(), adesso, true)).toEqual(NO);
      const righe = await tx.select().from(s.membri).where(eq(s.membri.utenteId, secondo));
      expect(righe).toEqual([]);
    }), 60_000);

  it("prolunga da dove finisce quello in corso, senza perdere la prova", () =>
    inProva(async (tx) => {
      const utente = crypto.randomUUID();
      const slug = nuovoSlug();
      await creaAttivita(tx, utente, "Uno", slug, adesso, true);
      const leggi = async () => (await attivitaSeAccessibile(tx, utente, slug))!;
      const { id } = await leggi();
      expect(await prolungaAbbonamento(tx, id, 1, adesso)).toEqual(OK);
      expect((await leggi()).abbonamentoFinoAl).toEqual(new Date("2027-02-24T12:00:00Z"));
      await prolungaAbbonamento(tx, id, 12, adesso);
      expect((await leggi()).abbonamentoFinoAl).toEqual(new Date("2028-02-24T12:00:00Z"));
      expect(await togliAbbonamento(tx, id)).toEqual(OK);
      expect((await leggi()).abbonamentoFinoAl).toBeNull();
      expect(await prolungaAbbonamento(tx, id, 5, adesso)).toEqual(NO);
      expect(await prolungaAbbonamento(tx, "boh", 1, adesso)).toEqual(NO);
    }), 60_000);

  it("senza abbonamento la pagina pubblica non accetta prenotazioni", () =>
    inProva(async (tx) => {
      const slug = nuovoSlug();
      await creaAttivitaDemo(tx, { ...DEMO.find((d) => d.slug === "salone-demo")!, slug });
      await tx
        .update(s.attivita)
        .set({ provaFinoAl: new Date("2027-01-01T00:00:00Z"), abbonamentoFinoAl: null })
        .where(eq(s.attivita.slug, slug));
      const c = (await leggiConfigurazione(tx, slug))!;
      const richiesta = {
        slug,
        servizioId: c.servizi.find((x) => x.nome === "Taglio")!.id,
        inizio: romaInUtc("2027-01-12", "10:00")!,
        cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "" },
      };
      expect(await creaPrenotazione(tx, richiesta, adesso)).toEqual({
        ok: false,
        motivo: "occupato",
      });
      await prolungaAbbonamento(tx, c.attivita.id, 1, adesso);
      expect(await creaPrenotazione(tx, richiesta, adesso)).toMatchObject({ ok: true });
    }), 60_000);

  it("riconosce il super admin", () =>
    inProva(async (tx) => {
      const [admin, altro] = [crypto.randomUUID(), crypto.randomUUID()];
      await tx.insert(s.profili).values({ utenteId: admin, superAdmin: true });
      expect(await superAdmin(tx, admin)).toBe(true);
      expect(await superAdmin(tx, altro)).toBe(false);
    }), 60_000);
});
