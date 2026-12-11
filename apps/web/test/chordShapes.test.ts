import { describe, expect, it } from "vitest";
import { chordVoicings, fingering, parseChord } from "../src/lib/chordShapes";

const shape = (name: string) => chordVoicings(name)[0]?.frets.map((f) => (f < 0 ? "x" : String(f))).join("");

describe("desenho de acordes no violão", () => {
  it("usa as formas abertas que todo mundo conhece", () => {
    expect(shape("C")).toBe("x32010");
    expect(shape("G")).toBe("320003");
    expect(shape("D")).toBe("xx0232");
    expect(shape("E")).toBe("022100");
    expect(shape("A")).toBe("x02220");
    expect(shape("Am")).toBe("x02210");
    expect(shape("Em")).toBe("022000");
    expect(shape("Dm")).toBe("xx0231");
    expect(shape("A7")).toBe("x02020");
    expect(shape("B7")).toBe("x21202");
    expect(shape("C7M")).toBe("x32000");
  });

  it("usa pestana quando não há forma aberta", () => {
    expect(shape("F")).toBe("133211");
    expect(shape("Bm")).toBe("x24432");
    expect(shape("Cm")).toBe("x35543");
    expect(shape("Bb")).toBe("x13331");
    expect(chordVoicings("F")[0].barre).toEqual({ fret: 1, from: 0, to: 5 });
  });

  it("entende a notação brasileira e o baixo", () => {
    expect(shape("G7+")).toBe("320002");
    expect(shape("F7M/C")).toBe("x33210");
    expect(shape("G/B")).toBe("x20003");
    expect(shape("D4")).toBe("xx0233");
    expect(shape("A7(4)")).toBe("x02030");
    expect(parseChord("D#°")?.tones.sort((a, b) => a - b)).toEqual([0, 3, 6, 9]);
    expect(parseChord("Bm7(b5)")?.required).toContain(5); // quinta diminuta (Fá)
  });

  it("acorde que não entende fica sem desenho", () => {
    expect(parseChord("x2")).toBeNull();
    expect(chordVoicings("H7")).toEqual([]);
  });

  it("numera os dedos em ordem de casa", () => {
    expect(fingering([-1, 3, 2, 0, 1, 0])?.fingers).toEqual([0, 3, 2, 0, 1, 0]);
    expect(fingering([1, 3, 3, 2, 1, 1])?.fingers).toEqual([1, 3, 4, 2, 1, 1]);
  });

  it("oferece outras posições em casas diferentes", () => {
    const list = chordVoicings("G");
    expect(list.length).toBeGreaterThan(2);
    expect(new Set(list.map((v) => v.frets.join())).size).toBe(list.length);
  });

  it("entende parênteses partidos e acorde alternativo", () => {
    // "(F G)" na cifra vira os tokens "(F" e "G)".
    expect(shape("(F")).toBe(shape("F"));
    expect(shape("G)")).toBe(shape("G"));
    expect(shape("E(A)")).toBe(shape("E"));
    expect(shape("D7(B7)")).toBe(shape("D7"));
    expect(shape("E7(9)")).not.toBe(shape("E7"));
  });
});
