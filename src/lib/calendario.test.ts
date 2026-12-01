import { describe, expect, it } from "vitest";
import { type Evento, fileIcs, linkGoogle } from "./calendario";

const evento: Evento = {
  id: "abc-123",
  titolo: "Taglio - Studio Chioma",
  inizio: new Date("2027-01-12T09:00:00Z"),
  fine: new Date("2027-01-12T09:30:00Z"),
  luogo: "Via del Corso 8, Torino",
  descrizione: "Sposta o disdici:\nhttps://slotto.eu/prenotazione/abc",
};
const ADESSO = new Date("2027-01-01T10:20:30.456Z");
const righe = (e: Evento) => fileIcs(e, ADESSO).split("\r\n");
/** Rimette insieme le righe spezzate, come fa chi legge il file. */
const intero = (e: Evento) => fileIcs(e, ADESSO).replaceAll("\r\n ", "");

describe("file per il calendario", () => {
  it("contiene un solo evento con orari in UTC", () => {
    const r = righe(evento);
    expect(r[0]).toBe("BEGIN:VCALENDAR");
    expect(r).toContain("VERSION:2.0");
    expect(r).toContain("UID:abc-123@slotto.eu");
    expect(r).toContain("DTSTAMP:20270101T102030Z");
    expect(r).toContain("DTSTART:20270112T090000Z");
    expect(r).toContain("DTEND:20270112T093000Z");
    expect(r.filter((x) => x === "BEGIN:VEVENT")).toHaveLength(1);
    expect(r.at(-2)).toBe("END:VCALENDAR");
    expect(r.at(-1)).toBe("");
  });

  it("protegge virgole, punti e virgola, barre e a capo", () => {
    const testo = intero({ ...evento, titolo: "Taglio; piega, colore \\ x\r\nBEGIN:VEVENT" });
    expect(testo).toContain("SUMMARY:Taglio\\; piega\\, colore \\\\ x\\nBEGIN:VEVENT\r\n");
    expect(testo.split("\r\n").filter((x) => x === "BEGIN:VEVENT")).toHaveLength(1);
  });

  it("spezza le righe lunghe senza rompere lettere accentate ed emoji", () => {
    const titolo = "Lezione di equitazione però è così 🐴 ".repeat(8);
    const r = righe({ ...evento, titolo });
    for (const riga of r) expect(Buffer.byteLength(riga)).toBeLessThanOrEqual(75);
    expect(intero({ ...evento, titolo })).toContain(`SUMMARY:${titolo}\r\n`);
  });

  it("senza indirizzo non scrive il luogo", () => {
    expect(intero({ ...evento, luogo: null })).not.toContain("LOCATION");
  });

  it("il link di Google porta gli stessi dati", () => {
    const u = new URL(linkGoogle(evento));
    expect(u.origin).toBe("https://calendar.google.com");
    expect(u.searchParams.get("action")).toBe("TEMPLATE");
    expect(u.searchParams.get("text")).toBe(evento.titolo);
    expect(u.searchParams.get("dates")).toBe("20270112T090000Z/20270112T093000Z");
    expect(u.searchParams.get("location")).toBe(evento.luogo);
    expect(u.searchParams.get("details")).toBe(evento.descrizione);
  });
});
