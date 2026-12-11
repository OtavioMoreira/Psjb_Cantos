// Desenho de acordes no violão: entende o nome do acorde (notação brasileira) e procura as posições
// tocáveis no braço. Sem tabela fixa: serve para qualquer acorde do repertório, inclusive com baixo (G/B).

const NOTES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Afinação padrão, da 6ª corda (Mi grave) à 1ª (Mi agudo), em semitons acima do Dó. */
const TUNING = [4, 9, 2, 7, 11, 4];
const MAX_FRET = 14;

export type ChordSpec = {
  root: number;
  /** Nota mais grave exigida (o baixo do acorde com barra, senão a tônica). */
  bass: number;
  /** Notas permitidas (classes de altura, 0–11). */
  tones: number[];
  /** Notas que não podem faltar. */
  required: number[];
  /** Quinta justa: pode ser omitida, mas é preferível ter. */
  fifth: number | null;
  /** Diminuto com sétima: simétrico, qualquer nota serve de baixo. */
  symmetric: boolean;
};

function pc(name: string) {
  const base = NOTES[name[0]];
  if (base === undefined) return null;
  const acc = name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0;
  return (base + acc + 12) % 12;
}

/** Lê o nome do acorde: "C", "Am7", "G7+", "F7M/C", "D4", "E7(9)", "D#°", "Bm7(b5)"... Devolve null se não entender. */
export function parseChord(name: string): ChordSpec | null {
  const s = name
    .trim()
    .replace(/[,;.]$/, "")
    .replace(/^\((.*)\)$/, "$1")
    // Parêntese aberto num acorde e fechado em outro: "(F G)" vira "(F" e "G)".
    .replace(/^\((?!.*\))/, "")
    .replace(/^([^(]*)\)$/, "$1")
    // Acorde alternativo entre parênteses ("E(A)", "D7(B7)"): desenha o principal.
    .replace(/\([A-G][^)]*\)/g, "");
  const m = s.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!m) return null;
  const root = pc(m[1])!;
  let q = m[2];

  let third: number | null = 4;
  let fifth = 7;
  let seventh: number | null = null;
  let fifthAltered = false;
  let symmetric = false;
  const ext: number[] = [];

  if (/^(dim7?|[°º]7?)/.test(q)) {
    // "°" na cifra brasileira é o diminuto com sétima (4 notas), o que se toca no violão.
    third = 3;
    fifth = 6;
    fifthAltered = true;
    const triadOnly = /^dim(?!7)/.test(q);
    if (!triadOnly) {
      seventh = 9;
      symmetric = true;
    }
    q = q.replace(/^(dim7?|[°º]7?)/, "");
  } else if (/^ø/.test(q)) {
    third = 3;
    fifth = 6;
    fifthAltered = true;
    seventh = 10;
    q = q.slice(1);
  } else if (/^(m(?!aj)|min)/.test(q)) {
    third = 3;
    q = q.replace(/^(min|m)/, "");
  }
  if (/^(aug|\+)/.test(q)) {
    fifth = 8;
    fifthAltered = true;
    q = q.replace(/^(aug|\+)/, "");
  }

  const tokens = q.match(/7M|maj7|M7|7\+|maj|sus[24]?|add\d+|[#b+-]?\d+[+-]?|[()]/g) ?? [];
  const leftover = q.replace(/7M|maj7|M7|7\+|maj|sus[24]?|add\d+|[#b+-]?\d+[+-]?|[()]/g, "").replace(/[\s,]/g, "");
  if (leftover) return null;

  for (const t of tokens) {
    if (t === "(" || t === ")") continue;
    if (/^(7M|maj7|M7|7\+|maj)$/.test(t)) seventh = 11;
    else if (t === "sus2") third = 2;
    else if (t === "sus4" || t === "sus") third = 5;
    else if (t.startsWith("add")) {
      const n = Number(t.slice(3));
      const iv = { 2: 2, 9: 2, 4: 5, 11: 5, 6: 9, 13: 9 }[n];
      if (iv === undefined) return null;
      ext.push(iv);
    } else {
      const mm = t.match(/^([#b+-]?)(\d+)([+-]?)$/)!;
      const n = Number(mm[2]);
      const alt = mm[1] || mm[3];
      const up = alt === "#" || alt === "+";
      const down = alt === "b" || alt === "-";
      if (n === 7 && !alt) seventh = seventh === 9 ? 9 : 10;
      else if (n === 5 && (up || down)) {
        fifth = up ? 8 : 6;
        fifthAltered = true;
      }
      else if (n === 5) third = null; // power chord (E5)
      else if (n === 9) ext.push(up ? 3 : down ? 1 : 2);
      else if (n === 2) third = 2; // D2 = Dsus2
      else if (n === 4) third = 5; // D4, A7(4) = suspenso
      else if (n === 11) ext.push(up ? 6 : 5);
      else if (n === 13) ext.push(down ? 8 : 9);
      else if (n === 6) ext.push(9);
      else return null;
    }
  }

  const tones = [0, fifth, ...(third === null ? [] : [third]), ...(seventh === null ? [] : [seventh]), ...ext].map((i) => (root + i) % 12);
  const required = [0, ...(third === null ? [] : [third]), ...(seventh === null ? [] : [seventh]), ...ext, ...(fifthAltered || third === null ? [fifth] : [])].map((i) => (root + i) % 12);
  const bass = m[3] ? pc(m[3])! : root;
  return {
    root,
    bass,
    tones: [...new Set(tones)],
    required: [...new Set(required)],
    fifth: fifthAltered ? null : (root + fifth) % 12,
    symmetric: symmetric && !m[3],
  };
}

export type Voicing = {
  /** Uma casa por corda, da 6ª à 1ª: -1 = não toca, 0 = solta. */
  frets: number[];
  /** Dedo de cada corda (0 = nenhum), na mesma ordem. */
  fingers: number[];
  /** Pestana: casa e cordas (índices de 0 a 5) cobertas. */
  barre: { fret: number; from: number; to: number } | null;
};

/** Dedilhado padrão: pestana quando precisa, e os outros dedos em ordem de casa (e de corda, na mesma casa). */
export function fingering(frets: number[]): { fingers: number[]; barre: Voicing["barre"]; count: number } | null {
  const fretted = frets.map((f, i) => ({ f, i })).filter((x) => x.f > 0);
  const fingers = frets.map(() => 0);
  if (!fretted.length) return { fingers, barre: null, count: 0 };
  const minF = Math.min(...fretted.map((x) => x.f));
  const atMin = fretted.filter((x) => x.f === minF);
  let barre: Voicing["barre"] = null;
  const wantBarre = atMin.length >= 2 && (fretted.length > 4 || (atMin.some((x) => x.i === 5) && fretted.some((x) => x.f > minF)));
  if (wantBarre) {
    const from = atMin[0].i;
    const to = atMin[atMin.length - 1].i;
    const between = frets.slice(from, to + 1);
    if (between.every((f) => f >= minF)) barre = { fret: minF, from, to };
  }
  let next = 1;
  if (barre) {
    for (let i = barre.from; i <= barre.to; i++) if (frets[i] === minF) fingers[i] = 1;
    next = 2;
  }
  const rest = fretted.filter((x) => !(barre && x.f === minF && x.i >= barre.from && x.i <= barre.to)).sort((a, b) => a.f - b.f || a.i - b.i);
  for (const x of rest) fingers[x.i] = next++;
  const count = next - 1;
  return count > 4 ? null : { fingers, barre, count };
}

// Formas que todo violonista conhece: as abertas e as de pestana (formas de Mi e de Lá), em qualquer casa.
const MOVABLE: (number | null)[][] = [
  [0, 2, 2, 1, 0, 0], [0, 2, 2, 0, 0, 0], [0, 2, 0, 1, 0, 0], [0, 2, 0, 0, 0, 0], [0, 2, 2, 1, 3, 0],
  [null, 0, 2, 2, 2, 0], [null, 0, 2, 2, 1, 0], [null, 0, 2, 0, 2, 0], [null, 0, 2, 0, 1, 0], [null, 0, 2, 1, 2, 0], [null, 0, 2, 2, 3, 0], [null, 0, 2, 2, 0, 0],
];
const OPEN = ["xx3210", "2x0232", "x32010", "x32310", "x32000", "x30010", "320003", "320001", "320002", "xx0232", "xx0231", "xx0212", "xx0211", "xx0222", "xx0233", "x21202", "xx1212"];
const KNOWN = new Set<string>([
  ...OPEN.map((o) => [...o].map((c) => (c === "x" ? -1 : Number(c))).join(",")),
  ...MOVABLE.flatMap((shape) => Array.from({ length: 12 }, (_, r) => shape.map((o) => (o === null ? -1 : o + r)).join(","))),
]);

function score(frets: number[], spec: ChordSpec, fing: { barre: Voicing["barre"]; count: number }) {
  const sounded = frets.map((f, i) => ({ f, i })).filter((x) => x.f >= 0);
  const fretted = sounded.filter((x) => x.f > 0).map((x) => x.f);
  const pos = fretted.length ? Math.min(...fretted) : 0;
  const span = fretted.length ? Math.max(...fretted) - pos : 0;
  const first = sounded[0].i;
  const last = sounded[sounded.length - 1].i;
  let cost = pos * 1.2 + (6 - sounded.length) + fing.count * 0.4;
  for (let i = first; i <= last; i++) if (frets[i] < 0) cost += 5; // corda abafada no meio
  if (last < 5) cost += 1.5; // 1ª corda abafada
  if (fing.barre) cost += 1.5;
  if (span >= 3) cost += 2.5;
  if (frets.includes(0) && Math.max(...frets) >= 4) cost += 3; // corda solta com a mão longe
  if (fing.barre && fretted.length && sounded.some((x) => x.f > 0 && x.i < fing.barre!.from)) cost += 3; // pestana que não começa no baixo
  const pcs = new Set(sounded.map((x) => (TUNING[x.i] + x.f) % 12));
  if (spec.fifth !== null && !pcs.has(spec.fifth)) cost += 1.5;
  if (KNOWN.has(frets.join(","))) return cost - 3;
  // Mesma casa em cordas distantes, com dedos separados: esticada desconfortável.
  for (const a of sounded) for (const b of sounded) if (a.i + 3 <= b.i && a.f > 0 && a.f === b.f && !(fing.barre && a.f === fing.barre.fret)) cost += 2.5;
  return cost;
}

function search(spec: ChordSpec, required: number[]): { frets: number[]; cost: number; fing: NonNullable<ReturnType<typeof fingering>> }[] {
  const found = new Map<string, { frets: number[]; cost: number; fing: NonNullable<ReturnType<typeof fingering>> }>();
  const allowed = new Set(spec.tones);
  for (let w = 1; w <= MAX_FRET - 3; w++) {
    const options = TUNING.map((open, s) => {
      const opts = [-1];
      if (allowed.has(open % 12) || (s < 3 && open % 12 === spec.bass)) opts.push(0);
      for (let f = w; f <= w + 3; f++) {
        const p = (open + f) % 12;
        if (allowed.has(p) || (s < 3 && p === spec.bass)) opts.push(f);
      }
      return opts;
    });
    const frets = [0, 0, 0, 0, 0, 0];
    const walk = (s: number) => {
      if (s === 6) {
        const sounded = frets.map((f, i) => ({ f, i })).filter((x) => x.f >= 0);
        if (sounded.length < 4) return;
        const low = (TUNING[sounded[0].i] + sounded[0].f) % 12;
        if (!spec.symmetric && low !== spec.bass) return;
        // Fora do acorde, só o baixo do acorde com barra, e só como nota mais grave.
        if (sounded.slice(1).some((x) => !allowed.has((TUNING[x.i] + x.f) % 12))) return;
        const pcs = new Set(sounded.map((x) => (TUNING[x.i] + x.f) % 12));
        if (!required.every((r) => pcs.has(r))) return;
        const fretted = frets.filter((f) => f > 0);
        if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) return;
        const fing = fingering(frets);
        if (!fing) return;
        const key = frets.join(",");
        if (!found.has(key)) found.set(key, { frets: [...frets], cost: score(frets, spec, fing), fing });
        return;
      }
      for (const f of options[s]) {
        frets[s] = f;
        walk(s + 1);
      }
    };
    walk(0);
  }
  return [...found.values()].sort((a, b) => a.cost - b.cost);
}

const cache = new Map<string, Voicing[]>();

/** As melhores posições do acorde (a mais fácil primeiro, as outras em casas diferentes). Vazio se não entender o nome. */
export function chordVoicings(name: string, max = 5): Voicing[] {
  const key = `${name}|${max}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spec = parseChord(name);
  let list: ReturnType<typeof search> = [];
  if (spec) {
    list = search(spec, spec.required);
    // Acorde com muitas notas (ex.: 7(9)(11)): aceita sem as extensões, mantendo tônica, terça e sétima.
    if (!list.length) list = search(spec, spec.required.slice(0, 3));
  }
  const picked: typeof list = [];
  const positions = new Set<number>();
  for (const v of list) {
    const fretted = v.frets.filter((f) => f > 0);
    const pos = fretted.length ? Math.min(...fretted) : 0;
    const bucket = pos <= 3 && v.frets.includes(0) ? 0 : pos;
    if (positions.has(bucket)) continue;
    positions.add(bucket);
    picked.push(v);
    if (picked.length >= max) break;
  }
  const out = picked.map((v) => ({ frets: v.frets, fingers: v.fing.fingers, barre: v.fing.barre }));
  cache.set(key, out);
  return out;
}
