// Il file dell'app sul telefono, eseguito con un telefono finto.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGINE = "https://slotto.eu";

function telefono(finestre: string[] = []) {
  const ascolti: Record<string, (e: unknown) => void> = {};
  const aperte = finestre.map((url) => ({
    url,
    focus: vi.fn(async () => {}),
    navigate: vi.fn(async () => true),
  }));
  const self = {
    location: { origin: ORIGINE },
    addEventListener: (nome: string, fn: (e: unknown) => void) => (ascolti[nome] = fn),
    registration: { showNotification: vi.fn(async () => {}) },
    clients: { matchAll: async () => aperte, openWindow: vi.fn(async () => {}) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  const manda = async (nome: string, evento: object) => {
    let attesa: unknown;
    ascolti[nome]({ ...evento, waitUntil: (p: unknown) => (attesa = p) });
    await attesa;
  };
  const tocca = (url?: string) =>
    manda("notificationclick", { notification: { close: () => {}, data: { url } } });
  return { self, aperte, manda, tocca };
}

describe("notifiche nell'app", () => {
  it("mostra titolo e testo ricevuti", async () => {
    const t = telefono();
    const m = { id: "n1", titolo: "Disdetta", testo: "Mario Rossi", url: "/agenda/x" };
    await t.manda("push", { data: { json: () => m } });
    expect(t.self.registration.showNotification).toHaveBeenCalledWith(
      "Disdetta",
      expect.objectContaining({ body: "Mario Rossi", tag: "n1", data: { url: "/agenda/x" } }),
    );
  });

  it("mostra qualcosa anche se il contenuto è illeggibile", async () => {
    const t = telefono();
    await t.manda("push", { data: null });
    expect(t.self.registration.showNotification).toHaveBeenCalledWith("Slotto", expect.anything());
  });

  it("toccandola porta al giorno nell'agenda già aperta", async () => {
    const t = telefono([`${ORIGINE}/salone`, `${ORIGINE}/agenda/x`]);
    await t.tocca("/agenda/x?giorno=2027-01-12");
    expect(t.aperte[0].navigate).not.toHaveBeenCalled();
    expect(t.aperte[1].navigate).toHaveBeenCalledWith(`${ORIGINE}/agenda/x?giorno=2027-01-12`);
    expect(t.self.clients.openWindow).not.toHaveBeenCalled();
  });

  it("senza agenda aperta ne apre una, mai fuori da Slotto", async () => {
    const t = telefono();
    await t.tocca("/agenda/x");
    await t.tocca("https://example.com/truffa");
    expect(t.self.clients.openWindow.mock.calls).toEqual([
      [`${ORIGINE}/agenda/x`],
      [`${ORIGINE}/agenda`],
    ]);
  });
});
