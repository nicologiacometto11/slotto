import { describe, expect, it } from "vitest";
import { type DatiPosti, postiLiberi } from "./gruppi";

const alle = (hhmm: string) => new Date(`2027-01-12T${hhmm}:00+01:00`); // martedì

function dati(m: Partial<DatiPosti> = {}): DatiPosti {
  return {
    inizio: alle("18:00"),
    fine: alle("19:00"),
    bufferMinuti: 0,
    capienzaMax: 4,
    iscritti: 0,
    requisiti: [
      { tipoId: "istruttore", quantita: 1, per: "sessione" },
      { tipoId: "cavallo", quantita: 1, per: "partecipante" },
    ],
    risorseSessione: ["giulia"],
    risorse: [
      { id: "giulia", tipoId: "istruttore", attiva: true },
      ...["a", "b", "c", "d", "e"].map((id) => ({ id, tipoId: "cavallo", attiva: true })),
    ],
    risorseAmmesse: [],
    orari: [],
    chiusure: [],
    occupazioni: [{ risorsaId: "giulia", inizio: alle("18:00"), fine: alle("19:00") }],
    ...m,
  };
}
const posti = (m: Partial<DatiPosti> = {}) => postiLiberi(dati(m)).posti;
const impegno = (risorsaId: string, dalle = "18:00", a = "19:00") => ({
  risorsaId,
  inizio: alle(dalle),
  fine: alle(a),
});

describe("posti di un gruppo", () => {
  it("sono la capienza meno gli iscritti, mai sotto zero", () => {
    expect(posti()).toBe(4);
    expect(posti({ iscritti: 3 })).toBe(1);
    expect(posti({ iscritti: 6 })).toBe(0);
  });

  it("si fermano prima se mancano le risorse per partecipante", () => {
    const occupazioni = ["a", "b", "c"].map((id) => impegno(id, "17:30", "18:30"));
    const r = postiLiberi(dati({ occupazioni }));
    expect(r.posti).toBe(2);
    expect(r.libere.cavallo).toEqual(["d", "e"]);
  });

  it("dividono le risorse per la quantità richiesta a testa", () => {
    expect(
      posti({ requisiti: [{ tipoId: "cavallo", quantita: 2, per: "partecipante" }] }),
    ).toBe(2);
  });

  it("senza risorse per partecipante contano solo la capienza", () => {
    expect(posti({ requisiti: [], capienzaMax: 12 })).toBe(12);
  });

  it("tengono conto di pausa, orari propri, chiusure e risorse ammesse o disattivate", () => {
    const occupazioni = [impegno("a", "19:00", "20:00")];
    expect(postiLiberi(dati({ occupazioni })).libere.cavallo).toContain("a");
    expect(postiLiberi(dati({ occupazioni, bufferMinuti: 15 })).libere.cavallo).not.toContain("a");
    const orari = [{ risorsaId: "a", giornoSettimana: 2, dalle: "09:00", alle: "12:00" }];
    expect(posti({ orari, capienzaMax: 9 })).toBe(4);
    const chiusure = [{ risorsaId: "b", inizio: alle("00:00"), fine: alle("23:00") }];
    expect(posti({ chiusure, capienzaMax: 9 })).toBe(4);
    expect(posti({ risorseAmmesse: ["a", "b"] })).toBe(2);
    const risorse = dati().risorse.map((r) => ({ ...r, attiva: r.id !== "a" }));
    expect(posti({ risorse, capienzaMax: 9 })).toBe(4);
  });

  it("la data è bloccata se chiude l'attività o chi la tiene", () => {
    for (const risorsaId of [null, "giulia"]) {
      const chiusure = [{ risorsaId, inizio: alle("18:30"), fine: alle("20:00") }];
      expect(postiLiberi(dati({ chiusure }))).toMatchObject({ posti: 0, bloccata: true });
    }
    const risorse = dati().risorse.map((r) => ({ ...r, attiva: r.id !== "giulia" }));
    expect(postiLiberi(dati({ risorse }))).toMatchObject({ posti: 0, bloccata: true });
  });
});
