import { describe, expect, it } from "vitest";
import { csv } from "./csv";

const righe = (v: unknown) => csv(["a"], [[v]]).split("\r\n")[1];

describe("csv", () => {
  it("usa il punto e virgola e il segno iniziale per Excel", () => {
    expect(csv(["nome", "note"], [["Anna", null]])).toBe("﻿nome;note\r\nAnna;\r\n");
  });

  it("protegge separatori, virgolette e a capo", () => {
    expect(righe('lei dice "sì"; poi\nva')).toBe('"lei dice ""sì""; poi\nva"');
  });

  it("non lascia partire formule scritte da chi prenota", () => {
    expect(righe("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(righe("+1+1")).toBe("'+1+1");
  });

  it("tiene i telefoni come testo", () => {
    expect(righe("0110000000")).toBe('"\t0110000000"');
    expect(righe("+393330000000")).toBe('"\t+393330000000"');
  });
});
