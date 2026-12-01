// Spostamento dall'agenda, con rollback.
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { aggiungiGiorni, giornoSettimana, oggiRoma, romaInUtc } from "../lib/tempo";
import { cambiaStato, leggiAgenda } from "./agenda";
import { leggiConfigurazione } from "./configurazione";
import { creaAttivitaDemo, DEMO } from "./demo";
import { daSpostare, leggiPerToken, salvaConferma, salvaPreavviso, spostaDaAttivita, spostaDaCliente } from "./gestione";
import { creaSessioni, leggiSessioni, prenotaGruppo } from "./gruppi";
import { inviaNotifiche, type Spedizione } from "./notifiche";
import { creaPrenotazione } from "./prenota";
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

const ADESSO = new Date();
let giorno = aggiungiGiorni(oggiRoma(ADESSO), 7);
while (!DEMO[0].giorni.includes(giornoSettimana(giorno))) giorno = aggiungiGiorni(giorno, 1);
const alle = (ora: string) => romaInUtc(giorno, ora)!;
const cliente = { nome: "Mario Prova", telefono: "3330001111", email: "mario@example.com", note: "" };

async function prepara(tx: Tx) {
  const slug = `prova-${crypto.randomUUID()}`;
  await creaAttivitaDemo(tx, { ...DEMO[0], slug });
  const leggi = async () => (await leggiConfigurazione(tx, slug))!;
  const c = await leggi();
  const id = c.attivita.id;
  const lezione = c.servizi.find((x) => x.capienzaMax === 1)!;
  const prenota = async (ora = "10:00", preferite: string[] = []) => {
    const esito = await creaPrenotazione(tx, { slug, servizioId: lezione.id, inizio: alle(ora), cliente }, ADESSO, { preferite });
    if (!esito.ok) throw new Error(esito.motivo);
    return (await leggiPerToken(tx, esito.token, ADESSO))!.id;
  };
  const voce = async (quale: string) =>
    (await leggiAgenda(tx, await leggi(), giorno, aggiungiGiorni(giorno, 1))).find((v) => v.id === quale)!;
  const orari = async () =>
    (await leggiSlot(tx, await leggi(), lezione.id, giorno, ADESSO)).map((x) => x.inizio);
  const spedite = async () => {
    const m: Spedizione[] = [];
    await inviaNotifiche(tx, ADESSO, { attivitaId: id, sito: "https://example.com", titolari: async () => ["titolare@example.com"], invia: async (x) => void m.push(x) });
    return m.map((x) => `${x.a[0].split("@")[0]}: ${x.oggetto.split(/ - |:/)[0]}`).sort();
  };
  const risorse = new Map(c.tipi.map((t) => [t.nomeSingolare, t.risorse]));
  return { slug, id, c, leggi, prenota, voce, orari, spedite, risorse };
}

describe("spostare dall'agenda", () => {
  afterAll(() => client.end());

  it("cambia orario, libera il vecchio, tiene le stesse persone e avvisa solo il cliente", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const prima = await a.orari();
      const id = await a.prenota("10:00");
      const vecchia = await a.voce(id);
      await a.spedite();
      const nuovo = (await a.orari()).at(-1)!;
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: nuovo }, ADESSO)).toMatchObject({ ok: true, token: vecchia.token });
      expect(await a.voce(id)).toMatchObject({ inizio: nuovo, stato: "confermata", spostataClienteIl: null, risorse: vecchia.risorse });
      expect(await a.orari()).toContainEqual(alle("10:00"));
      expect((await a.orari()).length).toBeLessThanOrEqual(prima.length);
      expect(await a.spedite()).toEqual(["mario: Prenotazione spostata"]);
    }), 60_000);

  it("usa la persona scelta; se non è libera non cambia niente", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const [uno, due] = a.risorse.get("Istruttore")!;
      const occupante = await a.prenota("15:00", [due.id]);
      const id = await a.prenota("10:00", [uno.id]);
      const no = await spostaDaAttivita(tx, a.id, id, { inizio: alle("15:00") }, ADESSO, [due.id]);
      expect(no).toEqual({ ok: false, motivo: "occupato" });
      expect(await a.voce(id)).toMatchObject({ inizio: alle("10:00") });
      expect((await a.voce(id)).risorse).toContain(uno.nome);
      await cambiaStato(tx, a.id, occupante, "annulla", ADESSO);
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: alle("15:00") }, ADESSO, [due.id])).toMatchObject({ ok: true });
      const dopo = (await a.voce(id)).risorse;
      expect(dopo).toContain(due.nome);
      expect(dopo).not.toContain(uno.nome);
    }), 60_000);

  it("non vale il preavviso chiesto ai clienti, e con la conferma a mano resta confermata", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const id = await a.prenota("10:00");
      await salvaPreavviso(tx, a.id, "720");
      await salvaConferma(tx, a.id, "manuale");
      const token = (await a.voce(id)).token;
      expect(await spostaDaCliente(tx, token, { inizio: alle("15:00") }, ADESSO)).toMatchObject({ ok: false });
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: alle("15:00") }, ADESSO)).toMatchObject({ ok: true, inAttesa: false });
      expect((await a.voce(id)).stato).toBe("confermata");
    }), 60_000);

  it("rifiuta altre attività, prenotazioni annullate o già iniziate e orari non liberi", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const b = await prepara(tx);
      const id = await a.prenota("10:00");
      const no = { ok: false, motivo: "occupato" };
      const verso = { inizio: alle("15:00") };
      expect(await spostaDaAttivita(tx, b.id, id, verso, ADESSO)).toEqual(no);
      expect(await spostaDaAttivita(tx, a.id, "ciao", verso, ADESSO)).toEqual(no);
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: alle("03:00") }, ADESSO)).toEqual(no);
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: alle("10:00") }, ADESSO)).toEqual(no);
      expect(await spostaDaAttivita(tx, a.id, id, verso, alle("10:05"))).toEqual(no);
      expect(await daSpostare(tx, b.id, id, ADESSO)).toBeNull();
      await cambiaStato(tx, a.id, id, "annulla", ADESSO);
      expect(await spostaDaAttivita(tx, a.id, id, verso, ADESSO)).toEqual(no);
      expect(await a.voce(id)).toMatchObject({ inizio: alle("10:00"), stato: "annullata" });
    }), 60_000);

  it("nei gruppi sposta l'iscritto in un'altra data, solo se ci sono posti", () =>
    inProva(async (tx) => {
      const a = await prepara(tx);
      const gruppo = a.c.servizi.find((x) => x.capienzaMax > 1)!;
      for (const ora of ["10:00", "16:00"])
        await creaSessioni(tx, a.c, { servizioId: gruppo.id, giorno, ora, settimane: 1, preferite: [] }, ADESSO);
      const date = () => leggiSessioni(tx, a.c, alle("00:00"), alle("23:00"));
      const [prima, seconda] = await date();
      const iscrivi = async (data: string, partecipanti: number) => {
        const e = await prenotaGruppo(tx, { slug: a.slug, appuntamentoId: data, partecipanti, cliente }, ADESSO, { preferite: [] });
        if (!e.ok) throw new Error(e.motivo);
        return (await leggiPerToken(tx, e.token, ADESSO))!.id;
      };
      const id = await iscrivi(prima.id, 2);
      expect(await spostaDaAttivita(tx, a.id, id, { inizio: alle("15:00") }, ADESSO)).toMatchObject({ ok: false });
      expect(await spostaDaAttivita(tx, a.id, id, { data: seconda.id }, ADESSO)).toMatchObject({ ok: true });
      expect((await date()).map((d) => d.iscritti)).toEqual([0, 2]);
      // la prima si riempie: non ci si torna
      await iscrivi(prima.id, (await date())[0].posti);
      expect(await spostaDaAttivita(tx, a.id, id, { data: prima.id }, ADESSO)).toMatchObject({ ok: false });
      expect((await date())[1].iscritti).toBe(2);
    }), 60_000);
});
