import { describe, expect, it } from "vitest";
import { controllaLogo, MAX_LOGO, percorsoLogo } from "./dati";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

describe("logo", () => {
  it("riconosce PNG e JPG dal contenuto, non dal nome", () => {
    expect(controllaLogo(png)).toEqual({ ok: true, tipo: "image/png", estensione: "png" });
    expect(controllaLogo(jpg)).toEqual({ ok: true, tipo: "image/jpeg", estensione: "jpg" });
    const svg = new TextEncoder().encode("<svg onload='x()'></svg>");
    expect(controllaLogo(svg)).toMatchObject({ ok: false });
  });

  it("rifiuta file vuoti o oltre 2 MB", () => {
    expect(controllaLogo(new Uint8Array())).toMatchObject({ ok: false });
    const grande = new Uint8Array(MAX_LOGO + 1);
    grande.set(png);
    expect(controllaLogo(grande)).toMatchObject({ ok: false });
  });

  it("ricava il percorso solo dagli indirizzi del proprio archivio", () => {
    const base = "https://x.supabase.co";
    const url = `${base}/storage/v1/object/public/loghi/abc/1.png`;
    expect(percorsoLogo(url, base)).toBe("abc/1.png");
    expect(percorsoLogo("https://altro.it/loghi/abc/1.png", base)).toBeNull();
    expect(percorsoLogo(null, base)).toBeNull();
  });
});
