import { describe, expect, it } from "vitest";
import { AUTO_SCROLL_BASE_SECONDS, AUTO_SCROLL_DEFAULT, autoScrollSpeed, clampScrollLevel } from "@/lib/autoScroll";

describe("rolagem automática", () => {
  it("no padrão, a letra inteira passa no tempo base", () => {
    expect(autoScrollSpeed(1500, AUTO_SCROLL_DEFAULT) * AUTO_SCROLL_BASE_SECONDS).toBeCloseTo(1500);
  });
  it("letra mais longa (ex.: com cifra) desce mais rápido", () => {
    expect(autoScrollSpeed(2000, 5)).toBeGreaterThan(autoScrollSpeed(800, 5));
  });
  it("níveis mais altos são mais rápidos", () => {
    for (let l = 1; l < 9; l++) expect(autoScrollSpeed(1000, l + 1)).toBeGreaterThan(autoScrollSpeed(1000, l));
  });
  it("sem rolagem, velocidade zero", () => {
    expect(autoScrollSpeed(0, 5)).toBe(0);
  });
  it("nível inválido ou fora da faixa vira o padrão ou o limite", () => {
    expect(clampScrollLevel(undefined)).toBe(AUTO_SCROLL_DEFAULT);
    expect(clampScrollLevel(0)).toBe(1);
    expect(clampScrollLevel(42)).toBe(9);
  });
});
