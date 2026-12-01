import { describe, expect, it } from "vitest";
import {
  aggiungiChiusura,
  aggiungiFascia,
  annulla,
  annullaSessione,
  creaSessioni,
  modificabile,
  orariLiberi,
  prenota,
  notaDi,
  persone,
  prenotaGruppo,
  salvaNota,
  prenotazioniNelPeriodo,
  richieste,
  rispondi,
  sessioni,
  sposta,
  spostaDaAttivita,
  statoIniziale,
  type Stato,
} from "./demo";
import { aggiungiGiorni, oraRoma, oggiRoma, romaInUtc } from "./tempo";

// lunedì mattina presto
const ADESSO = romaInUtc("2030-01-14", "07:00")!;
const DOMANI = "2030-01-15";
const CLIENTE = { nome: "Mario Rossi", telefono: "333 111 2222", email: "", note: "" };
const ore = (s: Stato, servizio: string, giorno = DOMANI) =>
  orariLiberi(s, servizio, giorno, ADESSO).map((x) => oraRoma(x.inizio));
const alle = (ora: string, giorno = DOMANI) => romaInUtc(giorno, ora)!;
const futura = (s: Stato) => sessioni(s, ADESSO, alle("00:00", "2030-03-01"))[0];

function prenotato(s: Stato, ora: string, preferite: string[] = []) {
  const esito = prenota(s, { servizioId: "taglio", inizio: alle(ora), cliente: CLIENTE, preferite }, ADESSO);
  if (!esito.ok) throw new Error("non prenotata");
  return esito;
}

describe("demo", () => {
  it("parte con un'agenda piena di oggi e una data di gruppo con posti", () => {
    const s = statoIniziale(ADESSO);
    expect(s.prenotazioni.some((p) => oggiRoma(p.inizio) === "2030-01-14")).toBe(true);
    expect(futura(s).posti).toBeGreaterThan(0);
    expect(futura(s).iscritti).toBeGreaterThan(0);
  });

  it("di domenica l'agenda comincia dal lunedì", () => {
    const s = statoIniziale(romaInUtc("2030-01-13", "10:00")!);
    expect(s.prenotazioni.some((p) => oggiRoma(p.inizio) === "2030-01-14")).toBe(true);
    expect(s.prenotazioni.every((p) => oggiRoma(p.inizio) !== "2030-01-13")).toBe(true);
  });

  it("chi prenota occupa operatore e poltrona: finiti quelli l'orario sparisce", () => {
    let s = statoIniziale(ADESSO);
    expect(ore(s, "taglio")).toContain("12:00");
    s = prenotato(s, "12:00").stato;
    s = prenotato(s, "12:00").stato;
    expect(ore(s, "taglio")).not.toContain("12:00");
    const terza = prenota(s, { servizioId: "taglio", inizio: alle("12:00"), cliente: CLIENTE }, ADESSO);
    expect(terza).toEqual({ ok: false, motivo: "occupato" });
  });

  it("rispetta l'operatore scelto a mano", () => {
    const { stato, id } = prenotato(statoIniziale(ADESSO), "12:00", ["davide"]);
    expect(stato.prenotazioni.find((p) => p.id === id)!.risorse).toContain("davide");
  });

  it("controlla i dati del cliente come l'app vera", () => {
    const esito = prenota(
      statoIniziale(ADESSO),
      { servizioId: "taglio", inizio: alle("12:00"), cliente: { ...CLIENTE, telefono: "abc" } },
      ADESSO,
    );
    expect(esito).toMatchObject({ ok: false, motivo: "dati", errori: { telefono: expect.any(String) } });
  });

  it("disdetta e spostamento liberano il vecchio orario", () => {
    const primo = prenotato(statoIniziale(ADESSO), "12:00", ["sara"]);
    const id = primo.id;
    let s = primo.stato;
    const spostata = sposta(s, id, { inizio: alle("12:30") }, ADESSO)!;
    expect(spostata.prenotazioni.find((p) => p.id === id)!.spostataClienteIl).toEqual(ADESSO);
    s = annulla(spostata, id, ADESSO, true);
    expect(s.prenotazioni.find((p) => p.id === id)!.disdettaClienteIl).toEqual(ADESSO);
    expect(ore(s, "taglio")).toContain("12:30");
  });

  it("dall'agenda si sposta anche scegliendo con chi, e resta confermata", () => {
    const { stato: s, id } = prenotato(statoIniziale(ADESSO), "12:00", ["sara"]);
    const dopo = spostaDaAttivita(s, id, { inizio: alle("12:30") }, ADESSO, ["davide"])!;
    const p = dopo.prenotazioni.find((x) => x.id === id)!;
    expect(p).toMatchObject({ stato: "confermata", inizio: alle("12:30"), spostataClienteIl: undefined });
    expect(p.risorse).toContain("davide");
    expect(spostaDaAttivita(s, id, { inizio: alle("03:00") }, ADESSO)).toBeNull();
    expect(spostaDaAttivita(annulla(s, id, ADESSO), id, { inizio: alle("12:30") }, ADESSO)).toBeNull();
  });

  it("la nota privata segue la persona", () => {
    let s = prenotato(statoIniziale(ADESSO), "12:00").stato;
    const mario = () => persone(s).find((p) => p.nome === "Mario Rossi")!;
    expect(mario().nota).toBeNull();
    s = salvaNota(s, mario(), "  Preferisce Sara ");
    s = prenotato(s, "12:30").stato;
    expect(mario()).toMatchObject({ nota: "Preferisce Sara" });
    expect(mario().ids).toHaveLength(2);
    expect(notaDi(s, s.prenotazioni.at(-1)!)).toBe("Preferisce Sara");
    expect(salvaNota(s, mario(), "").note).not.toHaveProperty("mario rossi|331112222");
    expect(persone(salvaNota(s, mario(), "")).find((p) => p.nome === "Mario Rossi")!.nota).toBeNull();
  });

  it("si modifica solo entro il preavviso", () => {
    const { stato, id } = prenotato(statoIniziale(ADESSO), "12:00");
    const p = stato.prenotazioni.find((x) => x.id === id)!;
    expect(modificabile(stato, p, ADESSO)).toBe(true);
    expect(modificabile(stato, p, alle("11:00"))).toBe(false);
  });

  it("confermando a mano la richiesta resta in attesa finché non si risponde", () => {
    const base = statoIniziale(ADESSO);
    const manuale = { ...base, attivita: { ...base.attivita, confermaManuale: true } };
    const { stato: s, id } = prenotato(manuale, "12:00", ["sara"]);
    expect(richieste(s, ADESSO).map((p) => p.id)).toEqual([id]);
    expect(rispondi(s, id, true, ADESSO).prenotazioni.at(-1)!.stato).toBe("confermata");
    const no = rispondi(s, id, false, ADESSO);
    expect(no.prenotazioni.at(-1)).toMatchObject({ stato: "annullata", rifiutataIl: ADESSO });
    const accettata = rispondi(s, id, true, ADESSO);
    const spostata = sposta(accettata, id, { inizio: alle("12:30") }, ADESSO)!;
    expect(richieste(spostata, ADESSO)).toHaveLength(1);
  });

  it("le iscrizioni al gruppo consumano i posti e annullare la data le annulla", () => {
    let s = statoIniziale(ADESSO);
    const data = futura(s);
    const esito = prenotaGruppo(s, { dataId: data.id, partecipanti: data.posti, cliente: CLIENTE }, ADESSO);
    if (!esito.ok) throw new Error("non iscritta");
    s = esito.stato;
    expect(futura(s).posti).toBe(0);
    expect(prenotaGruppo(s, { dataId: data.id, partecipanti: 1, cliente: CLIENTE }, ADESSO).ok).toBe(false);
    s = annullaSessione(s, data.id, ADESSO);
    expect(futura(s).annullata).toBe(true);
    expect(s.prenotazioni.filter((p) => p.dataId === data.id).every((p) => p.stato === "annullata")).toBe(true);
  });

  it("programma date ripetute saltando quelle già in programma", () => {
    const s = statoIniziale(ADESSO);
    const serie = { servizioId: "corso", giorno: aggiungiGiorni(DOMANI, 3), ora: "09:00", settimane: 3 };
    const prima = creaSessioni(s, serie, ADESSO);
    expect(prima.create).toBe(3);
    expect(creaSessioni(prima.stato, serie, ADESSO)).toMatchObject({ create: 0 });
  });

  it("una chiusura toglie gli orari ed elenca chi va avvisato", () => {
    let { stato: s } = prenotato(statoIniziale(ADESSO), "12:00");
    const esito = aggiungiChiusura(s, { risorsaId: null, dal: DOMANI, al: "", dalle: "", alle: "", motivo: "Ferie" }, ADESSO);
    if (!esito.ok) throw new Error(esito.errore);
    s = esito.stato;
    expect(ore(s, "taglio")).toEqual([]);
    expect(prenotazioniNelPeriodo(s, s.chiusure[0]).map((p) => p.nome)).toContain("Mario Rossi");
  });

  it("rifiuta fasce sovrapposte", () => {
    const s = statoIniziale(ADESSO);
    expect(aggiungiFascia(s, null, [2], "10:00", "11:00").ok).toBe(false);
    expect(aggiungiFascia(s, null, [7], "10:00", "11:00").ok).toBe(true);
  });
});
