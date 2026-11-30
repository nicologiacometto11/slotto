import { describe, expect, it } from "vitest";
import { operazionePermessa, ritornoValido } from "./permessi";

describe("permessi", () => {
  it("il titolare può tutto; il collaboratore solo le chiusure", () => {
    for (const op of ["nuovo-servizio", "nuova-fascia", "nuova-chiusura", "preavviso"])
      expect(operazionePermessa("titolare", op)).toBe(true);
    for (const op of ["nuova-chiusura", "elimina-chiusura"])
      expect(operazionePermessa("staff", op)).toBe(true);
    for (const op of ["nuovo-servizio", "nuova-fascia", "elimina-fascia", "preavviso", "nuovo-tipo", "boh"])
      expect(operazionePermessa("staff", op)).toBe(false);
  });

  it("dopo l'accesso si torna solo a un invito, mai a siti esterni", () => {
    expect(ritornoValido("/invito/Ab_c-123")).toBe("/invito/Ab_c-123");
    for (const r of ["https://male.it", "//male.it", "/invito/../agenda", "/invito/a?x=1", "", null])
      expect(ritornoValido(r)).toBeNull();
  });
});
