import { describe, expect, it } from "vitest";
import { contentCount, gospelIdsOf, insertDefaultSlot, missingDefaults, slotFilled } from "@/lib/massContent";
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

describe("Acrescentar momento padrão que falta (missa antiga)", () => {
  const defaults = [
    { moment: "entrada" as const, label: "Entrada" },
    { moment: "aclamacao" as const, label: "Aclamação" },
    { moment: "evangelho" as const, label: "Evangelho" },
    { moment: "preces" as const, label: "Preces" },
  ];
  const s = (id: string, moment: MassSlot["moment"]): MassSlot => ({ id, moment, label: id, items: [] });

  it("lista o que falta e põe o Evangelho logo depois da Aclamação, mesmo com momentos extras e reordenados", () => {
    const slots = [s("p", "preces"), s("e", "entrada"), s("a", "aclamacao"), s("x", "extra")];
    expect(missingDefaults(slots, defaults).map((d) => d.moment)).toEqual(["evangelho"]);
    const out = insertDefaultSlot(slots, s("ev", "evangelho"), defaults);
    expect(out.map((x) => x.id)).toEqual(["p", "e", "a", "ev", "x"]);
  });

  it("sem nenhum momento anterior, entra no começo", () => {
    expect(insertDefaultSlot([s("p", "preces")], s("e", "entrada"), defaults).map((x) => x.id)).toEqual(["e", "p"]);
  });
});
