import { describe, expect, it } from "vitest";
import { isChordLine, lyricsOnly, parseSheet } from "@/lib/chords";
import { BOLD, ITALIC, UNDERLINE, parseInline, toggleMark } from "@/lib/inline";
import { toBlocks } from "@/lib/sheet";

const marksOf = (line: string) => {
  const { text, marks } = parseInline(line);
  return [...text].map((c, i) => `${c}${marks[i]}`).join("");
};

describe("Formatação da letra (**negrito**, *itálico*, __sublinhado__)", () => {
  it("tira os marcadores e guarda o estilo de cada letra", () => {
    expect(parseInline("a **b** *c* __d__").text).toBe("a b c d");
    expect(marksOf("a **b** *c* __d__")).toBe(`a0 0b${BOLD} 0c${ITALIC} 0d${UNDERLINE}`);
    expect(marksOf("***x***")).toBe(`x${BOLD | ITALIC}`);
  });

  it("marcador sem par ou de lista fica como está", () => {
    expect(parseInline("* Senhor, procurei fora de Ti").text).toBe("* Senhor, procurei fora de Ti");
    expect(parseInline("2 * 3 = **seis").text).toBe("2 * 3 = **seis");
    expect(parseInline("Complete: ______").text).toBe("Complete: ______");
  });

  it("refrão é a linha toda em negrito, mesmo em pedaços", () => {
    expect(parseSheet("   **Vem, Senhor**")[0]).toMatchObject({ text: "   Vem, Senhor", chorus: true });
    expect(parseSheet("**Vem,** **Senhor**")[0]).toMatchObject({ text: "Vem, Senhor", chorus: true });
    expect(parseSheet("Vem, **Senhor**")[0]).not.toHaveProperty("chorus");
  });

  it("os marcadores não contam na posição dos acordes", () => {
    const [pair] = toBlocks("     G\nVem, **Senhor** Jesus");
    expect(pair.type).toBe("pair");
    if (pair.type !== "pair") return;
    expect(pair.words.map((w) => w.text)).toEqual(["Vem, ", "Senhor ", "Jesus"]);
    expect(pair.words[1].chords).toEqual([{ at: 0, chord: "G" }]);
    expect(pair.words[1].marks).toEqual([1, 1, 1, 1, 1, 1, 0]);
  });

  it("a busca ignora a formatação", () => {
    expect(lyricsOnly("C\nVem, *Senhor* __Jesus__")).toBe("Vem, Senhor Jesus");
  });
});

describe("toggleMark (botões do editor)", () => {
  const t = (v: string, s: number, e: number, m: "**" | "*" | "__") => toggleMark(v, s, e, m, isChordLine);

  it("põe o marcador em volta da seleção e mantém a seleção no mesmo texto", () => {
    const r = t("Vem, Senhor", 5, 11, "**");
    expect(r.value).toBe("Vem, **Senhor**");
    expect(r.value.slice(r.start, r.end)).toBe("Senhor");
  });

  it("tira se já estiver formatado (selecionando com ou sem os marcadores)", () => {
    expect(t("Vem, **Senhor**", 7, 13, "**").value).toBe("Vem, Senhor");
    expect(t("Vem, **Senhor**", 5, 15, "**").value).toBe("Vem, Senhor");
    expect(t("*Vem*", 1, 4, "*").value).toBe("Vem");
    expect(t("***Vem***", 3, 6, "*").value).toBe("**Vem**");
    expect(t("***Vem***", 3, 6, "**").value).toBe("*Vem*");
  });

  it("itálico dentro de negrito soma os dois", () => {
    expect(t("**Vem**", 2, 5, "*").value).toBe("***Vem***");
  });

  it("várias linhas: cada linha de letra ganha o seu par; acordes e espaços ficam fora", () => {
    const v = "G     D\n  Vem, Senhor \n\nJesus";
    const r = t(v, 0, v.length, "__");
    expect(r.value).toBe("G     D\n  __Vem, Senhor__ \n\n__Jesus__");
    expect(t(r.value, 0, r.value.length, "__").value).toBe(v);
  });

  it("várias linhas: clicar de novo com a seleção que o botão deixou tira de todas", () => {
    const v = "G     D\nVem, Senhor\n\n1. A feliz\n   do teu Natal";
    const r = t(v, 0, v.length, "__");
    expect(r.value).toBe("G     D\n__Vem, Senhor__\n\n__1. A feliz__\n   __do teu Natal__");
    expect(t(r.value, r.start, r.end, "__").value).toBe(v);
  });

  it("formatar um trecho que já tem parte formatada junta tudo num par só", () => {
    const v = "Vem, **Senhor** Jesus";
    const r = t(v, 5, 21, "**");
    expect(r.value).toBe("Vem, **Senhor Jesus**");
    expect(r.value.slice(r.start, r.end)).toBe("Senhor Jesus");
    expect(t("Vem, *Senhor* Jesus", 5, 19, "*").value).toBe("Vem, *Senhor Jesus*");
    // Itálico por cima de um trecho com negrito não mexe no negrito.
    expect(t("Vem, **Senhor** Jesus", 5, 21, "*").value).toBe("Vem, ***Senhor** Jesus*");
  });

  it("sem seleção, insere o par com o cursor no meio", () => {
    expect(t("Vem ", 4, 4, "*")).toEqual({ value: "Vem **", start: 5, end: 5 });
  });
});
