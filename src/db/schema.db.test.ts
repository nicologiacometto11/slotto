// Prove sul database vero (DATABASE_URL). Ogni test gira in una transazione
// annullata alla fine: non resta nessun dato.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import * as s from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class Annulla extends Error {}

async function inProva(fn: (tx: Tx) => Promise<void>) {
  await expect(
    db.transaction(async (tx) => {
      await fn(tx);
      throw new Annulla();
    }),
  ).rejects.toThrow(Annulla);
}

async function creaAttivita(tx: Tx, slug: string) {
  const [a] = await tx
    .insert(s.attivita)
    .values({ slug: `prova-${slug}-${crypto.randomUUID()}`, nome: slug })
    .returning();
  const [tipo] = await tx
    .insert(s.tipiRisorsa)
    .values({ attivitaId: a.id, nomeSingolare: "Cavallo", nomePlurale: "Cavalli" })
    .returning();
  const [risorsa] = await tx
    .insert(s.risorse)
    .values({ attivitaId: a.id, tipoId: tipo.id, nome: "Prova" })
    .returning();
  const [servizio] = await tx
    .insert(s.servizi)
    .values({ attivitaId: a.id, nome: "Lezione", durataMinuti: 60 })
    .returning();
  const [appuntamento] = await tx
    .insert(s.appuntamenti)
    .values({
      attivitaId: a.id,
      servizioId: servizio.id,
      inizio: new Date("2030-01-01T09:00:00Z"),
      fine: new Date("2030-01-01T10:00:00Z"),
    })
    .returning();
  return { a, tipo, risorsa, appuntamento };
}

function occupa(
  tx: Tx,
  d: Awaited<ReturnType<typeof creaAttivita>>,
  dalle: string,
  alle: string,
  attiva = true,
) {
  // savepoint: un errore non rovina la transazione esterna
  return tx.transaction((sp) =>
    sp.insert(s.occupazioni).values({
      attivitaId: d.a.id,
      appuntamentoId: d.appuntamento.id,
      risorsaId: d.risorsa.id,
      durante: `[2030-01-01T${dalle}Z,2030-01-01T${alle}Z)`,
      attiva,
    }),
  );
}

const codice = (code: string) => ({ cause: { code } });

describe("vincoli del database", () => {
  afterAll(() => client.end());

  it("rifiuta due occupazioni sovrapposte della stessa risorsa", () =>
    inProva(async (tx) => {
      const d = await creaAttivita(tx, "a");
      await occupa(tx, d, "09:00", "10:00");
      await expect(occupa(tx, d, "09:30", "10:30")).rejects.toMatchObject(codice("23P01"));
    }));

  it("accetta occupazioni consecutive", () =>
    inProva(async (tx) => {
      const d = await creaAttivita(tx, "a");
      await occupa(tx, d, "09:00", "10:00");
      await occupa(tx, d, "10:00", "11:00");
    }));

  it("ignora le occupazioni non attive (disdette)", () =>
    inProva(async (tx) => {
      const d = await creaAttivita(tx, "a");
      await occupa(tx, d, "09:00", "10:00", false);
      await occupa(tx, d, "09:00", "10:00");
    }));

  it("impedisce di mescolare dati di attività diverse", () =>
    inProva(async (tx) => {
      const a = await creaAttivita(tx, "a");
      const b = await creaAttivita(tx, "b");
      await expect(
        occupa(tx, { ...a, risorsa: b.risorsa }, "09:00", "10:00"),
      ).rejects.toMatchObject(codice("23503"));
    }));

  it("permette di cancellare un'attività con tutti i suoi dati", () =>
    inProva(async (tx) => {
      const d = await creaAttivita(tx, "a");
      await occupa(tx, d, "09:00", "10:00");
      await tx.delete(s.attivita).where(eq(s.attivita.id, d.a.id));
    }));
});
