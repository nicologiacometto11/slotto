import { describe, expect, it } from "vitest";
import { cerca, chiavePersona, pulisciNota, raggruppa, type RigaCliente } from "./clienti";

const riga = (id: string, nome: string, telefono: string, altro: Partial<RigaCliente> = {}) => ({
  id,
  nome,
  telefono,
  email: null,
  notaPrivata: null,
  creatoIl: new Date(`2027-01-0${id}T10:00:00Z`),
  ...altro,
});

describe("stessa persona", () => {
  it("maiuscole, spazi e prefisso non contano", () => {
    expect(chiavePersona("Mario  Rossi ", "+393331112222")).toBe(chiavePersona("mario rossi", "3331112222"));
  });

  it("due nomi sullo stesso numero restano separati (genitore e figli)", () => {
    const p = raggruppa([riga("1", "Anna Verdi", "3330000000"), riga("2", "Luca Verdi", "3330000000")]);
    expect(p.map((x) => x.nome)).toEqual(["Anna Verdi", "Luca Verdi"]);
  });

  it("unisce le righe: dati recenti, tutte le email, la nota che c'è", () => {
    const [p, ...altri] = raggruppa([
      riga("1", "mario rossi", "3331112222", { email: "vecchia@example.com", notaPrivata: "Preferisce la mattina" }),
      riga("2", "Mario Rossi", "+393331112222", { email: "nuova@example.com" }),
    ]);
    expect(altri).toEqual([]);
    expect(p).toMatchObject({ id: "2", nome: "Mario Rossi", telefono: "+393331112222", nota: "Preferisce la mattina" });
    expect(p.email).toEqual(["nuova@example.com", "vecchia@example.com"]);
    expect([...p.ids].sort()).toEqual(["1", "2"]);
  });
});

describe("ricerca", () => {
  const persone = raggruppa([riga("1", "Niccolò D'Amico", "3331112222"), riga("2", "Anna Verdi", "3459998888")]);
  const nomi = (t: string) => cerca(persone, t).map((p) => p.nome);

  it("trova per pezzi di nome, anche senza accenti e in disordine", () => {
    expect(nomi("niccolo")).toEqual(["Niccolò D'Amico"]);
    expect(nomi("amico nic")).toEqual(["Niccolò D'Amico"]);
    expect(nomi("  ")).toHaveLength(2);
    expect(nomi("zzz")).toEqual([]);
  });

  it("trova per cifre del telefono, anche scritte con spazi", () => {
    expect(nomi("999 88")).toEqual(["Anna Verdi"]);
    expect(nomi("333")).toEqual(["Niccolò D'Amico"]);
  });
});

describe("nota", () => {
  it("si ripulisce, vuota si toglie, troppo lunga si rifiuta", () => {
    expect(pulisciNota("  Colore 6.3\r\ncome sempre  ")).toEqual({ nota: "Colore 6.3\ncome sempre" });
    expect(pulisciNota("   ")).toEqual({ nota: null });
    expect(pulisciNota("x".repeat(1001))).toBeNull();
  });
});
