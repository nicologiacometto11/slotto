import { describe, expect, it } from "vitest";
import {
  annulla,
  chiudiPomeriggio,
  ESEMPI,
  GIORNI_DEMO,
  orariLiberi,
  postiGruppo,
  prenota,
  sposta,
  statoIniziale,
} from "./demo";

const domani = GIORNI_DEMO[0].data;

describe.each(["maneggio", "parrucchiere"] as const)("demo %s", (nome) => {
  const esempio = ESEMPI[nome];
  const singolo = esempio.servizi.find((s) => s.posti === 1)!;
  const iniziale = statoIniziale(nome);
  const ore = (stato = iniziale) => orariLiberi(stato, singolo.id, domani).map((o) => o.ora);

  it("parte con un'agenda già piena ma con orari ancora liberi", () => {
    expect(iniziale.prenotazioni.filter((p) => p.giorno === domani).length).toBeGreaterThanOrEqual(2);
    expect(ore().length).toBeGreaterThan(3);
  });

  it("i dati di partenza non si sovrappongono", () => {
    for (const p of iniziale.prenotazioni) expect(p.risorse.length).toBeGreaterThan(0);
    const impegni = iniziale.prenotazioni.flatMap((p) =>
      p.risorse.map((r) => `${p.giorno} ${p.ora} ${r}`),
    );
    expect(new Set(impegni).size).toBe(impegni.length);
  });

  it("una prenotazione compare in agenda e occupa l'orario, annullarla lo libera", () => {
    let stato = iniziale;
    const ora = ore()[0];
    // si riempie l'orario finché non sparisce
    let aggiunte = 0;
    while (ore(stato).includes(ora) && aggiunte < 10) {
      stato = prenota(stato, { servizioId: singolo.id, giorno: domani, ora, nome: "Prova", daSito: true });
      aggiunte++;
    }
    expect(aggiunte).toBeGreaterThan(0);
    expect(ore(stato)).not.toContain(ora);
    const mia = stato.prenotazioni.at(-1)!;
    expect(mia).toMatchObject({ nome: "Prova", ora, stato: "confermata", nuova: true });
    expect(ore(annulla(stato, mia.id))).toContain(ora);
  });

  it("non prenota un orario non disponibile", () => {
    const stato = prenota(iniziale, { servizioId: singolo.id, giorno: domani, ora: "03:00", nome: "X", daSito: true });
    expect(stato).toBe(iniziale);
  });

  it("sposta la prenotazione mantenendola la stessa", () => {
    const [prima, seconda] = [ore()[0], ore().at(-1)!];
    const con = prenota(iniziale, { servizioId: singolo.id, giorno: domani, ora: prima, nome: "Prova", daSito: true });
    const id = con.prenotazioni.at(-1)!.id;
    const dopo = sposta(con, id, domani, seconda);
    expect(dopo.prenotazioni.find((p) => p.id === id)).toMatchObject({ ora: seconda, spostata: true });
    expect(dopo.prenotazioni).toHaveLength(con.prenotazioni.length);
  });

  it("chiudere il pomeriggio toglie gli orari di quel pomeriggio", () => {
    expect(ore().some((o) => o >= "13:00")).toBe(true);
    const chiuso = chiudiPomeriggio(iniziale, true);
    expect(ore(chiuso).some((o) => o >= "13:00")).toBe(false);
    expect(ore(chiudiPomeriggio(chiuso, false))).toEqual(ore());
  });

  it("nei gruppi i posti calano e non vanno sotto zero", () => {
    const gruppo = esempio.servizi.find((s) => s.posti > 1);
    if (!gruppo) return;
    let stato = iniziale;
    const liberi = postiGruppo(stato, gruppo.id);
    for (let i = 0; i < liberi + 3; i++)
      stato = prenota(stato, { servizioId: gruppo.id, giorno: esempio.gruppo!.giorno, ora: esempio.gruppo!.ora, nome: `P${i}`, daSito: true });
    expect(postiGruppo(stato, gruppo.id)).toBe(0);
  });
});
