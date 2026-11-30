import { describe, expect, it } from "vitest";
import { controllaCliente } from "./prenotazione";

const buono = { nome: " Mario  Rossi ", telefono: "+39 333 123 4567", email: "", note: "" };

describe("dati del cliente", () => {
  it("ripulisce i dati validi; email e note sono facoltative", () => {
    expect(controllaCliente(buono)).toEqual({
      ok: true,
      cliente: { nome: "Mario Rossi", telefono: "+393331234567", email: null, note: null },
    });
  });

  it("accetta email e note", () => {
    const r = controllaCliente({ ...buono, email: " Mario@Esempio.it ", note: " preferisco Luna " });
    expect(r.ok && [r.cliente.email, r.cliente.note]).toEqual([
      "mario@esempio.it",
      "preferisco Luna",
    ]);
  });

  it.each([
    ["nome", ""],
    ["nome", "a"],
    ["nome", "x".repeat(81)],
    ["telefono", ""],
    ["telefono", "12345"],
    ["telefono", "333 abc 4567"],
    ["telefono", "1".repeat(16)],
    ["email", "mario@"],
    ["note", "x".repeat(501)],
  ])("rifiuta %s non valido: %j", (campo, valore) => {
    const r = controllaCliente({ ...buono, [campo]: valore });
    expect(r.ok ? [] : Object.keys(r.errori)).toEqual([campo]);
  });
});
