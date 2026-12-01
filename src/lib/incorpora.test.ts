import { describe, expect, it } from "vitest";
import { codicePulsante, codiceRiquadro } from "./incorpora";

const INDIRIZZO = "https://slotto.eu/studio-chioma";

describe("codice per il sito", () => {
  it("il pulsante porta alla pagina dell'attività", () => {
    expect(codicePulsante(INDIRIZZO)).toContain(`href="${INDIRIZZO}"`);
  });

  it("il riquadro carica la pagina e lo script dallo stesso sito", () => {
    const codice = codiceRiquadro(INDIRIZZO, "Studio Chioma");
    expect(codice).toContain(`src="${INDIRIZZO}"`);
    expect(codice).toContain('src="https://slotto.eu/riquadro.js"');
  });

  it("il nome dell'attività non può rompere il codice", () => {
    const codice = codiceRiquadro(INDIRIZZO, '"><script>alert(1)</script>');
    expect(codice).not.toContain("<script>alert");
    expect(codice).toContain("&quot;&gt;&lt;script&gt;");
  });
});
