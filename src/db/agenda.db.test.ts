// Accessi e agenda sul database vero, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { romaInUtc } from "../lib/tempo";
import { attivitaAccessibili, attivitaSeAccessibile } from "./accesso";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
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

const maneggio = DEMO.find((d) => d.slug === "ladearanch")!;
const prima = new Date("2029-12-01T00:00:00Z");
const dopo = new Date("2030-02-01T00:00:00Z");
const giorno = "2030-01-15";
const alle10 = romaInUtc(giorno, "10:00")!;

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...maneggio, slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const servizio = c.servizi.find((x) => x.nome === "Lezione singola")!;
  const prenota = () =>
    creaPrenotazione(
      tx,
      {
        slug,
        servizioId: servizio.id,
        inizio: alle10,
        cliente: { nome: "Mario Rossi", telefono: "3331234567", email: "", note: "Luna" },
      },
      prima,
    );
  const agenda = () => leggiAgenda(tx, c, giorno, "2030-01-16");
  const libero = async () =>
    (await leggiSlot(tx, c, servizio.id, giorno, prima)).find(
      (x) => x.inizio.getTime() === alle10.getTime(),
    )?.libere;
  return { slug, c, prenota, agenda, libero };
}

describe("accessi", () => {
  afterAll(() => client.end());

  it("entra solo chi è membro: anche il super admin va aggiunto", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      const [titolare, admin, estraneo] = [1, 2, 3].map(() => crypto.randomUUID());
      await tx
        .insert(s.membri)
        .values({ attivitaId: a.c.attivita.id, utenteId: titolare, ruolo: "titolare" });
      await tx.insert(s.profili).values({ utenteId: admin, superAdmin: true });
      const slugDi = async (u: string) => (await attivitaAccessibili(tx, u)).map((x) => x.slug);

      expect(await slugDi(titolare)).toEqual([a.slug]);
      expect(await slugDi(estraneo)).toEqual([]);
      expect(await slugDi(admin)).toEqual([]);
      expect(await attivitaSeAccessibile(tx, titolare, a.slug)).toMatchObject({ slug: a.slug });
      expect(await attivitaSeAccessibile(tx, titolare, b.slug)).toBeNull();
      expect(await attivitaSeAccessibile(tx, estraneo, a.slug)).toBeNull();
      expect(await attivitaSeAccessibile(tx, admin, b.slug)).toBeNull();
      await tx
        .insert(s.membri)
        .values({ attivitaId: b.c.attivita.id, utenteId: admin, ruolo: "staff" });
      expect(await slugDi(admin)).toEqual([b.slug]);
    }), 60_000);

  it("l'agenda mostra cliente e risorse della sola attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await a.prenota();
      const [voce, ...altre] = await a.agenda();
      expect(altre).toEqual([]);
      expect(voce).toMatchObject({
        inizio: alle10,
        stato: "confermata",
        cliente: "Mario Rossi",
        telefono: "3331234567",
        note: "Luna",
        servizio: "Lezione singola",
        risorse: ["Fulmine", "Giulia"],
      });
      expect(await b.agenda()).toEqual([]);
    }), 60_000);

  it("l'annullamento libera le risorse, e solo dalla propria attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await a.prenota();
      await a.prenota();
      expect(await a.libero()).toBeUndefined(); // entrambi gli istruttori occupati
      const [voce] = await a.agenda();

      expect(await cambiaStato(tx, b.c.attivita.id, voce.id, "annulla", prima)).toBe(false);
      expect(await cambiaStato(tx, a.c.attivita.id, "non-un-id", "annulla", prima)).toBe(false);
      expect(await cambiaStato(tx, a.c.attivita.id, voce.id, "annulla", prima)).toBe(true);
      expect(await cambiaStato(tx, a.c.attivita.id, voce.id, "annulla", prima)).toBe(false);

      expect((await a.libero()) && Object.values((await a.libero())!)[0].length).toBeGreaterThan(0);
      expect((await a.agenda()).map((v) => v.stato).sort()).toEqual(["annullata", "confermata"]);
    }), 60_000);

  it("assente si segna solo a lezione iniziata, e si può correggere", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.prenota();
      const [voce] = await a.agenda();
      const id = a.c.attivita.id;
      expect(await cambiaStato(tx, id, voce.id, "assente", prima)).toBe(false);
      expect(await cambiaStato(tx, id, voce.id, "assente", dopo)).toBe(true);
      expect((await a.agenda())[0].stato).toBe("no_show");
      expect(await cambiaStato(tx, id, voce.id, "presente", dopo)).toBe(true);
      expect((await a.agenda())[0].stato).toBe("confermata");
    }), 60_000);

  it("in un gruppo l'annullamento libera solo le risorse di quella persona", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.prenota();
      const [voce] = await a.agenda();
      const gruppo = a.c.servizi.find((x) => x.nome === "Lezione di gruppo")!;
      await tx
        .update(s.appuntamenti)
        .set({ servizioId: gruppo.id })
        .where(eq(s.appuntamenti.attivitaId, a.c.attivita.id));
      await cambiaStato(tx, a.c.attivita.id, voce.id, "annulla", prima);
      const occ = await tx
        .select()
        .from(s.occupazioni)
        .where(eq(s.occupazioni.attivitaId, a.c.attivita.id));
      // resta attiva l'occupazione di sessione (istruttore), non quella del cavallo
      expect(occ.filter((o) => o.attiva).map((o) => o.prenotazioneId)).toEqual([null]);
    }), 60_000);
});
