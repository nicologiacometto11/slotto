// Inviti e collaboratori, con rollback.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import {
  accettaInvito,
  annullaInvito,
  creaInvito,
  elencoAccessi,
  leggiInvito,
  rimuoviCollaboratore,
} from "./accessi";
import { attivitaSeAccessibile } from "./accesso";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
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
const dopoOttoGiorni = new Date("2027-01-18T12:00:00Z");

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const id = (await leggiConfigurazione(tx, slug))!.attivita.id;
  const titolare = crypto.randomUUID();
  await tx.insert(s.membri).values({ attivitaId: id, utenteId: titolare, ruolo: "titolare" });
  const invita = async (email = "lia@example.com") => {
    const r = await creaInvito(tx, id, email, adesso);
    if (!r.ok) throw new Error(r.errore);
    return r.token;
  };
  const lia = { id: crypto.randomUUID(), email: "Lia@Example.com" };
  return { slug, id, titolare, invita, lia };
}

describe("accessi", () => {
  afterAll(() => client.end());

  it("l'invito accettato dà accesso come collaboratore, una volta sola", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.invita(" LIA@example.com ");
      expect(await leggiInvito(tx, token, adesso)).toMatchObject({
        email: "lia@example.com",
        attivita: "La Dea Ranch",
      });
      expect(await accettaInvito(tx, token, a.lia, adesso)).toEqual({ ok: true, slug: a.slug });
      expect(await attivitaSeAccessibile(tx, a.lia.id, a.slug)).toMatchObject({ ruolo: "staff" });
      expect(await accettaInvito(tx, token, a.lia, adesso)).toMatchObject({ ok: false });
      expect(await leggiInvito(tx, token, adesso)).toBeNull();
    }), 60_000);

  it("vale solo per l'email invitata, entro 7 giorni, e il segreto non è salvato", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const token = await a.invita();
      const altro = { id: crypto.randomUUID(), email: "altro@example.com" };
      expect(await accettaInvito(tx, token, altro, adesso)).toMatchObject({ ok: false });
      expect(await accettaInvito(tx, token, a.lia, dopoOttoGiorni)).toMatchObject({ ok: false });
      expect(await leggiInvito(tx, "inventato", adesso)).toBeNull();
      const [riga] = await tx.select().from(s.inviti).where(eq(s.inviti.attivitaId, a.id));
      expect(JSON.stringify(riga)).not.toContain(token);
      expect(await attivitaSeAccessibile(tx, altro.id, a.slug)).toBeNull();
    }), 60_000);

  it("un nuovo invito sostituisce il precedente; si può annullare", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const primo = await a.invita();
      const secondo = await a.invita();
      expect(await leggiInvito(tx, primo, adesso)).toBeNull();
      const { inviti } = await elencoAccessi(tx, a.id, adesso);
      expect(inviti).toHaveLength(1);
      expect(await annullaInvito(tx, a.id, inviti[0].id)).toEqual({ ok: true });
      expect(await leggiInvito(tx, secondo, adesso)).toBeNull();
      for (const email of ["", "boh", "a@b"])
        expect(await creaInvito(tx, a.id, email, adesso)).toMatchObject({ ok: false });
    }), 60_000);

  it("si tolgono i collaboratori, non il titolare né quelli di altre attività", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await accettaInvito(tx, await a.invita(), a.lia, adesso);
      expect(await rimuoviCollaboratore(tx, b.id, a.lia.id)).toMatchObject({ ok: false });
      expect(await rimuoviCollaboratore(tx, a.id, a.titolare)).toMatchObject({ ok: false });
      expect((await elencoAccessi(tx, a.id, adesso)).membri.map((m) => m.ruolo)).toEqual([
        "titolare",
        "staff",
      ]);
      expect(await rimuoviCollaboratore(tx, a.id, a.lia.id)).toEqual({ ok: true });
      expect(await attivitaSeAccessibile(tx, a.lia.id, a.slug)).toBeNull();
    }), 60_000);

  it("chi è già titolare non viene declassato da un invito", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const capo = { id: a.titolare, email: "lia@example.com" };
      await accettaInvito(tx, await a.invita(), capo, adesso);
      expect(await attivitaSeAccessibile(tx, a.titolare, a.slug)).toMatchObject({
        ruolo: "titolare",
      });
    }), 60_000);
});
