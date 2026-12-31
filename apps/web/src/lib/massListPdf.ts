// "Lista de cantos" da missa em PDF: 1 página A4 com momento, número, título e tom de cada canto,
// para mandar no grupo do WhatsApp. Gerada no navegador (jsPDF sob demanda, como os outros PDFs).
import type { jsPDF as JsPDF } from "jspdf";
import type { Mass, SeasonId, Song } from "./types";
import { keyLabel } from "./chords";
import { SEASON_STYLE, formatDateLong, formatNumber } from "./liturgy";
import { BASE_PATH } from "./routes";

const PAGE = { w: 210, h: 297 };
const FRAME = 9; // moldura a 9 mm da borda
const LEFT = 24;
const RIGHT = PAGE.w - 24;
const COLOR = { ink: [24, 28, 24], muted: [96, 102, 94], green: [31, 61, 43], gold: [150, 116, 44], line: [214, 200, 166] } as const;
// Cores litúrgicas (as mesmas da UI, regras §3).
const SEASON_RGB: Record<SeasonId, readonly number[]> = {
  advento: [91, 44, 131],
  quaresma: [91, 44, 131],
  natal: [201, 162, 74],
  pascoa: [201, 162, 74],
  "tempo-comum": [46, 125, 79],
};

// As fontes padrão do PDF usam WinAnsi: troca símbolos fora dessa tabela.
const CP1252_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const clean = (text: string) =>
  text
    .normalize("NFC")
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/[^\u0000-ÿ]/g, (c) => (CP1252_EXTRA.includes(c) ? c : ""));

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** "18:00" → "18h"; "18:30" → "18h30". */
export const formatTime = (t: string | null | undefined) => (t ? t.replace(/:00$/, "h").replace(":", "h") : "");

export interface ListRow {
  moment: string;
  number: string | null;
  title: string;
  /** Tom já no tom desta missa ("Ré (D)"); null sem tom cadastrado. */
  key: string | null;
  /** Observação do canto nesta missa. */
  note?: string;
}

/** Momentos com canto, na ordem da missa (os vazios ficam de fora). */
export function massListRows(mass: Pick<Mass, "slots">, byId: Map<number, Song>, preferFlats = false): ListRow[] {
  return mass.slots.flatMap((slot) =>
    slot.items.flatMap((item, i) => {
      const song = byId.get(item.songId);
      if (!song) return [];
      return [{ moment: i === 0 ? slot.label : "", number: formatNumber(song.number), title: song.title, key: song.key ? keyLabel(song.key, item.transpose, preferFlats) : null, note: item.note?.trim() || undefined }];
    }),
  );
}

async function logoDataUrl() {
  try {
    const blob = await (await fetch(`${BASE_PATH}/logo.png`)).blob();
    return await new Promise<string>((ok, fail) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result as string);
      fr.onerror = fail;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null; // sem o logo, o PDF sai assim mesmo
  }
}

/** Quebra entre palavras contando o espaçamento entre letras (o splitTextToSize não conta). */
function wrapSpaced(doc: JsPDF, t: string, max: number, charSpace: number) {
  const width = (x: string) => doc.getTextWidth(x) + x.length * charSpace;
  const lines: string[] = [];
  for (const w of t.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && width(`${last} ${w}`) <= max) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}

/** Desenha (ou só mede, com draw=false) a lista com a escala `s`; devolve onde terminou. */
function render(doc: JsPDF, mass: Mass, rows: ListRow[], s: number, logo: string | null, draw: boolean) {
  const color = (c: readonly number[]) => doc.setTextColor(c[0], c[1], c[2]);
  const text = (t: string, x: number, y: number, o?: Parameters<JsPDF["text"]>[3]) => draw && doc.text(clean(t), x, y, o);
  const bottom = PAGE.h - FRAME - 26; // espaço do rodapé
  let y = FRAME + 12;

  // Cabeçalho: logo, nome da missa, data e tempo litúrgico.
  const logoW = 46;
  const logoH = (logoW * 345) / 723;
  if (logo) {
    if (draw) doc.addImage(logo, "PNG", (PAGE.w - logoW) / 2, y, logoW, logoH, "logo", "FAST");
    y += logoH + 9;
  } else {
    doc.setFont("times", "bold").setFontSize(10);
    color(COLOR.gold);
    text("PARÓQUIA CATEDRAL SÃO JOÃO BATISTA", PAGE.w / 2, y + 4, { align: "center", charSpace: 0.6 });
    y += 14;
  }
  doc.setFont("helvetica", "bold").setFontSize(8.5);
  color(COLOR.gold);
  text("CANTOS DA MISSA", PAGE.w / 2, y, { align: "center", charSpace: 1.2 });
  y += 9;
  doc.setFont("times", "bold").setFontSize(24);
  color(COLOR.ink);
  for (const l of doc.splitTextToSize(clean(mass.name || "Missa"), RIGHT - LEFT) as string[]) {
    text(l, PAGE.w / 2, y, { align: "center" });
    y += 9;
  }
  const when = [formatDateLong(mass.date), formatTime(mass.time)].filter(Boolean).join(" · ");
  doc.setFont("helvetica", "normal").setFontSize(11);
  color(COLOR.muted);
  if (when) {
    text(when.charAt(0).toUpperCase() + when.slice(1), PAGE.w / 2, y, { align: "center" });
    y += 6.5;
  }
  const liturgy = [mass.season ? SEASON_STYLE[mass.season].label : "", mass.year ? `Ano ${mass.year}` : ""].filter(Boolean).join(" · ");
  if (liturgy) {
    const w = doc.getTextWidth(clean(liturgy));
    const x = PAGE.w / 2 - w / 2 + 2.5;
    if (draw && mass.season) {
      const c = SEASON_RGB[mass.season];
      doc.setFillColor(c[0], c[1], c[2]).circle(x - 4.5, y - 1.3, 1.6, "F");
    }
    text(liturgy, x, y);
    y += 6.5;
  }
  if (draw) {
    doc.setDrawColor(COLOR.gold[0], COLOR.gold[1], COLOR.gold[2]).setLineWidth(0.35);
    doc.line(PAGE.w / 2 - 28, y + 1, PAGE.w / 2 - 3, y + 1);
    doc.line(PAGE.w / 2 + 3, y + 1, PAGE.w / 2 + 28, y + 1);
    doc.setFillColor(COLOR.gold[0], COLOR.gold[1], COLOR.gold[2]).circle(PAGE.w / 2, y + 1, 0.9, "F");
  }
  y += 11;

  if (!rows.length) {
    doc.setFont("helvetica", "italic").setFontSize(12);
    color(COLOR.muted);
    text("Nenhum canto escolhido ainda.", PAGE.w / 2, y, { align: "center" });
    return { y, bottom };
  }

  // Lista: momento (dourado) | Nº + título (+ tom em baixo).
  const momentW = 44;
  const xNum = LEFT + momentW;
  const titleSize = 15 * s;
  const lineH = titleSize * 0.3528 * 1.18;
  rows.forEach((r, i) => {
    if (r.moment && i > 0) {
      if (draw) {
        doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).setLineWidth(0.2);
        doc.setLineDashPattern([0.6, 1.2], 0).line(LEFT, y - 4.2 * s, RIGHT, y - 4.2 * s).setLineDashPattern([], 0);
      }
      y += 2.6 * s;
    }
    let momentEnd = y;
    if (r.moment) {
      doc.setFont("helvetica", "bold").setFontSize(8.5 * Math.max(s, 0.85));
      color(COLOR.gold);
      wrapSpaced(doc, clean(r.moment.toUpperCase()), momentW - 4, 0.4).forEach((l, k) => {
        text(l, LEFT, y - 0.4 + k * 3.6, { charSpace: 0.4 });
        momentEnd = y + k * 3.6;
      });
    }
    // Títulos alinhados numa coluna só, com ou sem número (salmos e aclamações não têm).
    doc.setFont("helvetica", "bold").setFontSize(11 * s);
    const x = xNum + doc.getTextWidth("Nº 000") + 3;
    if (r.number) {
      color(COLOR.green);
      text(r.number, xNum, y);
    }
    doc.setFont("times", "bold").setFontSize(titleSize);
    color(COLOR.ink);
    const lines = doc.splitTextToSize(clean(r.title), RIGHT - x) as string[];
    lines.forEach((l, k) => text(l, x, y + k * lineH));
    y += (lines.length - 1) * lineH;
    if (r.key) {
      doc.setFont("helvetica", "normal").setFontSize(9 * Math.max(s, 0.85));
      color(COLOR.muted);
      text(`Tom: ${r.key}`, x, y + 4.6 * s);
      y += 4.6 * s;
    }
    if (r.note) {
      // No máximo 2 linhas, para a lista continuar em 1 página (o texto inteiro vai no PDF da missa).
      const size = 9 * Math.max(s, 0.85);
      doc.setFont("helvetica", "bolditalic").setFontSize(size);
      color(COLOR.gold);
      const all = doc.splitTextToSize(clean(`Obs.: ${r.note.replace(/\s+/g, " ")}`), RIGHT - x - 3) as string[];
      const shown = all.length > 2 ? [all[0], `${all[1].trimEnd()}…`] : all;
      for (const l of shown) {
        y += size * 0.3528 * 1.3;
        text(l, x, y);
      }
    }
    y = Math.max(y, momentEnd) + 8.2 * s;
  });
  return { y, bottom };
}

/** Gera a lista de cantos em PDF (1 página; com muitos cantos, a letra diminui até caber). */
export async function generateMassListPdf(mass: Mass, byId: Map<number, Song>, preferFlats = false): Promise<{ blob: Blob; filename: string }> {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), logoDataUrl()]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const rows = massListRows(mass, byId, preferFlats);

  // Maior escala que cabe na página (de 1 até 0,55).
  let scale = 1;
  while (scale > 0.55) {
    const { y, bottom } = render(doc, mass, rows, scale, logo, false);
    if (y <= bottom) break;
    scale = Math.round((scale - 0.05) * 100) / 100;
  }

  // Moldura dupla, discreta.
  doc.setDrawColor(COLOR.gold[0], COLOR.gold[1], COLOR.gold[2]).setLineWidth(0.5);
  doc.roundedRect(FRAME, FRAME, PAGE.w - FRAME * 2, PAGE.h - FRAME * 2, 3, 3, "S");
  doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).setLineWidth(0.25);
  doc.roundedRect(FRAME + 1.6, FRAME + 1.6, PAGE.w - FRAME * 2 - 3.2, PAGE.h - FRAME * 2 - 3.2, 2, 2, "S");

  render(doc, mass, rows, scale, logo, true);

  // Rodapé.
  const fy = PAGE.h - FRAME - 13;
  doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]).setLineWidth(0.25).line(PAGE.w / 2 - 20, fy - 6, PAGE.w / 2 + 20, fy - 6);
  doc.setFont("times", "italic").setFontSize(11).setTextColor(COLOR.muted[0], COLOR.muted[1], COLOR.muted[2]);
  doc.text(clean("“Quem canta reza duas vezes.” — Sto. Agostinho"), PAGE.w / 2, fy, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(8);
  doc.text(clean("Paróquia Catedral São João Batista · Ministério de Música"), PAGE.w / 2, fy + 5, { align: "center" });

  const filename = `cantos-${slug(mass.name || "missa")}${mass.date ? `-${mass.date}` : ""}.pdf`;
  return { blob: doc.output("blob"), filename };
}
