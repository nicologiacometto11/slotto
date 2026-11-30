// Dimostrazione: dati inventati che vivono solo nel browser. Gli orari liberi si
// calcolano con la stessa funzione dell'app vera. Funzioni pure.
import { calcolaSlot } from "./slot";
import { oraRoma, romaInUtc } from "./tempo";

// date fisse (martedì-giovedì), mostrate come "domani", "dopodomani"…
export const GIORNI_DEMO = [
  { data: "2030-01-15", nome: "Domani" },
  { data: "2030-01-16", nome: "Dopodomani" },
  { data: "2030-01-17", nome: "Fra 3 giorni" },
];
const ADESSO = new Date("2030-01-01T00:00:00Z");

export type Servizio = {
  id: string;
  nome: string;
  durata: number;
  prezzo: number;
  posti: number;
  /** Tipi di risorsa richiesti. */
  serve: string[];
};

type Esempio = {
  nome: string;
  indirizzo: string;
  telefono: string;
  slug: string;
  risorse: { id: string; tipo: string }[];
  servizi: Servizio[];
  gruppo?: { servizioId: string; giorno: string; ora: string; chi: string };
  agenda: { servizioId: string; giorno: string; ora: string; nome: string; nota?: string }[];
};

const domani = GIORNI_DEMO[0].data;

export const ESEMPI: Record<"maneggio" | "parrucchiere", Esempio> = {
  maneggio: {
    nome: "Maneggio Le Querce",
    indirizzo: "Strada dei Prati 12",
    telefono: "011 000 0000",
    slug: "maneggio-le-querce",
    risorse: [
      { id: "Giulia", tipo: "istruttore" },
      { id: "Marco", tipo: "istruttore" },
      { id: "Luna", tipo: "cavallo" },
      { id: "Stella", tipo: "cavallo" },
      { id: "Toffee", tipo: "cavallo" },
      { id: "Fulmine", tipo: "cavallo" },
    ],
    servizi: [
      { id: "lezione", nome: "Lezione singola", durata: 60, prezzo: 35, posti: 1, serve: ["istruttore", "cavallo"] },
      { id: "gruppo", nome: "Lezione di gruppo", durata: 60, prezzo: 25, posti: 4, serve: [] },
    ],
    gruppo: { servizioId: "gruppo", giorno: domani, ora: "17:00", chi: "Marco" },
    agenda: [
      { servizioId: "lezione", giorno: domani, ora: "09:00", nome: "Anna Bianchi" },
      { servizioId: "lezione", giorno: domani, ora: "10:30", nome: "Luca Ferri", nota: "Prima volta a cavallo" },
      { servizioId: "gruppo", giorno: domani, ora: "17:00", nome: "Sofia Greco" },
      { servizioId: "gruppo", giorno: domani, ora: "17:00", nome: "Pietro Neri" },
      { servizioId: "lezione", giorno: GIORNI_DEMO[1].data, ora: "15:00", nome: "Chiara Riva" },
    ],
  },
  parrucchiere: {
    nome: "Studio Chioma",
    indirizzo: "Via del Corso 8",
    telefono: "011 000 0001",
    slug: "studio-chioma",
    risorse: [
      { id: "Sara", tipo: "operatore" },
      { id: "Davide", tipo: "operatore" },
      { id: "Poltrona 1", tipo: "poltrona" },
      { id: "Poltrona 2", tipo: "poltrona" },
    ],
    servizi: [
      { id: "taglio", nome: "Taglio", durata: 30, prezzo: 22, posti: 1, serve: ["operatore", "poltrona"] },
      { id: "colore", nome: "Colore", durata: 90, prezzo: 55, posti: 1, serve: ["operatore", "poltrona"] },
    ],
    agenda: [
      { servizioId: "taglio", giorno: domani, ora: "09:00", nome: "Marta Sala" },
      { servizioId: "colore", giorno: domani, ora: "10:00", nome: "Elena Fontana", nota: "Colore come l'ultima volta" },
      { servizioId: "taglio", giorno: domani, ora: "16:00", nome: "Giorgio Villa" },
      { servizioId: "taglio", giorno: GIORNI_DEMO[1].data, ora: "11:00", nome: "Paolo Greco" },
    ],
  },
};

export type Prenotazione = {
  id: number;
  servizioId: string;
  giorno: string;
  ora: string;
  nome: string;
  nota?: string;
  risorse: string[];
  stato: "confermata" | "annullata";
  /** Arrivata durante la demo: in agenda si mette in evidenza. */
  nuova?: boolean;
  daSito?: boolean;
  spostata?: boolean;
};

export type StatoDemo = {
  esempio: keyof typeof ESEMPI;
  prenotazioni: Prenotazione[];
  pomeriggioChiuso: boolean;
};

const MINUTO = 60_000;
const attive = (s: StatoDemo, escludi?: number) =>
  s.prenotazioni.filter((p) => p.stato === "confermata" && p.id !== escludi);

/** Orari liberi di un servizio individuale, con chi si assegnerebbe. */
export function orariLiberi(
  stato: StatoDemo,
  servizioId: string,
  giorno: string,
  escludi?: number,
) {
  const e = ESEMPI[stato.esempio];
  const servizio = e.servizi.find((s) => s.id === servizioId)!;
  if (servizio.posti > 1) return [];
  const istante = (g: string, ora: string) => romaInUtc(g, ora)!;
  const occupazioni = attive(stato, escludi).flatMap((p) => {
    const durata = e.servizi.find((s) => s.id === p.servizioId)!.durata;
    const inizio = istante(p.giorno, p.ora);
    const fine = new Date(inizio.getTime() + durata * MINUTO);
    return p.risorse.map((risorsaId) => ({ risorsaId, inizio, fine }));
  });
  // chi tiene il gruppo è impegnato anche senza iscritti
  if (e.gruppo) {
    const inizio = istante(e.gruppo.giorno, e.gruppo.ora);
    occupazioni.push({ risorsaId: e.gruppo.chi, inizio, fine: new Date(inizio.getTime() + 60 * MINUTO) });
  }

  return calcolaSlot({
    giorno,
    adesso: ADESSO,
    servizio: {
      durataMinuti: servizio.durata,
      bufferMinuti: 0,
      anticipoMinimoMinuti: 0,
      requisiti: servizio.serve.map((tipoId) => ({ tipoId, quantita: 1 })),
    },
    risorse: e.risorse.map((r) => ({ id: r.id, tipoId: r.tipo, attiva: true })),
    risorseAmmesse: [],
    orari: [1, 2, 3, 4, 5, 6].flatMap((giornoSettimana) => [
      { risorsaId: null, giornoSettimana, dalle: "09:00", alle: "13:00" },
      { risorsaId: null, giornoSettimana, dalle: "15:00", alle: "19:00" },
    ]),
    chiusure: stato.pomeriggioChiuso
      ? [{ risorsaId: null, inizio: istante(domani, "13:00"), fine: istante(domani, "23:00") }]
      : [],
    occupazioni,
  }).map((slot) => ({
    ora: oraRoma(slot.inizio),
    risorse: servizio.serve.map((t) => slot.libere[t][0]),
  }));
}

export function postiGruppo(stato: StatoDemo, servizioId: string) {
  const servizio = ESEMPI[stato.esempio].servizi.find((s) => s.id === servizioId)!;
  const iscritti = attive(stato).filter((p) => p.servizioId === servizioId).length;
  return Math.max(0, servizio.posti - iscritti);
}

export type Richiesta = {
  servizioId: string;
  giorno: string;
  ora: string;
  nome: string;
  daSito: boolean;
};

/** Aggiunge la prenotazione, se l'orario è davvero libero. */
export function prenota(stato: StatoDemo, r: Richiesta): StatoDemo {
  const e = ESEMPI[stato.esempio];
  const servizio = e.servizi.find((s) => s.id === r.servizioId)!;
  let risorse: string[];
  if (servizio.posti > 1) {
    if (!postiGruppo(stato, servizio.id)) return stato;
    // a ogni iscritto un cavallo non ancora preso in quel gruppo
    const presi = attive(stato)
      .filter((p) => p.servizioId === servizio.id)
      .flatMap((p) => p.risorse);
    const libero = e.risorse.find((x) => x.tipo === "cavallo" && !presi.includes(x.id));
    if (!libero) return stato;
    risorse = [libero.id];
  } else {
    const slot = orariLiberi(stato, servizio.id, r.giorno).find((o) => o.ora === r.ora);
    if (!slot) return stato;
    risorse = slot.risorse;
  }
  const id = Math.max(0, ...stato.prenotazioni.map((p) => p.id)) + 1;
  return {
    ...stato,
    prenotazioni: [...stato.prenotazioni, { ...r, id, risorse, stato: "confermata", nuova: true }],
  };
}

export function annulla(stato: StatoDemo, id: number): StatoDemo {
  return {
    ...stato,
    prenotazioni: stato.prenotazioni.map((p) =>
      p.id === id ? { ...p, stato: "annullata" as const } : p,
    ),
  };
}

export function sposta(stato: StatoDemo, id: number, giorno: string, ora: string): StatoDemo {
  const sua = stato.prenotazioni.find((p) => p.id === id)!;
  const slot = orariLiberi(stato, sua.servizioId, giorno, id).find((o) => o.ora === ora);
  if (!slot) return stato;
  return {
    ...stato,
    prenotazioni: stato.prenotazioni.map((p) =>
      p.id === id ? { ...p, giorno, ora, risorse: slot.risorse, spostata: true } : p,
    ),
  };
}

export const chiudiPomeriggio = (stato: StatoDemo, chiuso: boolean): StatoDemo => ({
  ...stato,
  pomeriggioChiuso: chiuso,
});

export function statoIniziale(esempio: keyof typeof ESEMPI): StatoDemo {
  let stato: StatoDemo = { esempio, prenotazioni: [], pomeriggioChiuso: false };
  for (const voce of ESEMPI[esempio].agenda) {
    stato = prenota(stato, { ...voce, daSito: false });
  }
  // quelle di partenza non sono "nuove"
  return { ...stato, prenotazioni: stato.prenotazioni.map((p) => ({ ...p, nuova: false })) };
}
