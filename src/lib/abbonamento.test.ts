import { describe, expect, it } from "vitest";
import { slugDaNome, slugValido, statoAbbonamento } from "./abbonamento";

const adesso = new Date("2027-01-10T12:00:00Z");
const ieri = new Date("2027-01-09T12:00:00Z");
const domani = new Date("2027-01-11T12:00:00Z");
const dopo = new Date("2027-02-11T12:00:00Z");

describe("stato dell'abbonamento", () => {
  it("è in prova finché la prova non scade", () => {
    expect(statoAbbonamento({ provaFinoAl: domani, abbonamentoFinoAl: null }, adesso)).toEqual({
      tipo: "prova",
      attivo: true,
      fino: domani,
    });
  });

  it("l'abbonamento pagato prevale sulla prova", () => {
    expect(
      statoAbbonamento({ provaFinoAl: domani, abbonamentoFinoAl: dopo }, adesso),
    ).toMatchObject({ tipo: "abbonamento", fino: dopo });
  });

  it("scade quando sono passati entrambi, anche all'istante esatto", () => {
    for (const abbonamentoFinoAl of [null, ieri, adesso])
      expect(statoAbbonamento({ provaFinoAl: ieri, abbonamentoFinoAl }, adesso)).toMatchObject({
        tipo: "scaduto",
        attivo: false,
      });
  });
});

describe("indirizzo della pagina", () => {
  it("si ricava dal nome", () => {
    expect(slugDaNome("  La Dea Ranch! ")).toBe("la-dea-ranch");
    expect(slugDaNome("Città del Caffè & Co.")).toBe("citta-del-caffe-co");
    expect(slugDaNome("x".repeat(60))).toHaveLength(40);
  });

  it("accetta solo minuscole, numeri e trattini, e non le pagine di Slotto", () => {
    expect(slugValido("maneggio-rossi-2")).toBe(true);
    for (const s of ["ab", "Rossi", "a--b", "-abc", "abc-", "a b c", "x".repeat(41)])
      expect(slugValido(s)).toBe(false);
    for (const s of ["accedi", "agenda", "interno", "stato", "registrati", "abbonamenti", "api", "nuova", "prenotazione", "invito", "password", "privacy", "cookie", "trattamento-dati", "demo"])
      expect(slugValido(s)).toBe(false);
  });
});
