// Schede dei clienti e note private, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { aggiungiGiorni, giornoSettimana, oggiRoma, romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { esportaAttivita } from "./chiusura";
import { leggiPersone, leggiScheda, salvaNota } from "./clienti";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { leggiPerToken } from "./gestione";
import { inviaNotifiche, type Spedizione } from "./notifiche";
import { creaPrenotazione } from "./prenota";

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

const ADESSO = new Date();
let giorno = aggiungiGiorni(oggiRoma(ADESSO), 7);
while (!DEMO[0].giorni.includes(giornoSettimana(giorno))) giorno = aggiungiGiorni(giorno, 1);

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const c = (await leggiConfigurazione(tx, slug))!;
  const id = c.attivita.id;
  const lezione = c.servizi.find((x) => x.capienzaMax === 1)!;
  const prenota = async (ora: string, nome: string, telefono: string, email = "") => {
    const esito = await creaPrenotazione(
      tx,
      { slug, servizioId: lezione.id, inizio: romaInUtc(giorno, ora)!, cliente: { nome, telefono, email, note: "" } },
      ADESSO,
      { preferite: [] },
    );
    if (!esito.ok) throw new Error(esito.motivo);
    return (await leggiPerToken(tx, esito.token, ADESSO))!;
  };
  const agenda = () => leggiAgenda(tx, c, giorno, aggiungiGiorni(giorno, 1));
  return { slug, c, id, prenota, agenda };
}

describe("clienti", () => {
  afterAll(() => client.end());

  it("una persona con due email è una scheda sola, con il suo storico", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = await a.prenota("09:00", "Mario Rossi", "3331112222");
      await a.prenota("11:00", "mario rossi", "+39 333 111 2222", "mario@example.com");
      await a.prenota("15:00", "Luca Rossi", "3331112222");
      await cambiaStato(tx, a.id, prima.id, "annulla", ADESSO);
      const persone = await leggiPersone(tx, a.id);
      expect(persone.map((p) => p.nome.toLowerCase())).toEqual(["luca rossi", "mario rossi"]);
      const scheda = (await leggiScheda(tx, a.id, persone[1].id))!;
      expect(scheda.storico).toHaveLength(2);
      expect(scheda.persona.email).toEqual(["mario@example.com"]);
    }), 60_000);

  it("la nota vale per tutta la persona, anche per le prenotazioni successive", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      await a.prenota("09:00", "Mario Rossi", "3331112222");
      await a.prenota("15:00", "Luca Rossi", "3331112222");
      const mario = (await leggiPersone(tx, a.id)).find((p) => p.nome === "Mario Rossi")!;
      expect(await salvaNota(tx, a.id, mario.id, "  Preferisce Luna  ")).toEqual({ ok: true });
      await a.prenota("11:00", "Mario Rossi", "3331112222", "nuova@example.com");
      const voci = await a.agenda();
      expect(voci.filter((v) => v.cliente === "Mario Rossi").map((v) => v.notaPrivata)).toEqual(["Preferisce Luna", "Preferisce Luna"]);
      expect(voci.find((v) => v.cliente === "Luca Rossi")!.notaPrivata).toBeNull();
      expect((await esportaAttivita(tx, a.slug))!.file["clienti.csv"]).toContain("Preferisce Luna");

      expect(await salvaNota(tx, a.id, mario.id, "")).toEqual({ ok: true });
      expect((await a.agenda()).every((v) => v.notaPrivata === null)).toBe(true);
      expect(await salvaNota(tx, a.id, mario.id, "x".repeat(1001))).toMatchObject({ ok: false });
    }), 60_000);

  it("la nota non finisce nelle email né sul link del cliente", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const p = await a.prenota("09:00", "Mario Rossi", "3331112222", "mario@example.com");
      const [persona] = await leggiPersone(tx, a.id);
      await salvaNota(tx, a.id, persona.id, "SEGRETO");
      const messaggi: Spedizione[] = [];
      await inviaNotifiche(tx, ADESSO, { attivitaId: a.id, sito: "https://example.com", titolari: async () => ["t@example.com"], invia: async (m) => void messaggi.push(m) });
      expect(messaggi.length).toBeGreaterThan(0);
      expect(JSON.stringify(messaggi)).not.toContain("SEGRETO");
      const token = (await a.agenda())[0].token;
      expect(JSON.stringify(await leggiPerToken(tx, token, ADESSO))).not.toContain("SEGRETO");
      expect(p.nome).toBe("Mario Rossi");
    }), 60_000);

  it("un'altra attività non vede e non scrive", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      await a.prenota("09:00", "Mario Rossi", "3331112222");
      await b.prenota("09:00", "Mario Rossi", "3331112222");
      const [diA] = await leggiPersone(tx, a.id);
      expect(await leggiScheda(tx, b.id, diA.id)).toBeNull();
      expect(await salvaNota(tx, b.id, diA.id, "intruso")).toMatchObject({ ok: false });
      expect(await leggiScheda(tx, a.id, "ciao")).toBeNull();
      await salvaNota(tx, a.id, diA.id, "solo di A");
      expect((await leggiPersone(tx, b.id))[0].nota).toBeNull();
    }), 60_000);
});
