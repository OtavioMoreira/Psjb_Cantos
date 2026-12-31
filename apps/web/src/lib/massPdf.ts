// Gera o PDF da missa no navegador (o site é estático, não há servidor).
// O jsPDF é carregado sob demanda, só quando a pessoa pede o PDF.
import type { Gospel, Mass, Song } from "./types";
import { keyLabel, transposeChord, transposeLine } from "./chords";
import { chordRow, toBlocks, type Word } from "./sheet";
import { BOLD, ITALIC, UNDERLINE, runs, trimStyled, type Styled } from "./inline";
import { SEASON_STYLE, formatDateLong, formatNumber } from "./liturgy";

export interface MassPdfOptions {
  /** true = letra com cifra; false = só a letra. */
  chords: boolean;
  size: "P" | "M" | "G";
  /** Cada canto começa em uma página nova. */
  pagePerSong: boolean;
  preferFlats: boolean;
}

const FONT_PT = { P: 10, M: 12, G: 14 } as const;
const PT = 0.3528; // mm por ponto
const PAGE = { w: 210, h: 297, margin: 16, top: 18, bottom: 20 };
const COLOR = { ink: [20, 20, 20], muted: [91, 97, 89], chord: [31, 61, 43], gold: [122, 94, 34], line: [200, 188, 160] } as const;

// As fontes padrão do PDF usam WinAnsi: troca símbolos fora dessa tabela.
const CP1252_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function clean(text: string) {
  return text
    .normalize("NFC")
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/[^\u0000-ÿ]/g, (c) => (CP1252_EXTRA.includes(c) ? c : ""));
}

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Quebra um par acordes+letra em linhas de até `max` caracteres, só entre palavras. */
function wrapPair(words: Word[], max: number, t: (c: string) => string) {
  const lines: { chords: string; lyric: Styled }[] = [];
  let chords = "";
  let lyric = "";
  let marks: number[] = [];
  const flush = () => {
    const end = lyric.trimEnd().length;
    if (lyric.trim() || chords.trim()) lines.push({ chords: chords.trimEnd(), lyric: { text: lyric.slice(0, end), marks: marks.slice(0, end) } });
    chords = "";
    lyric = "";
    marks = [];
  };
  for (const w of words) {
    const row = chordRow(w.chords, t);
    // A "coluna" da palavra tem a largura do maior entre texto e acordes (igual à tela).
    let text = w.text;
    let ms = w.marks;
    if (row.length >= text.trimEnd().length && row) {
      text = text.trimEnd().padEnd(row.length + 1, " ");
      ms = [...ms.slice(0, w.text.trimEnd().length)];
      while (ms.length < text.length) ms.push(0);
    }
    if (lyric.length && lyric.trimEnd().length + text.trimEnd().length > max) flush();
    const at = lyric.length;
    if (row) chords = chords.padEnd(chords.length ? Math.max(at, chords.length + 1) : at, " ") + row;
    lyric += text;
    marks.push(...ms);
  }
  flush();
  return lines;
}

const FONT_STYLE = ["normal", "bold", "italic", "bolditalic"] as const;
const styleOf = (mark: number) => FONT_STYLE[(mark & BOLD ? 1 : 0) + (mark & ITALIC ? 2 : 0)];

type Slot = Mass["slots"][number];
type Entry =
  | { kind: "song"; slot: Slot; item: Slot["items"][number]; song: Song }
  /** Folheto do Evangelho: as páginas do PDF dele entram no lugar das páginas reservadas. */
  | { kind: "gospel"; slot: Slot; gospel: Gospel; pdf: import("pdf-lib").PDFDocument };

/** `gospels`: os folhetos dos momentos Evangelho (o PDF de cada um é baixado aqui). */
export async function generateMassPdf(mass: Mass, songsById: Map<number, Song>, opts: MassPdfOptions, gospels: Gospel[] = []) {
  const { jsPDF } = await import("jspdf");
  // Só baixa o pdf-lib (e os folhetos) se a missa tiver Evangelho.
  const gospelDocs = new Map<number, import("pdf-lib").PDFDocument>();
  const withPdf = gospels.filter((g) => g.pdfUrl && mass.slots.some((s) => s.gospelId === g.id));
  const pdfLib = withPdf.length ? await import("pdf-lib") : null;
  for (const g of withPdf) {
    const res = await fetch(g.pdfUrl!);
    if (!res.ok) throw new Error(`Folheto ${g.id}: HTTP ${res.status}`);
    gospelDocs.set(g.id, await pdfLib!.PDFDocument.load(await res.arrayBuffer(), { ignoreEncryption: true }));
  }
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const size = FONT_PT[opts.size];
  const lineH = size * PT * 1.28;
  const width = PAGE.w - PAGE.margin * 2;
  const maxChars = Math.floor(width / (size * 0.6 * PT)); // Courier: 0,6 em por caractere
  const t = (c: string, semis: number) => transposeChord(c, semis, opts.preferFlats);
  let y = PAGE.top;

  const color = (c: readonly number[]) => doc.setTextColor(c[0], c[1], c[2]);

  // Letra com a formatação de cada trecho (negrito, itálico, sublinhado).
  const measure = (family: string, s: Styled) =>
    runs(s.text, s.marks).reduce((w, r) => w + doc.setFont(family, styleOf(r.mark)).getTextWidth(clean(r.text)), 0);
  const drawStyled = (family: string, s: Styled, x: number, yy: number) => {
    for (const r of runs(s.text, s.marks)) {
      const text = clean(r.text);
      doc.setFont(family, styleOf(r.mark));
      const w = doc.getTextWidth(text);
      doc.text(text, x, yy);
      if (r.mark & UNDERLINE && text.trim()) {
        doc.setDrawColor(COLOR.ink[0], COLOR.ink[1], COLOR.ink[2]).setLineWidth(0.2).line(x, yy + 0.7, x + w, yy + 0.7);
      }
      x += w;
    }
  };
  /** Quebra só entre palavras, medindo cada trecho na fonte em que vai sair. */
  const wrapStyled = (family: string, s: Styled, max: number): Styled[] => {
    // Só o fim é aparado: o recuo do começo da linha fica (alinha com os acordes).
    const endTrim = (x: Styled) => ({ text: x.text.trimEnd(), marks: x.marks.slice(0, x.text.trimEnd().length) });
    const lines: Styled[] = [];
    let cur: Styled = { text: "", marks: [] };
    for (const m of s.text.matchAll(/\S*\s*/g)) {
      if (!m[0]) continue;
      const word = { text: m[0], marks: s.marks.slice(m.index!, m.index! + m[0].length) };
      const next = { text: cur.text + word.text, marks: [...cur.marks, ...word.marks] };
      if (cur.text.trim() && measure(family, endTrim(next)) > max) {
        lines.push(endTrim(cur));
        cur = { text: word.text.trimStart(), marks: word.marks.slice(word.text.length - word.text.trimStart().length) };
      } else cur = next;
    }
    if (cur.text.trim()) lines.push(endTrim(cur));
    return lines;
  };
  const ensure = (h: number) => {
    if (y + h > PAGE.h - PAGE.bottom) {
      doc.addPage();
      y = PAGE.top;
      return true;
    }
    return false;
  };

  const byGospel = new Map(gospels.map((g) => [g.id, g]));
  const items: Entry[] = mass.slots.flatMap((slot): Entry[] => {
    const g = slot.gospelId ? byGospel.get(slot.gospelId) : undefined;
    const pdf = g && gospelDocs.get(g.id);
    if (g && pdf) return [{ kind: "gospel", slot, gospel: g, pdf }];
    return slot.items.flatMap((item): Entry[] => {
      const song = songsById.get(item.songId);
      return song ? [{ kind: "song", slot, item, song }] : [];
    });
  });

  /* ---------- Capa e roteiro ---------- */
  color(COLOR.gold);
  doc.setFont("times", "bold").setFontSize(10);
  doc.text(clean("PARÓQUIA CATEDRAL SÃO JOÃO BATISTA"), PAGE.w / 2, y, { align: "center", charSpace: 0.6 });
  y += 12;
  color(COLOR.ink);
  doc.setFont("times", "bold").setFontSize(24);
  for (const l of doc.splitTextToSize(clean(mass.name || "Missa"), width)) {
    doc.text(l, PAGE.w / 2, y, { align: "center" });
    y += 9;
  }
  color(COLOR.muted);
  doc.setFont("helvetica", "normal").setFontSize(11);
  const when = [formatDateLong(mass.date), mass.time ? mass.time.replace(":00", "h").replace(":", "h") : ""].filter(Boolean).join(" · ");
  const liturgy = [mass.season ? SEASON_STYLE[mass.season].label : "", mass.year ? `Ano ${mass.year}` : ""].filter(Boolean).join(" · ");
  if (when) {
    doc.text(clean(when), PAGE.w / 2, y, { align: "center" });
    y += 6;
  }
  if (liturgy) {
    doc.text(clean(liturgy), PAGE.w / 2, y, { align: "center" });
    y += 6;
  }
  doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).setLineWidth(0.3);
  doc.line(PAGE.w / 2 - 30, y + 2, PAGE.w / 2 + 30, y + 2);
  y += 12;

  color(COLOR.ink);
  doc.setFont("times", "bold").setFontSize(15);
  doc.text("Roteiro", PAGE.margin, y);
  y += 8;
  // As páginas de cada canto só são conhecidas depois; guardamos onde escrever.
  const indexRows: { page: number; y: number }[] = [];
  items.forEach((entry, i) => {
    const { slot } = entry;
    ensure(8);
    doc.setFont("helvetica", "bold").setFontSize(8.5);
    color(COLOR.gold);
    doc.text(clean(`${i + 1}. ${slot.label.toUpperCase()}`), PAGE.margin, y);
    doc.setFont("helvetica", "normal").setFontSize(11);
    color(COLOR.ink);
    const title =
      entry.kind === "gospel"
        ? clean(`Folheto: ${entry.gospel.title}`)
        : clean(`${entry.song.title}${entry.song.number != null ? `  (${formatNumber(entry.song.number)})` : ""}`);
    doc.text(doc.splitTextToSize(title, width - 60)[0], PAGE.margin + 48, y);
    indexRows.push({ page: doc.getNumberOfPages(), y });
    y += 7;
  });
  if (items.length === 0) {
    color(COLOR.muted);
    doc.setFont("helvetica", "italic").setFontSize(11);
    doc.text("Nenhum canto escolhido ainda.", PAGE.margin, y);
  }

  /* ---------- Cantos ---------- */
  const songPages: number[] = [];
  // Páginas reservadas para cada folheto (número da página no PDF final → página do folheto).
  const reserved: { page: number; gospel: number; index: number }[] = [];
  items.forEach((entry, i) => {
    const { slot } = entry;
    if (entry.kind === "gospel") {
      songPages.push(doc.getNumberOfPages() + 1);
      for (let k = 0; k < entry.pdf.getPageCount(); k++) {
        doc.addPage();
        reserved.push({ page: doc.getNumberOfPages(), gospel: entry.gospel.id, index: k });
      }
      return;
    }
    const { item, song } = entry;
    doc.setFont("helvetica", "bold").setFontSize(10.5);
    const noteLines: string[] = item.note?.trim() ? doc.splitTextToSize(clean(`Obs.: ${item.note.trim()}`), width - 4) : [];
    // Depois de um folheto, o canto seguinte sempre começa numa página nova (a do folheto é dele).
    if (i === 0 || opts.pagePerSong || items[i - 1].kind === "gospel") {
      doc.addPage();
      y = PAGE.top;
    } else {
      y += lineH * 1.6;
      ensure(28 + noteLines.length * 5 + lineH * 4);
    }
    songPages.push(doc.getNumberOfPages());

    doc.setFont("helvetica", "bold").setFontSize(9);
    color(COLOR.gold);
    doc.text(clean(`${slot.label.toUpperCase()}  ·  ${i + 1}/${items.length}`), PAGE.margin, y, { charSpace: 0.3 });
    y += 7;
    doc.setFont("times", "bold").setFontSize(18);
    color(COLOR.ink);
    for (const l of doc.splitTextToSize(clean(song.title), width)) {
      doc.text(l, PAGE.margin, y);
      y += 7;
    }
    const meta = [
      formatNumber(song.number),
      song.composer,
      opts.chords && song.key
        ? `Tom: ${keyLabel(song.key, item.transpose, opts.preferFlats)}${item.transpose ? ` (original ${song.key})` : ""}`
        : null,
    ].filter(Boolean);
    if (meta.length) {
      doc.setFont("helvetica", "normal").setFontSize(9.5);
      color(COLOR.muted);
      doc.text(clean(meta.join("  ·  ")), PAGE.margin, y);
      y += 4;
    }
    // Observação do canto nesta missa, com um filete dourado ao lado.
    if (noteLines.length) {
      y += 2.5;
      for (const l of noteLines) {
        ensure(5);
        doc.setFont("helvetica", "bold").setFontSize(10.5);
        color(COLOR.ink);
        doc.text(l, PAGE.margin + 4, y);
        doc.setFillColor(COLOR.gold[0], COLOR.gold[1], COLOR.gold[2]).rect(PAGE.margin, y - 3.8, 0.9, 5, "F");
        y += 5;
      }
    }
    doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).line(PAGE.margin, y, PAGE.w - PAGE.margin, y);
    y += lineH * 1.3;

    const blocks = toBlocks(song.lyrics);
    if (!song.lyrics.trim()) {
      doc.setFont("helvetica", "italic").setFontSize(size);
      color(COLOR.muted);
      doc.text("Letra ainda não cadastrada para este canto.", PAGE.margin, y);
      y += lineH;
      return;
    }

    for (const b of blocks) {
      if (b.type === "blank") {
        y += lineH * 0.55;
        continue;
      }
      if (!opts.chords) {
        if (b.type === "chords") continue;
        const text: Styled = b.type === "pair" ? { text: b.words.map((w) => w.text).join(""), marks: b.words.flatMap((w) => w.marks) } : b;
        doc.setFontSize(size + 1);
        for (const l of wrapStyled("helvetica", trimStyled(text), width)) {
          ensure(lineH);
          color(COLOR.ink);
          drawStyled("helvetica", l, PAGE.margin, y);
          y += lineH * 1.05;
        }
        continue;
      }
      doc.setFontSize(size);
      if (b.type === "chords") {
        const line = transposeLine(b.text, item.transpose, opts.preferFlats);
        for (let s = 0; s < line.length; s += maxChars) {
          ensure(lineH);
          doc.setFont("courier", "bold");
          color(COLOR.chord);
          doc.text(clean(line.slice(s, s + maxChars)), PAGE.margin, y);
          y += lineH;
        }
        continue;
      }
      if (b.type === "lyric") {
        for (const l of wrapStyled("courier", b, width)) {
          ensure(lineH);
          color(COLOR.ink);
          drawStyled("courier", l, PAGE.margin, y);
          y += lineH;
        }
        continue;
      }
      for (const l of wrapPair(b.words, maxChars, (c) => t(c, item.transpose))) {
        // Acorde e letra nunca ficam em páginas diferentes.
        ensure(lineH * (l.chords ? 2 : 1));
        if (l.chords) {
          doc.setFont("courier", "bold");
          color(COLOR.chord);
          doc.text(clean(l.chords), PAGE.margin, y);
          y += lineH;
        }
        color(COLOR.ink);
        drawStyled("courier", l.lyric, PAGE.margin, y);
        y += lineH * 1.15;
      }
    }
  });

  /* ---------- Números de página no roteiro e rodapé ---------- */
  doc.setFont("helvetica", "normal").setFontSize(11);
  indexRows.forEach((r, i) => {
    doc.setPage(r.page);
    color(COLOR.muted);
    doc.text(`p. ${songPages[i]}`, PAGE.w - PAGE.margin, r.y, { align: "right" });
  });
  const total = doc.getNumberOfPages();
  const footer = clean(`${mass.name || "Missa"}${mass.date ? `  ·  ${mass.date.split("-").reverse().join("/")}` : ""}`);
  const isReserved = new Set(reserved.map((r) => r.page));
  for (let p = 1; p <= total; p++) {
    if (isReserved.has(p)) continue;
    doc.setPage(p);
    doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).line(PAGE.margin, PAGE.h - 13, PAGE.w - PAGE.margin, PAGE.h - 13);
    doc.setFont("helvetica", "normal").setFontSize(8.5);
    color(COLOR.muted);
    doc.text(footer, PAGE.margin, PAGE.h - 8.5);
    doc.text(`${p} / ${total}`, PAGE.w - PAGE.margin, PAGE.h - 8.5, { align: "right" });
  }

  const filename = `missa-${slug(mass.name || "missa")}${mass.date ? `-${mass.date}` : ""}.pdf`;
  if (!reserved.length || !pdfLib) {
    doc.save(filename);
    return filename;
  }

  // Troca as páginas reservadas pelas do folheto, na mesma posição.
  const out = await pdfLib.PDFDocument.load(doc.output("arraybuffer"));
  for (const [id, src] of gospelDocs) {
    const mine = reserved.filter((r) => r.gospel === id);
    if (!mine.length) continue;
    const copied = await out.copyPages(src, mine.map((r) => r.index));
    mine.forEach((r, k) => {
      out.removePage(r.page - 1);
      out.insertPage(r.page - 1, copied[k]);
    });
  }
  const bytes = await out.save();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return filename;
}
