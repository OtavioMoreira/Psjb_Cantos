import { describe, expect, it } from "vitest";
import { formatTime, massListRows } from "@/lib/massListPdf";
import type { Mass, Song } from "@/lib/types";

const song = (id: number, number: number | null, title: string, key: string | null) => ({ id, number, title, key }) as Song;

describe("Lista de cantos (PDF para o WhatsApp)", () => {
  const byId = new Map([song(1, 3, "Alegrai-vos no Senhor", "F"), song(2, null, "Salmo Lc 1,46", null), song(3, 207, "Vem, ó Senhor", "C"), song(4, 234, "Caminhando vai", "G")].map((s) => [s.id, s]));
  const slots: Mass["slots"] = [
    { id: "a", moment: "entrada", label: "Entrada", items: [{ songId: 1, transpose: 2, note: " Capotraste na 1ª casa " }] },
    { id: "b", moment: "gloria", label: "Glória", items: [] },
    { id: "c", moment: "salmo", label: "Salmo", items: [{ songId: 2, transpose: 0 }] },
    { id: "d", moment: "comunhao", label: "Comunhão", items: [{ songId: 3, transpose: 0 }, { songId: 4, transpose: 0 }, { songId: 99, transpose: 0 }] },
  ];

  it("pula momentos vazios, mostra o momento só no 1º canto e o tom desta missa", () => {
    expect(massListRows({ slots }, byId)).toEqual([
      { moment: "Entrada", number: "Nº 003", title: "Alegrai-vos no Senhor", key: "Sol (G)", note: "Capotraste na 1ª casa" },
      { moment: "Salmo", number: null, title: "Salmo Lc 1,46", key: null },
      { moment: "Comunhão", number: "Nº 207", title: "Vem, ó Senhor", key: "Dó (C)" },
      { moment: "", number: "Nº 234", title: "Caminhando vai", key: "Sol (G)" },
    ]);
  });

  it("horário como no site", () => {
    expect(formatTime("18:00")).toBe("18h");
    expect(formatTime("09:30")).toBe("09h30");
    expect(formatTime(null)).toBe("");
  });
});
