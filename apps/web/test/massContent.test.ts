import { describe, expect, it } from "vitest";
import { contentCount, gospelIdsOf, slotFilled } from "@/lib/massContent";
import type { MassSlot } from "@/lib/types";

const slots: MassSlot[] = [
  { id: "a", moment: "entrada", label: "Entrada", items: [{ songId: 1, transpose: 0 }, { songId: 2, transpose: 0 }] },
  { id: "e", moment: "evangelho", label: "Evangelho", items: [], gospelId: 9 },
  { id: "e2", moment: "evangelho", label: "Evangelho", items: [], gospelId: null },
  { id: "c", moment: "comunhao", label: "Comunhão", items: [] },
];

describe("Conteúdo da missa (cantos e folheto do Evangelho)", () => {
  it("o Evangelho conta como preenchido quando tem o folheto", () => {
    expect(slots.map(slotFilled)).toEqual([true, true, false, false]);
  });
  it("conta os cantos e os folhetos, sem repetir ids", () => {
    expect(contentCount({ slots })).toBe(3);
    expect(gospelIdsOf({ slots: [...slots, { ...slots[1], id: "x" }] })).toEqual([9]);
  });
});
