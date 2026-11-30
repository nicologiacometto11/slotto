import { describe, expect, it } from "vitest";
import {
  aggiungiGiorni,
  giornoSettimana,
  lunedi,
  oggiRoma,
  oraRoma,
  romaInUtc,
  validaGiorno,
} from "./tempo";

const iso = (d: Date | null) => d?.toISOString() ?? null;

describe("fuso Europe/Rome", () => {
  it("converte con l'ora solare (+1) e legale (+2)", () => {
    expect(iso(romaInUtc("2027-01-12", "09:00"))).toBe("2027-01-12T08:00:00.000Z");
    expect(iso(romaInUtc("2027-07-13", "09:00:00"))).toBe("2027-07-13T07:00:00.000Z");
  });

  it("gestisce i giorni del cambio ora", () => {
    expect(iso(romaInUtc("2027-03-28", "09:00"))).toBe("2027-03-28T07:00:00.000Z");
    expect(iso(romaInUtc("2027-10-31", "09:00"))).toBe("2027-10-31T08:00:00.000Z");
    // le 02:30 del 28 marzo non esistono
    expect(romaInUtc("2027-03-28", "02:30")).toBeNull();
    // le 02:30 del 31 ottobre esistono due volte: vale la prima
    expect(iso(romaInUtc("2027-10-31", "02:30"))).toBe("2027-10-31T00:30:00.000Z");
  });

  it("accetta le 24:00 come fine giornata", () => {
    expect(iso(romaInUtc("2027-01-12", "24:00"))).toBe("2027-01-12T23:00:00.000Z");
  });

  it("mostra ora e giorno italiani", () => {
    expect(oraRoma(new Date("2027-07-13T07:30:00Z"))).toBe("09:30");
    expect(oggiRoma(new Date("2027-07-13T22:30:00Z"))).toBe("2027-07-14");
  });

  it("numera i giorni da lunedì = 1 e scarta date inesistenti", () => {
    expect(giornoSettimana("2027-01-11")).toBe(1);
    expect(giornoSettimana("2027-01-17")).toBe(7);
    expect(validaGiorno("2027-02-28")).toBe(true);
    expect(validaGiorno("2027-02-30")).toBe(false);
    expect(validaGiorno("domani")).toBe(false);
  });
});

describe("calendario", () => {
  it("aggiunge giorni e trova il lunedì della settimana", () => {
    expect(aggiungiGiorni("2026-12-31", 1)).toBe("2027-01-01");
    expect(aggiungiGiorni("2027-03-01", -1)).toBe("2027-02-28");
    expect(lunedi("2027-01-11")).toBe("2027-01-11");
    expect(lunedi("2027-01-17")).toBe("2027-01-11");
  });
});
