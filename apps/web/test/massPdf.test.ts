import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateMassPdf } from "@/lib/massPdf";
import type { Gospel, Mass, Song } from "@/lib/types";

// O folheto do Evangelho entra no PDF da missa: as páginas reservadas viram as do folheto, na posição
// do momento. Aqui o folheto tem 2 páginas em tamanho Carta (612 × 792), para distinguir das A4.
async function folheto() {
  const d = await PDFDocument.create();
  d.addPage([612, 792]);
  d.addPage([612, 792]);
  return d.save();
}

const song = (id: number, title: string) => ({ id, number: id, title, composer: null, key: "D", lyrics: "D\nSenhor", moments: [], seasons: [], years: [], themes: [] }) as unknown as Song;

afterEach(() => vi.unstubAllGlobals());

describe("PDF da missa com o folheto do Evangelho", () => {
  it("as páginas do folheto entram depois da capa e do canto anterior; o canto seguinte começa em página nova", async () => {
    const bytes = await folheto();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(bytes as BlobPart)));
    let saved: Blob | null = null;
    vi.stubGlobal("URL", { createObjectURL: (b: Blob) => ((saved = b), "blob:x"), revokeObjectURL: () => undefined });
    vi.stubGlobal("document", { createElement: () => ({ click: () => undefined }) });

    const mass: Mass = {
      id: "m",
      name: "Domingo",
      date: "2026-12-20",
      time: "10:00",
      season: "advento",
      year: "A",
      updatedAt: "",
      slots: [
        { id: "a", moment: "entrada", label: "Entrada", items: [{ songId: 1, transpose: 0, note: "Capotraste na casa 1" }] },
        { id: "e", moment: "evangelho", label: "Evangelho", items: [], gospelId: 7 },
        { id: "c", moment: "comunhao", label: "Comunhão", items: [{ songId: 2, transpose: 0 }] },
      ],
    };
    const gospel: Gospel = { id: 7, title: "4º Domingo do Advento", date: "2026-12-20", pdfUrl: "https://blob/gospels/7/folheto.pdf" };
    const songs = new Map([song(1, "Entrada"), song(2, "Comunhão")].map((s) => [s.id, s]));

    const name = await generateMassPdf(mass, songs, { chords: true, size: "M", pagePerSong: false, preferFlats: false }, [gospel]);
    expect(name).toBe("missa-domingo-2026-12-20.pdf");
    expect(saved).not.toBeNull();
    const out = await PDFDocument.load(await saved!.arrayBuffer());
    // O jsPDF não comprime: a observação do canto aparece no texto do arquivo.
    expect(Buffer.from(await saved!.arrayBuffer()).toString("latin1")).toContain("Obs.: Capotraste na casa 1");
    // Capa, Entrada, 2 páginas do folheto, Comunhão.
    const widths = out.getPages().map((p) => Math.round(p.getWidth()));
    expect(widths).toEqual([595, 595, 612, 612, 595]);
  });
});
