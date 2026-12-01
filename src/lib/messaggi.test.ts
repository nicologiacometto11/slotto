import { describe, expect, it } from "vitest";
import {
  componi,
  componiNotifica,
  componiPassword,
  componiRegistrazione,
  type DatiMessaggio,
  mittente,
} from "./messaggi";

const dati: DatiMessaggio = {
  tipo: "conferma",
  destinatario: "cliente",
  attivita: { nome: "La Dea Ranch", indirizzo: "Via Roma 1", telefono: "011 123456", slug: "ladearanch" },
  servizio: "Lezione singola",
  inizio: new Date("2027-01-12T09:00:00Z"),
  partecipanti: 1,
  cliente: { nome: "Mario Rossi", telefono: "3331234567", note: "Preferisco Luna" },
  token: "abc",
  dalCliente: false,
  sito: "https://slotto.eu",
};

describe("testi delle email", () => {
  it("conferma al cliente: quando, dove e link personale", () => {
    const m = componi(dati);
    expect(m.oggetto).toBe("Prenotazione confermata - La Dea Ranch");
    for (const t of ["martedì 12 gennaio", "10:00", "Lezione singola", "Via Roma 1", "011 123456", "https://slotto.eu/prenotazione/abc"])
      expect(m.testo).toContain(t);
    expect(m.testo).not.toContain("3331234567");
  });

  it("promemoria, spostamento e annullamento hanno oggetti diversi", () => {
    expect(componi({ ...dati, tipo: "promemoria" }).oggetto).toMatch(/^Promemoria/);
    expect(componi({ ...dati, tipo: "spostamento" }).oggetto).toMatch(/spostata/);
    const dallAttivita = componi({ ...dati, tipo: "disdetta" });
    expect(dallAttivita.testo).toContain("La Dea Ranch ha annullato");
    expect(componi({ ...dati, tipo: "disdetta", dalCliente: true }).testo).toContain("Hai disdetto");
    // da annullata non c'è più niente da gestire
    expect(dallAttivita.testo).not.toContain("/prenotazione/abc");
  });

  it("nella conferma e nello spostamento si può salvare nel calendario", () => {
    for (const tipo of ["conferma", "spostamento"] as const) {
      const m = componi({ ...dati, tipo });
      expect(m.testo).toContain("https://slotto.eu/prenotazione/abc/calendario");
      expect(m.html).toContain("https://slotto.eu/prenotazione/abc/calendario?google");
    }
    for (const tipo of ["promemoria", "disdetta", "richiesta", "rifiuto"] as const)
      expect(componi({ ...dati, tipo }).testo).not.toContain("/calendario");
    expect(componi({ ...dati, destinatario: "attivita" }).testo).not.toContain("/calendario");
  });

  it("avviso all'attività: dati del cliente e link all'agenda, non quello personale", () => {
    const m = componi({ ...dati, destinatario: "attivita", partecipanti: 3 });
    expect(m.oggetto).toBe("Nuova prenotazione: Mario Rossi, mar 12 gen 10:00");
    for (const t of ["3331234567", "Preferisco Luna", "3 persone", "https://slotto.eu/agenda/ladearanch?giorno=2027-01-12"])
      expect(m.testo).toContain(t);
    expect(m.testo).not.toContain("/prenotazione/abc");
  });

  it("nell'HTML ciò che scrive il cliente resta testo", () => {
    const m = componi({
      ...dati,
      destinatario: "attivita",
      cliente: { ...dati.cliente, nome: "<img src=x>", note: '"><script>' },
    });
    expect(m.html).not.toContain("<img");
    expect(m.html).not.toContain("<script");
    expect(m.html).toContain("&lt;img");
  });

  it("il nome del mittente non può alterare l'indirizzo", () => {
    expect(mittente('Pippo" <altro@x.it>\r\nBcc: y', "info@slotto.eu")).toBe(
      '"Pippo altro@x.it Bcc: y tramite Slotto" <info@slotto.eu>',
    );
  });
});

describe("aspetto delle email", () => {
  it("ha testata, riquadro con i dati e un pulsante che porta al link", () => {
    const { html } = componi(dati);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("La Dea Ranch");
    expect(html).toContain("Prenotazione confermata");
    expect(html).toMatch(/<a href="https:\/\/slotto\.eu\/prenotazione\/abc"[^>]*>Sposta o disdici<\/a>/);
  });

  it("mostra il logo dell'attività solo se è un indirizzo sicuro", () => {
    const con = (logoUrl: string | null) =>
      componi({ ...dati, attivita: { ...dati.attivita, logoUrl } }).html;
    expect(con("https://x.supabase.co/logo.png")).toContain('src="https://x.supabase.co/logo.png"');
    expect(con(null)).not.toContain("<img");
    expect(con("javascript:alert(1)")).not.toContain("<img");
  });

  it("registrazione e password: testo diverso, link nel pulsante", () => {
    const nuovo = componiRegistrazione("https://slotto.eu/password/nuova?token=a&b=1");
    expect(nuovo.oggetto).toBe("Conferma la tua email");
    expect(nuovo.html).toContain("Conferma e scegli la password");
    expect(nuovo.html).toContain("token=a&amp;b=1");
    expect(nuovo.testo).toContain("token=a&b=1");
    expect(componiPassword("https://x").oggetto).toBe("Scegli una nuova password");
    expect(nuovo.html).toContain('src="https://slotto.eu/logo-slotto.png"');
  });
});

describe("notifica sul telefono", () => {
  const per = (altro: Partial<DatiMessaggio> = {}) =>
    componiNotifica({ ...dati, destinatario: "attivita", ...altro });

  it("dice cosa è successo, chi, cosa e quando, e apre quel giorno", () => {
    expect(per()).toEqual({
      titolo: "Nuova prenotazione",
      testo: "Mario Rossi · Lezione singola · mar 12 gen, 10:00",
      url: "/agenda/ladearanch?giorno=2027-01-12",
    });
  });

  it("cambia titolo con ciò che ha fatto il cliente", () => {
    expect(per({ tipo: "disdetta" }).titolo).toBe("Disdetta");
    expect(per({ tipo: "spostamento" }).titolo).toBe("Prenotazione spostata");
    expect(per({ tipo: "richiesta" }).titolo).toBe("Richiesta da confermare");
    expect(per({ tipo: "richiesta", spostata: true }).titolo).toBe("Spostamento da confermare");
  });

  it("dice quante persone, non telefono né note", () => {
    const { testo } = per({ partecipanti: 3 });
    expect(testo).toContain("3 persone");
    expect(testo).not.toContain("3331234567");
    expect(testo).not.toContain("Luna");
  });
});
