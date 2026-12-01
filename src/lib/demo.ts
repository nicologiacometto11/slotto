// Dimostrazione: un parrucchiere inventato che vive solo nel browser. Orari liberi,
// posti dei gruppi e controlli usano le stesse funzioni dell'app vera. Funzioni pure.
import { chiavePersona, raggruppa } from "./clienti";
import { postiLiberi } from "./gruppi";
import { controllaCliente, type DatiCliente, type Errori } from "./prenotazione";
import { calcolaSlot, candidate, sovrapposti } from "./slot";
import { aggiungiGiorni, giornoSettimana, oggiRoma, romaInUtc, validaGiorno } from "./tempo";

export type Risorsa = { id: string; tipoId: string; nome: string; attiva: boolean };
export type Tipo = { id: string; nomeSingolare: string; nomePlurale: string };
export type Requisito = { tipoId: string; quantita: number; per: "sessione" | "partecipante" };
export type Servizio = {
  id: string;
  nome: string;
  durataMinuti: number;
  bufferMinuti: number;
  anticipoMinimoMinuti: number;
  capienzaMax: number;
  prezzoCentesimi: number | null;
  attivo: boolean;
  passoMinuti: number | null;
  requisiti: Requisito[];
  ammesse: string[];
};
export type Fascia = {
  id: string;
  risorsaId: string | null;
  giornoSettimana: number;
  dalle: string;
  alle: string;
};
export type Chiusura = {
  id: string;
  risorsaId: string | null;
  inizio: Date;
  fine: Date;
  motivo: string;
};
export type DataGruppo = {
  id: string;
  servizioId: string;
  inizio: Date;
  fine: Date;
  /** Chi la tiene. */
  risorse: string[];
  annullata: boolean;
};
export type Prenotazione = {
  id: string;
  servizioId: string;
  inizio: Date;
  fine: Date;
  /** Per i gruppi solo le risorse di questa persona. */
  risorse: string[];
  dataId?: string;
  nome: string;
  telefono: string;
  email: string | null;
  note: string | null;
  partecipanti: number;
  stato: "confermata" | "annullata" | "no_show" | "in_attesa";
  rifiutataIl?: Date;
  disdettaClienteIl?: Date;
  spostataClienteIl?: Date;
};
export type Stato = {
  attivita: {
    slug: string;
    nome: string;
    indirizzo: string | null;
    telefono: string | null;
    logoUrl: string | null;
    preavvisoOre: number;
    confermaManuale: boolean;
  };
  tipi: Tipo[];
  risorse: Risorsa[];
  servizi: Servizio[];
  orari: Fascia[];
  chiusure: Chiusura[];
  date: DataGruppo[];
  prenotazioni: Prenotazione[];
  /** Note private per persona (vedi `chiavePersona`). */
  note: Record<string, string>;
  collaboratori: { id: string; email: string; invitato: boolean }[];
  /** Per dare un id nuovo a ciò che si aggiunge. */
  contatore: number;
};

const MINUTO = 60_000;
export const MAX_SETTIMANE = 26;

export const nuovoId = (s: Stato) => `n${s.contatore + 1}`;
export const servizioDi = (s: Stato, id: string) => s.servizi.find((x) => x.id === id)!;
export const nomiRisorse = (s: Stato, ids: string[]) =>
  s.risorse.filter((r) => ids.includes(r.id)).map((r) => r.nome).sort();

/** Quando ogni risorsa è presa. Si può ignorare una prenotazione (per spostarla). */
function occupazioni(s: Stato, escludi?: string) {
  const presa = (risorse: string[], servizioId: string, inizio: Date, fine: Date) => {
    const pausa = servizioDi(s, servizioId).bufferMinuti * MINUTO;
    return risorse.map((risorsaId) => ({
      risorsaId,
      inizio,
      fine: new Date(fine.getTime() + pausa),
    }));
  };
  return [
    ...s.prenotazioni
      .filter((p) => p.stato !== "annullata" && p.id !== escludi)
      .flatMap((p) => presa(p.risorse, p.servizioId, p.inizio, p.fine)),
    ...s.date
      .filter((d) => !d.annullata)
      .flatMap((d) => presa(d.risorse, d.servizioId, d.inizio, d.fine)),
  ];
}

export function orariLiberi(
  s: Stato,
  servizioId: string,
  giorno: string,
  adesso: Date,
  escludi?: string,
) {
  const servizio = servizioDi(s, servizioId);
  if (servizio.capienzaMax > 1) return [];
  return calcolaSlot({
    giorno,
    adesso,
    servizio,
    risorse: s.risorse,
    risorseAmmesse: servizio.ammesse,
    orari: s.orari,
    chiusure: s.chiusure,
    occupazioni: occupazioni(s, escludi),
  });
}

/** Date di gruppo che iniziano tra `da` (compreso) e `a` (escluso), con i posti. */
export function sessioni(s: Stato, da: Date, a: Date) {
  const impegni = occupazioni(s);
  return s.date
    .filter((d) => d.inizio >= da && d.inizio < a)
    .sort((x, y) => x.inizio.getTime() - y.inizio.getTime())
    .map((d) => {
      const servizio = servizioDi(s, d.servizioId);
      const iscritti = s.prenotazioni
        .filter((p) => p.dataId === d.id && p.stato !== "annullata")
        .reduce((n, p) => n + p.partecipanti, 0);
      const esito = postiLiberi({
        inizio: d.inizio,
        fine: d.fine,
        bufferMinuti: servizio.bufferMinuti,
        capienzaMax: servizio.capienzaMax,
        iscritti,
        requisiti: servizio.requisiti,
        risorseSessione: d.annullata ? [] : d.risorse,
        risorse: s.risorse,
        risorseAmmesse: servizio.ammesse,
        orari: s.orari,
        chiusure: s.chiusure,
        occupazioni: impegni,
      });
      return {
        ...d,
        servizio,
        iscritti,
        posti: d.annullata ? 0 : esito.posti,
        bloccata: !d.annullata && esito.bloccata,
        libere: esito.libere,
      };
    });
}
export type Sessione = ReturnType<typeof sessioni>[number];

const sessione = (s: Stato, id: string) =>
  sessioni(s, new Date(0), new Date(8_640_000_000_000_000)).find((d) => d.id === id);

export type Esito =
  | { ok: true; stato: Stato; id: string }
  | { ok: false; motivo: "occupato" }
  | { ok: false; motivo: "dati"; errori: Errori };

const OCCUPATO = { ok: false, motivo: "occupato" } as const;

function aggiungi(s: Stato, p: Omit<Prenotazione, "id" | "stato">, manuale: boolean): Esito {
  const id = nuovoId(s);
  const stato = !manuale && s.attivita.confermaManuale ? "in_attesa" : "confermata";
  return {
    ok: true,
    id,
    stato: {
      ...s,
      contatore: s.contatore + 1,
      prenotazioni: [...s.prenotazioni, { ...p, id, stato }],
    },
  };
}

/** Le risorse "per partecipante" ancora libere in quella data. */
const delPartecipante = (d: Sessione, partecipanti: number) =>
  d.servizio.requisiti
    .filter((r) => r.per === "partecipante")
    .flatMap((r) => d.libere[r.tipoId].slice(0, r.quantita * partecipanti));

export function prenota(
  s: Stato,
  r: { servizioId: string; inizio: Date; cliente: DatiCliente; preferite?: string[] },
  adesso: Date,
  /** Inserita da chi gestisce: vale anche senza anticipo minimo. */
  manuale = false,
): Esito {
  const controllo = controllaCliente(r.cliente);
  if (!controllo.ok) return { ok: false, motivo: "dati", errori: controllo.errori };
  const servizio = servizioDi(s, r.servizioId);
  const regole = manuale
    ? {
        ...s,
        servizi: s.servizi.map((x) => ({ ...x, anticipoMinimoMinuti: 0 })),
      }
    : s;
  const slot = orariLiberi(regole, servizio.id, oggiRoma(r.inizio), adesso).find(
    (x) => x.inizio.getTime() === r.inizio.getTime(),
  );
  if (!slot) return OCCUPATO;

  const preferite = r.preferite ?? [];
  const risorse: string[] = [];
  for (const { tipoId, quantita } of servizio.requisiti) {
    const libere = [...slot.libere[tipoId]].sort(
      (a, b) => Number(preferite.includes(b)) - Number(preferite.includes(a)),
    );
    risorse.push(...libere.slice(0, quantita));
  }
  // chi è stato scelto a mano non viene sostituito di nascosto
  if (!preferite.every((id) => risorse.includes(id))) return OCCUPATO;

  return aggiungi(s, {
    ...controllo.cliente,
    servizioId: servizio.id,
    inizio: slot.inizio,
    fine: slot.fine,
    risorse,
    partecipanti: 1,
  }, manuale);
}

export function prenotaGruppo(
  s: Stato,
  r: { dataId: string; partecipanti: number; cliente: DatiCliente },
  adesso: Date,
  manuale = false,
): Esito {
  const controllo = controllaCliente(r.cliente);
  if (!controllo.ok) return { ok: false, motivo: "dati", errori: controllo.errori };
  const d = sessione(s, r.dataId);
  if (!d || r.partecipanti < 1 || r.partecipanti > d.posti) return OCCUPATO;
  const anticipo = manuale ? 0 : d.servizio.anticipoMinimoMinuti;
  if (d.inizio.getTime() < adesso.getTime() + anticipo * MINUTO) return OCCUPATO;
  return aggiungi(s, {
    ...controllo.cliente,
    servizioId: d.servizioId,
    dataId: d.id,
    inizio: d.inizio,
    fine: d.fine,
    risorse: delPartecipante(d, r.partecipanti),
    partecipanti: r.partecipanti,
  }, manuale);
}

const cambia = (s: Stato, id: string, cambio: Partial<Prenotazione>): Stato => ({
  ...s,
  prenotazioni: s.prenotazioni.map((p) => (p.id === id ? { ...p, ...cambio } : p)),
});

export const annulla = (s: Stato, id: string, adesso: Date, daCliente = false) =>
  cambia(s, id, { stato: "annullata", disdettaClienteIl: daCliente ? adesso : undefined });

/** Risposta dell'attività a una richiesta in attesa. */
export const rispondi = (s: Stato, id: string, accetta: boolean, adesso: Date) =>
  cambia(
    s,
    id,
    accetta ? { stato: "confermata" } : { stato: "annullata", rifiutataIl: adesso },
  );

/** Le richieste che aspettano una risposta. */
export const richieste = (s: Stato, adesso: Date) =>
  s.prenotazioni
    .filter((p) => p.stato === "in_attesa" && p.inizio > adesso)
    .sort((a, b) => a.inizio.getTime() - b.inizio.getTime());

export const segnaPresenza = (s: Stato, id: string, presente: boolean) =>
  cambia(s, id, { stato: presente ? "confermata" : "no_show" });

export const notaDi = (s: Stato, p: Prenotazione) =>
  s.note[chiavePersona(p.nome, p.telefono)] ?? null;

/** Le persone che hanno prenotato; l'id è quello di una loro prenotazione. */
export function persone(s: Stato) {
  const righe = s.prenotazioni.map((p) => ({
    id: p.id,
    nome: p.nome,
    telefono: p.telefono,
    email: p.email,
    notaPrivata: notaDi(s, p),
    // le più recenti sono quelle aggiunte per ultime
    creatoIl: new Date(Number(p.id.slice(1))),
  }));
  return raggruppa(righe).map((x) => ({
    ...x,
    assenze: s.prenotazioni.filter((p) => x.ids.includes(p.id) && p.stato === "no_show").length,
  }));
}

export function salvaNota(s: Stato, p: { nome: string; telefono: string | null }, nota: string): Stato {
  const note = { ...s.note };
  const chiave = chiavePersona(p.nome, p.telefono);
  if (nota.trim()) note[chiave] = nota.trim();
  else delete note[chiave];
  return { ...s, note };
}

export const modificabile = (s: Stato, p: Prenotazione, adesso: Date) =>
  p.inizio > adesso &&
  (p.stato === "in_attesa" ||
    (p.stato === "confermata" &&
      p.inizio.getTime() - s.attivita.preavvisoOre * 60 * MINUTO >= adesso.getTime()));

/** Spostamento fatto dal cliente; `null` se il nuovo posto non è libero. */
export function sposta(
  s: Stato,
  id: string,
  nuovo: Verso,
  adesso: Date,
): Stato | null {
  const p = s.prenotazioni.find((x) => x.id === id)!;
  const stato =
    s.attivita.confermaManuale || p.stato === "in_attesa" ? "in_attesa" : "confermata";
  return trasferisci(s, p, nuovo, adesso, { stato, spostataClienteIl: adesso }, []);
}

/** Spostamento dall'agenda: resta confermata, e si può scegliere con chi. */
export function spostaDaAttivita(
  s: Stato,
  id: string,
  nuovo: Verso,
  adesso: Date,
  preferite: string[] = [],
): Stato | null {
  const p = s.prenotazioni.find((x) => x.id === id);
  if (!p || p.stato !== "confermata" || p.inizio <= adesso) return null;
  const senzaAnticipo = {
    ...s,
    servizi: s.servizi.map((x) => ({ ...x, anticipoMinimoMinuti: 0 })),
  };
  const dopo = trasferisci(
    senzaAnticipo,
    p,
    nuovo,
    adesso,
    { stato: "confermata", spostataClienteIl: undefined },
    preferite,
  );
  return dopo && { ...dopo, servizi: s.servizi };
}

type Verso = { inizio: Date } | { dataId: string };

function trasferisci(
  s: Stato,
  p: Prenotazione,
  nuovo: Verso,
  adesso: Date,
  cambio: Partial<Prenotazione>,
  scelte: string[],
): Stato | null {
  if ("dataId" in nuovo) {
    const d = sessione(s, nuovo.dataId);
    if (!d || d.id === p.dataId || d.servizioId !== p.servizioId) return null;
    if (d.posti < p.partecipanti || d.inizio <= adesso) return null;
    return cambia(s, p.id, {
      ...cambio,
      dataId: d.id,
      inizio: d.inizio,
      fine: d.fine,
      risorse: delPartecipante(d, p.partecipanti),
    });
  }
  const slot = orariLiberi(s, p.servizioId, oggiRoma(nuovo.inizio), adesso, p.id).find(
    (x) => x.inizio.getTime() === nuovo.inizio.getTime(),
  );
  if (!slot) return null;
  const libere = Object.values(slot.libere).flat();
  if (!scelte.every((x) => libere.includes(x))) return null;
  // prima chi è stato scelto, poi chi c'era già
  const risorse = servizioDi(s, p.servizioId).requisiti.flatMap((r) => {
    const ordine = (x: string) => (scelte.includes(x) ? 0 : p.risorse.includes(x) ? 1 : 2);
    return [...slot.libere[r.tipoId]].sort((a, b) => ordine(a) - ordine(b)).slice(0, r.quantita);
  });
  return cambia(s, p.id, { ...cambio, inizio: slot.inizio, fine: slot.fine, risorse });
}

export function creaSessioni(
  s: Stato,
  serie: { servizioId: string; giorno: string; ora: string; settimane: number; preferite?: string[] },
  adesso: Date,
) {
  const servizio = servizioDi(s, serie.servizioId);
  const preferite = serie.preferite ?? [];
  let stato = s;
  let create = 0;
  const saltate: { giorno: string; motivo: string }[] = [];
  const settimane = Math.min(Math.max(1, Math.floor(serie.settimane) || 1), MAX_SETTIMANE);

  for (let i = 0; i < settimane; i++) {
    const giorno = aggiungiGiorni(serie.giorno, i * 7);
    const salta = (motivo: string) => void saltate.push({ giorno, motivo });
    const inizio = romaInUtc(giorno, serie.ora);
    if (!inizio) {
      salta("quell'ora non esiste (cambio dell'ora legale)");
      continue;
    }
    if (inizio <= adesso) {
      salta("è nel passato");
      continue;
    }
    if (
      stato.date.some(
        (d) => !d.annullata && d.servizioId === servizio.id && d.inizio.getTime() === inizio.getTime(),
      )
    ) {
      salta("è già in programma");
      continue;
    }
    const fine = new Date(inizio.getTime() + servizio.durataMinuti * MINUTO);
    const impegno = { inizio, fine: new Date(fine.getTime() + servizio.bufferMinuti * MINUTO) };
    const chiusa = (id: string | null) =>
      stato.chiusure.some((c) => c.risorsaId === id && sovrapposti({ inizio, fine }, c));
    if (chiusa(null)) {
      salta("l'attività è chiusa");
      continue;
    }
    const prese = occupazioni(stato);
    const scelte: string[] = [];
    let manca: string | null = null;
    for (const r of servizio.requisiti.filter((x) => x.per === "sessione")) {
      const libera = (id: string) =>
        !chiusa(id) && !prese.some((o) => o.risorsaId === id && sovrapposti(impegno, o));
      const possibili = candidate(stato.risorse, servizio.ammesse, r.tipoId).map((x) => x.id);
      const volute = possibili.filter((id) => preferite.includes(id));
      const altre = possibili.filter((id) => !preferite.includes(id) && libera(id));
      const queste = [...volute, ...altre].slice(0, r.quantita);
      if (queste.length < r.quantita || !queste.every(libera)) {
        manca = stato.tipi.find((t) => t.id === r.tipoId)!.nomeSingolare;
        break;
      }
      scelte.push(...queste);
    }
    if (manca) {
      salta(`${manca}: non disponibile`);
      continue;
    }
    stato = {
      ...stato,
      contatore: stato.contatore + 1,
      date: [
        ...stato.date,
        { id: nuovoId(stato), servizioId: servizio.id, inizio, fine, risorse: scelte, annullata: false },
      ],
    };
    create++;
  }
  return { stato, create, saltate };
}

/** Senza iscritti la data si toglie, altrimenti resta segnata come annullata. */
export function annullaSessione(s: Stato, id: string, adesso: Date): Stato {
  const d = s.date.find((x) => x.id === id);
  if (!d || d.annullata || d.inizio <= adesso) return s;
  if (!s.prenotazioni.some((p) => p.dataId === id))
    return { ...s, date: s.date.filter((x) => x.id !== id) };
  return {
    ...s,
    date: s.date.map((x) => (x.id === id ? { ...x, annullata: true } : x)),
    prenotazioni: s.prenotazioni.map((p) =>
      p.dataId === id && (p.stato === "confermata" || p.stato === "in_attesa")
        ? { ...p, stato: "annullata" as const }
        : p,
    ),
  };
}

export type Salvataggio = { ok: true; stato: Stato } | { ok: false; errore: string };

export function aggiungiFascia(
  s: Stato,
  risorsaId: string | null,
  giorni: number[],
  dalle: string,
  alle: string,
): Salvataggio {
  const no = (errore: string) => ({ ok: false as const, errore });
  if (!giorni.length) return no("Scegli almeno un giorno.");
  if (!dalle || !alle || alle <= dalle)
    return no("L'orario di fine deve essere dopo quello di inizio.");
  const sovrapposta = s.orari.some(
    (o) =>
      o.risorsaId === risorsaId &&
      giorni.includes(o.giornoSettimana) &&
      dalle < o.alle &&
      o.dalle < alle,
  );
  if (sovrapposta) return no("Si sovrappone a una fascia già presente in uno dei giorni scelti.");
  const nuove = giorni.map((giornoSettimana, i) => ({
    id: `n${s.contatore + 1 + i}`,
    risorsaId,
    giornoSettimana,
    dalle,
    alle,
  }));
  return {
    ok: true,
    stato: { ...s, contatore: s.contatore + nuove.length, orari: [...s.orari, ...nuove] },
  };
}

export function aggiungiChiusura(
  s: Stato,
  c: { risorsaId: string | null; dal: string; al: string; dalle: string; alle: string; motivo: string },
  adesso: Date,
): Salvataggio {
  const no = (errore: string) => ({ ok: false as const, errore });
  const al = c.al || c.dal;
  if (!validaGiorno(c.dal) || !validaGiorno(al)) return no("Scegli le date.");
  const inizio = romaInUtc(c.dal, c.dalle || "00:00");
  const fine = c.alle ? romaInUtc(al, c.alle) : romaInUtc(aggiungiGiorni(al, 1), "00:00");
  if (!inizio || !fine) return no("Quell'ora non esiste per il cambio dell'ora legale.");
  if (fine <= inizio) return no("La fine deve essere dopo l'inizio.");
  if (fine <= adesso) return no("Il periodo è già passato.");
  return {
    ok: true,
    stato: {
      ...s,
      contatore: s.contatore + 1,
      chiusure: [
        ...s.chiusure,
        { id: nuovoId(s), risorsaId: c.risorsaId, inizio, fine, motivo: c.motivo.trim() },
      ],
    },
  };
}

/** Prenotazioni confermate che cadono dentro una chiusura (da avvisare). */
export const prenotazioniNelPeriodo = (s: Stato, c: Chiusura) =>
  s.prenotazioni
    .filter(
      (p) =>
        (p.stato === "confermata" || p.stato === "in_attesa") &&
        sovrapposti(p, c) &&
        (!c.risorsaId ||
          p.risorse.includes(c.risorsaId) ||
          s.date.find((d) => d.id === p.dataId)?.risorse.includes(c.risorsaId)),
    )
    .sort((a, b) => a.inizio.getTime() - b.inizio.getTime());

export const apertoIl = (s: Stato, giorno: string) =>
  s.orari.some((o) => o.risorsaId === null && o.giornoSettimana === giornoSettimana(giorno));

/** I giorni di apertura tra i prossimi `quanti`. */
export const giorniAperti = (s: Stato, adesso: Date, quanti = 14) =>
  Array.from({ length: quanti }, (_, i) => aggiungiGiorni(oggiRoma(adesso), i)).filter((g) =>
    apertoIl(s, g),
  );

export function statoIniziale(adesso: Date): Stato {
  const risorsa = (id: string, tipoId: string, nome: string) => ({ id, tipoId, nome, attiva: true });
  const serve = (...tipi: string[]) =>
    tipi.map((tipoId) => ({ tipoId, quantita: 1, per: "sessione" as const }));
  const servizio = (
    id: string,
    nome: string,
    durataMinuti: number,
    euro: number,
    requisiti: Requisito[],
    capienzaMax = 1,
  ): Servizio => ({
    id,
    nome,
    durataMinuti,
    bufferMinuti: 0,
    anticipoMinimoMinuti: 0,
    capienzaMax,
    prezzoCentesimi: euro * 100,
    attivo: true,
    passoMinuti: null,
    requisiti,
    ammesse: [],
  });

  let s: Stato = {
    attivita: {
      slug: "demo",
      nome: "Studio Chioma",
      indirizzo: "Via del Corso 8",
      telefono: "011 000 0001",
      logoUrl: null,
      preavvisoOre: 2,
      confermaManuale: false,
    },
    tipi: [
      { id: "operatore", nomeSingolare: "Operatore", nomePlurale: "Operatori" },
      { id: "poltrona", nomeSingolare: "Poltrona", nomePlurale: "Poltrone" },
    ],
    risorse: [
      risorsa("sara", "operatore", "Sara"),
      risorsa("davide", "operatore", "Davide"),
      risorsa("p1", "poltrona", "Poltrona 1"),
      risorsa("p2", "poltrona", "Poltrona 2"),
    ],
    servizi: [
      servizio("taglio", "Taglio", 30, 22, serve("operatore", "poltrona")),
      servizio("piega", "Piega", 30, 18, serve("operatore", "poltrona")),
      servizio("colore", "Colore", 90, 55, serve("operatore", "poltrona")),
      servizio("corso", "Corso di piega", 60, 30, serve("operatore"), 6),
    ],
    orari: [1, 2, 3, 4, 5, 6].flatMap((g) => [
      { id: `m${g}`, risorsaId: null, giornoSettimana: g, dalle: "09:00", alle: "13:00" },
      { id: `p${g}`, risorsaId: null, giornoSettimana: g, dalle: "15:00", alle: "19:00" },
    ]),
    chiusure: [],
    date: [],
    prenotazioni: [],
    note: { [chiavePersona("Elena Fontana", "3330000011")]: "Colore 6.3, come l'ultima volta." },
    collaboratori: [{ id: "c1", email: "sara@example.com", invitato: false }],
    contatore: 100,
  };

  const [primo, secondo, terzo] = giorniAperti(s, adesso);
  // per riempire l'agenda si prenota come se fosse l'alba del primo giorno
  const alba = romaInUtc(primo, "00:00")!;
  s = creaSessioni(s, { servizioId: "corso", giorno: secondo, ora: "17:00", settimane: 3 }, alba).stato;

  const agenda: [string, string, string, string, string?][] = [
    [primo, "09:00", "taglio", "Marta Sala"],
    [primo, "10:30", "colore", "Elena Fontana", "Colore come l'ultima volta"],
    [primo, "11:30", "piega", "Giulia Riva"],
    [primo, "16:00", "taglio", "Giorgio Villa"],
    [primo, "16:30", "colore", "Chiara Neri"],
    [secondo, "10:00", "taglio", "Paolo Greco"],
    [secondo, "15:30", "piega", "Anna Bianchi"],
    [terzo, "09:00", "colore", "Luca Ferri"],
  ];
  agenda.forEach(([giorno, ora, servizioId, nome, note], i) => {
    const cliente = { nome, telefono: `333 000 00${10 + i}`, email: "", note: note ?? "" };
    // un po' per uno: la seconda postazione compare in agenda
    const preferite = i % 2 ? ["davide", "p2"] : [];
    const inizio = romaInUtc(giorno, ora)!;
    const esito = prenota(s, { servizioId, inizio, cliente, preferite }, alba);
    if (esito.ok) s = esito.stato;
  });
  const corso = s.date[0];
  ["Sofia Greco", "Marco Testa"].forEach((nome, i) => {
    const cliente = { nome, telefono: `333 000 00${30 + i}`, email: "", note: "" };
    const esito = prenotaGruppo(s, { dataId: corso.id, partecipanti: 1, cliente }, alba);
    if (esito.ok) s = esito.stato;
  });
  return s;
}
