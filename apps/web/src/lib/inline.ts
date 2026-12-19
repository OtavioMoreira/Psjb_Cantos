// Formatação dentro da linha de letra: **negrito**, *itálico* e __sublinhado__.
// Os marcadores não ocupam espaço: os acordes se alinham pela letra sem eles (como no refrão).

export const BOLD = 1;
export const ITALIC = 2;
export const UNDERLINE = 4;

/** Texto sem marcadores + o estilo de cada caractere (soma de BOLD, ITALIC, UNDERLINE). */
export type Styled = { text: string; marks: number[] };

type Tok = { at: number; len: number; bit: number };

export function parseInline(line: string): Styled {
  const toks: Tok[] = [];
  for (const m of line.matchAll(/\*+|_+/g)) {
    const at = m.index!;
    const n = m[0].length;
    if (m[0][0] === "_") {
      // "______" (espaço para preencher) fica como está.
      if (n === 2) toks.push({ at, len: 2, bit: UNDERLINE });
    } else if (n === 1) toks.push({ at, len: 1, bit: ITALIC });
    else if (n === 2) toks.push({ at, len: 2, bit: BOLD });
    else if (n === 3) toks.push({ at, len: 2, bit: BOLD }, { at: at + 2, len: 1, bit: ITALIC });
  }

  // Abre só antes de um caractere visível e fecha só depois de um ("* Senhor", marcador de lista, fica literal).
  const isOpen = (t: Tok) => /\S/.test(line[t.at + t.len] ?? "");
  const isClose = (t: Tok) => t.at > 0 && /\S/.test(line[t.at - 1]);

  const used = new Map<number, Tok & { open: boolean }>();
  for (const bit of [BOLD, ITALIC, UNDERLINE]) {
    let open: Tok | null = null;
    for (const t of toks.filter((x) => x.bit === bit)) {
      if (open && isClose(t)) {
        used.set(open.at, { ...open, open: true });
        used.set(t.at, { ...t, open: false });
        open = null;
      } else if (isOpen(t)) open = t;
    }
  }

  let text = "";
  const marks: number[] = [];
  let mask = 0;
  for (let i = 0; i < line.length; ) {
    const t = used.get(i);
    if (t) {
      mask = t.open ? mask | t.bit : mask & ~t.bit;
      i += t.len;
      continue;
    }
    text += line[i];
    marks.push(mask);
    i++;
  }
  return { text, marks };
}

/** Linha toda em negrito (todas as letras e números): é o refrão. */
export function isAllBold({ text, marks }: Styled) {
  let any = false;
  for (let i = 0; i < text.length; i++) {
    if (!/\s/.test(text[i])) {
      if (!(marks[i] & BOLD)) return false;
      any = true;
    }
  }
  return any;
}

/** Pedaços seguidos com o mesmo estilo, para desenhar (tela e PDF). */
export function runs(text: string, marks: number[]) {
  const out: { text: string; mark: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    const m = marks[i] ?? 0;
    const last = out.at(-1);
    if (last && last.mark === m) last.text += text[i];
    else out.push({ text: text[i], mark: m });
  }
  return out;
}

/** Tira os espaços das pontas mantendo o estilo de cada caractere. */
export function trimStyled({ text, marks }: Styled): Styled {
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  if (end <= start) return { text: "", marks: [] };
  return { text: text.slice(start, end), marks: marks.slice(start, end) };
}

export type Marker = "**" | "*" | "__";

/** O trecho [a, b) da linha já está entre esse marcador? ("***x***" vale para negrito e itálico.) */
function hasMark(line: string, a: number, b: number, marker: Marker) {
  if (marker === "__") return line.slice(a - 2, a) === "__" && line.slice(b, b + 2) === "__";
  let before = 0;
  while (line[a - 1 - before] === "*") before++;
  let after = 0;
  while (line[b + after] === "*") after++;
  return marker === "**" ? before >= 2 && after >= 2 && before <= 3 && after <= 3 : (before === 1 || before === 3) && (after === 1 || after === 3);
}

/** Tira o marcador de dentro do trecho (ao formatar "**Senhor** Jesus" inteiro, fica "**Senhor Jesus**"). */
function stripMarker(text: string, marker: Marker) {
  if (marker === "__") return text.replace(/_+/g, (r) => (r.length === 2 ? "" : r));
  const drop = marker.length;
  return text.replace(/\*+/g, (r) => (marker === "**" ? (r.length === 2 || r.length === 3 ? "*".repeat(r.length - drop) : r) : r.length === 1 || r.length === 3 ? "*".repeat(r.length - drop) : r));
}

/**
 * Botão de formatação do editor: põe ou tira o marcador em volta da seleção.
 * Cada linha de letra recebe o seu par (a formatação não atravessa linhas); linhas de acordes e
 * em branco ficam como estão. Sem seleção, insere o par e deixa o cursor no meio.
 * Devolve o texto novo e a seleção sobre o mesmo conteúdo.
 */
export function toggleMark(value: string, start: number, end: number, marker: Marker, isChordLine: (l: string) => boolean) {
  const len = marker.length;
  if (start === end) return { value: value.slice(0, start) + marker + marker + value.slice(end), start: start + len, end: start + len };

  const lines = value.split("\n");
  const segs: { li: number; a: number; b: number; wrapped: boolean }[] = [];
  let pos = 0;
  lines.forEach((line, li) => {
    const ls = pos;
    const le = pos + line.length;
    pos = le + 1;
    if (le < start || ls > end || isChordLine(line) || !line.trim()) return;
    let a = Math.max(start, ls) - ls;
    let b = Math.min(end, le) - ls;
    while (a < b && /\s/.test(line[a])) a++;
    while (b > a && /\s/.test(line[b - 1])) b--;
    if (a >= b) return;
    // A seleção pode incluir os marcadores dos dois lados ("**Vem**") ou de um só (a 1ª e a última
    // linha de uma seleção de várias linhas).
    const starts = line.startsWith(marker, a);
    const ends = b - a > len && line.slice(b - len, b) === marker;
    const fit = [
      [a, b],
      [a + (starts ? len : 0), b - (ends ? len : 0)],
      [a + (starts ? len : 0), b],
      [a, b - (ends ? len : 0)],
    ].find(([x, y]) => y > x && hasMark(line, x, y, marker));
    if (fit) [a, b] = fit;
    segs.push({ li, a, b, wrapped: Boolean(fit) });
  });
  if (!segs.length) return { value, start, end };

  const remove = segs.every((s) => s.wrapped);
  const out = [...lines];
  // Onde o conteúdo de cada trecho fica no texto novo, para manter a seleção.
  const at = segs.map((s) => {
    const l = lines[s.li];
    if (remove) {
      out[s.li] = l.slice(0, s.a - len) + l.slice(s.a, s.b) + l.slice(s.b + len);
      return { from: s.a - len, to: s.b - len };
    }
    if (s.wrapped) return { from: s.a, to: s.b };
    const inner = stripMarker(l.slice(s.a, s.b), marker);
    out[s.li] = l.slice(0, s.a) + marker + inner + marker + l.slice(s.b);
    return { from: s.a + len, to: s.a + len + inner.length };
  });
  const lineStart = (li: number) => out.slice(0, li).reduce((n, x) => n + x.length + 1, 0);
  return { value: out.join("\n"), start: lineStart(segs[0].li) + at[0].from, end: lineStart(segs.at(-1)!.li) + at.at(-1)!.to };
}
