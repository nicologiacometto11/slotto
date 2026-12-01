import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { slugValido } from "./abbonamento";

describe("pagine che non si possono mettere in un riquadro", () => {
  it("sono parole che nessuna attività può usare come indirizzo", () => {
    const config = readFileSync("next.config.ts", "utf8");
    const parole = config.match(/PAGINE_SLOTTO =\s+"([^"]+)"/)![1].split("|");
    expect(parole.length).toBeGreaterThan(10);
    for (const parola of parole) expect(slugValido(parola), parola).toBe(false);
  });
});
