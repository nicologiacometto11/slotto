import { describe, expect, it } from "vitest";
import { calcolaSlot, type DatiSlot } from "./slot";
import { oraRoma } from "./tempo";

const MARTEDI = "2027-01-12"; // ora solare: Roma = UTC+1
const alle = (hhmm: string) => new Date(`${MARTEDI}T${hhmm}:00+01:00`);

function dati(modifiche: Partial<DatiSlot> = {}): DatiSlot {
  return {
    giorno: MARTEDI,
    adesso: new Date("2027-01-01T00:00:00Z"),
    servizio: {
      durataMinuti: 60,
      bufferMinuti: 0,
      anticipoMinimoMinuti: 0,
      passoMinuti: 30,
      requisiti: [
        { tipoId: "istruttore", quantita: 1 },
        { tipoId: "cavallo", quantita: 1 },
      ],
    },
    risorse: [
      { id: "giulia", tipoId: "istruttore", attiva: true },
      { id: "luna", tipoId: "cavallo", attiva: true },
    ],
    risorseAmmesse: [],
    orari: [{ risorsaId: null, giornoSettimana: 2, dalle: "09:00:00", alle: "12:00:00" }],
    chiusure: [],
    occupazioni: [],
    ...modifiche,
  };
}

const ore = (d: DatiSlot) => calcolaSlot(d).map((s) => oraRoma(s.inizio));
const servizio = (m: Partial<DatiSlot["servizio"]>) => ({ ...dati().servizio, ...m });

describe("orari di apertura", () => {
  it("propone un inizio ogni 30 minuti finché il servizio ci sta", () => {
    expect(ore(dati())).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  it("allinea gli inizi all'orologio", () => {
    const orari = [{ risorsaId: null, giornoSettimana: 2, dalle: "09:15", alle: "11:00" }];
    expect(ore(dati({ orari }))).toEqual(["09:30", "10:00"]);
  });

  it("non scavalca le pause", () => {
    const orari = [
      { risorsaId: null, giornoSettimana: 2, dalle: "09:00", alle: "10:00" },
      { risorsaId: null, giornoSettimana: 2, dalle: "15:00", alle: "16:00" },
    ];
    expect(ore(dati({ orari }))).toEqual(["09:00", "15:00"]);
  });

  it("unisce fasce attaccate", () => {
    const orari = [
      { risorsaId: null, giornoSettimana: 2, dalle: "09:00", alle: "09:30" },
      { risorsaId: null, giornoSettimana: 2, dalle: "09:30", alle: "10:00" },
    ];
    expect(ore(dati({ orari }))).toEqual(["09:00"]);
  });

  it("è vuoto nei giorni di chiusura", () => {
    expect(ore(dati({ giorno: "2027-01-11" }))).toEqual([]);
  });
});

describe("ogni quanto può iniziare", () => {
  const secondoDurata = (m: Partial<DatiSlot["servizio"]> = {}) =>
    servizio({ passoMinuti: null, ...m });

  it("di norma segue la durata, partendo dall'apertura", () => {
    expect(ore(dati({ servizio: secondoDurata() }))).toEqual(["09:00", "10:00", "11:00"]);
    expect(ore(dati({ servizio: secondoDurata({ durataMinuti: 90 }) }))).toEqual(["09:00", "10:30"]);
  });

  it("conta anche la pausa dopo il servizio", () => {
    expect(ore(dati({ servizio: secondoDurata({ bufferMinuti: 15 }) }))).toEqual(["09:00", "10:15"]);
  });

  it("ricomincia a ogni riapertura, anche a orari non tondi", () => {
    const orari = [
      { risorsaId: null, giornoSettimana: 2, dalle: "09:15", alle: "11:15" },
      { risorsaId: null, giornoSettimana: 2, dalle: "14:30", alle: "16:00" },
    ];
    expect(ore(dati({ orari, servizio: secondoDurata() }))).toEqual(["09:15", "10:15", "14:30"]);
  });

  it("non propone orari passati e resta sulla stessa griglia", () => {
    const adesso = alle("09:26");
    expect(ore(dati({ adesso, servizio: secondoDurata() }))).toEqual(["10:00", "11:00"]);
  });

  it("si può scegliere ogni 15 o 60 minuti", () => {
    expect(ore(dati({ servizio: servizio({ passoMinuti: 15 }) }))).toHaveLength(9);
    expect(ore(dati({ servizio: servizio({ passoMinuti: 60 }) }))).toEqual(["09:00", "10:00", "11:00"]);
  });
});

describe("orari delle risorse", () => {
  const apertura = dati().orari;

  it("limita la risorsa che ha orari propri, dentro l'apertura", () => {
    const orari = [
      ...apertura,
      { risorsaId: "giulia", giornoSettimana: 2, dalle: "07:00", alle: "10:30" },
    ];
    expect(ore(dati({ orari }))).toEqual(["09:00", "09:30"]);
  });

  it("considera assente chi ha orari propri solo in altri giorni", () => {
    const orari = [
      ...apertura,
      { risorsaId: "giulia", giornoSettimana: 3, dalle: "09:00", alle: "12:00" },
    ];
    expect(ore(dati({ orari }))).toEqual([]);
  });
});

describe("chiusure", () => {
  it("dell'attività bloccano tutti", () => {
    const chiusure = [{ risorsaId: null, inizio: alle("10:00"), fine: alle("11:00") }];
    expect(ore(dati({ chiusure }))).toEqual(["09:00", "11:00"]);
  });

  it("di una risorsa bloccano solo lei", () => {
    const chiusure = [{ risorsaId: "luna", inizio: alle("00:00"), fine: alle("23:00") }];
    expect(ore(dati({ chiusure }))).toEqual([]);
    const risorse = [...dati().risorse, { id: "stella", tipoId: "cavallo", attiva: true }];
    const slot = calcolaSlot(dati({ chiusure, risorse }));
    expect(slot[0].libere.cavallo).toEqual(["stella"]);
  });
});

describe("occupazioni", () => {
  const occupata = (risorsaId: string, dalle: string, a: string) => ({
    risorsaId,
    inizio: alle(dalle),
    fine: alle(a),
  });

  it("toglie gli orari in cui manca una risorsa richiesta", () => {
    const occupazioni = [occupata("luna", "10:00", "11:00")];
    expect(ore(dati({ occupazioni }))).toEqual(["09:00", "11:00"]);
  });

  it("elenca le risorse ancora libere", () => {
    const risorse = [...dati().risorse, { id: "stella", tipoId: "cavallo", attiva: true }];
    const occupazioni = [occupata("luna", "09:00", "10:00")];
    const [primo] = calcolaSlot(dati({ risorse, occupazioni }));
    expect(primo.libere).toEqual({ istruttore: ["giulia"], cavallo: ["stella"] });
  });

  it("tiene libera la pausa dopo il servizio", () => {
    const d = dati({
      servizio: servizio({ bufferMinuti: 15 }),
      occupazioni: [occupata("giulia", "11:00", "12:00")],
    });
    // 10:00 finirebbe alle 11:00, ma la pausa arriva alle 11:15
    expect(ore(d)).toEqual(["09:00", "09:30"]);
  });

  it("lascia che la pausa superi l'orario di chiusura", () => {
    const d = dati({ servizio: servizio({ bufferMinuti: 15 }) });
    expect(ore(d).at(-1)).toBe("11:00");
  });
});

describe("risorse richieste", () => {
  it("rispetta la quantità", () => {
    const d = dati({ servizio: servizio({ requisiti: [{ tipoId: "cavallo", quantita: 2 }] }) });
    expect(ore(d)).toEqual([]);
  });

  it("ignora le risorse disattivate", () => {
    const risorse = dati().risorse.map((r) => ({ ...r, attiva: r.id !== "luna" }));
    expect(ore(dati({ risorse }))).toEqual([]);
  });

  it("limita alle ammesse solo il tipo a cui appartengono", () => {
    const risorse = [...dati().risorse, { id: "stella", tipoId: "cavallo", attiva: true }];
    const [primo] = calcolaSlot(dati({ risorse, risorseAmmesse: ["stella"] }));
    expect(primo.libere).toEqual({ istruttore: ["giulia"], cavallo: ["stella"] });
  });

  it("senza requisiti non propone nulla", () => {
    expect(ore(dati({ servizio: servizio({ requisiti: [] }) }))).toEqual([]);
  });
});

describe("tempo", () => {
  it("rispetta l'anticipo minimo e scarta il passato", () => {
    const d = dati({
      adesso: alle("09:10"),
      servizio: servizio({ anticipoMinimoMinuti: 60 }),
    });
    expect(ore(d)).toEqual(["10:30", "11:00"]);
  });

  it("salta l'ora che non esiste nel passaggio all'ora legale", () => {
    const d = dati({
      giorno: "2027-03-28", // domenica
      orari: [{ risorsaId: null, giornoSettimana: 7, dalle: "01:00", alle: "05:00" }],
    });
    // dalle 01:00 alle 05:00 passano solo 3 ore
    expect(ore(d)).toEqual(["01:00", "01:30", "03:00", "03:30", "04:00"]);
  });
});
