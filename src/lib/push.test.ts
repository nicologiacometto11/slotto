import { describe, expect, it } from "vitest";
import { iscrizioneValida } from "./push";

const p256dh = "B".repeat(87);
const auth = "a".repeat(22);
const con = (endpoint: unknown, altro = {}) =>
  iscrizioneValida({ endpoint, p256dh, auth, ...altro });

describe("telefoni da avvisare", () => {
  it("accetta i servizi di notifica di Apple, Google, Mozilla e Microsoft", () => {
    for (const endpoint of [
      "https://web.push.apple.com/QOabc",
      "https://fcm.googleapis.com/fcm/send/abc:def",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ])
      expect(con(endpoint)).toEqual({ endpoint, p256dh, auth });
  });

  it("rifiuta gli altri indirizzi: il server non chiama chi vuole il browser", () => {
    for (const endpoint of [
      "http://web.push.apple.com/abc",
      "https://example.com/abc",
      "https://localhost/abc",
      "https://web.push.apple.com.example.com/abc",
      "https://finto-fcm.googleapis.com/abc",
      "https://web.push.apple.com:8443/abc",
      "https://nome@web.push.apple.com/abc",
      "non un indirizzo",
      `https://web.push.apple.com/${"a".repeat(2000)}`,
      42,
    ])
      expect(con(endpoint)).toBeNull();
  });

  it("rifiuta chiavi mancanti o strane", () => {
    const endpoint = "https://web.push.apple.com/abc";
    expect(con(endpoint, { p256dh: "corta" })).toBeNull();
    expect(con(endpoint, { auth: "spazi non ammessi nella chiave" })).toBeNull();
    expect(iscrizioneValida(null)).toBeNull();
    expect(iscrizioneValida("testo")).toBeNull();
  });
});
