import { describe, expect, it } from "vitest";
import { isVisibleIn, placePopover } from "../src/lib/popoverPosition";

const box = (left: number, top: number, w = 20, h = 20) => ({ left, top, right: left + w, bottom: top + h });
const card = { width: 220, height: 280 };
const phone = { width: 390, height: 844 };

describe("posição do cartão do acorde", () => {
  it("fica acima do acorde quando cabe", () => {
    expect(placePopover(box(185, 500), card, phone)).toEqual({ left: 85, top: 212, maxHeight: undefined });
  });

  it("vai para baixo perto do topo da tela", () => {
    expect(placePopover(box(185, 100), card, phone).top).toBe(128);
  });

  it("não sai pelas laterais", () => {
    expect(placePopover(box(2, 500), card, phone).left).toBe(8);
    expect(placePopover(box(380, 500), card, phone).left).toBe(390 - 220 - 8);
  });

  it("celular deitado: sem espaço acima nem abaixo, vai para o lado", () => {
    const p = placePopover(box(100, 170), card, { width: 800, height: 360 });
    expect(p.left).toBe(128);
    expect(p.top).toBeGreaterThanOrEqual(8);
    expect(p.top + 280).toBeLessThanOrEqual(352);
  });

  it("sem espaço em lugar nenhum, fica inteiro na tela", () => {
    const p = placePopover(box(170, 170), card, { width: 360, height: 360 });
    expect(p.top).toBeGreaterThanOrEqual(8);
    expect(p.top + 280).toBeLessThanOrEqual(352);
  });

  it("mais alto que a tela: encosta no topo e rola", () => {
    const p = placePopover(box(170, 100), card, { width: 360, height: 250 });
    expect(p).toMatchObject({ top: 8, maxHeight: 234 });
  });
});

describe("acorde visível", () => {
  it("some quando sai do container com rolagem", () => {
    const view = box(0, 0, 390, 844);
    const modal = box(0, 200, 390, 400);
    expect(isVisibleIn(box(10, 300), [view, modal])).toBe(true);
    expect(isVisibleIn(box(10, 650), [view, modal])).toBe(false);
    expect(isVisibleIn(box(10, -30), [view])).toBe(false);
  });
});
