"use client";

import { Fragment, useMemo } from "react";
import { isChordToken, transposeChord, transposeLine } from "@/lib/chords";
import { useChordPopover } from "./ChordDiagram";
import { chordRow, toBlocks } from "@/lib/sheet";
import { BOLD, ITALIC, UNDERLINE, runs, trimStyled, type Styled } from "@/lib/inline";

export function ChordSheet({
  lyrics,
  transpose = 0,
  fontSize = 16,
  showChords = true,
  preferFlats = false,
  chordClassName = "text-primary",
  className = "",
  plain = false,
}: {
  lyrics: string;
  transpose?: number;
  fontSize?: number;
  showChords?: boolean;
  preferFlats?: boolean;
  chordClassName?: string;
  className?: string;
  /** Visual objetivo (Modo Missa): sem capitular nem cores de destaque, só preto no branco e refrão em negrito. */
  plain?: boolean;
}) {
  const blocks = useMemo(() => toBlocks(lyrics), [lyrics]);
  const t = (c: string) => transposeChord(c, transpose, preferFlats);
  const { handlers, popover } = useChordPopover();
  const row = (text: string) => <ChordRow text={text} />;

  if (!lyrics.trim()) {
    return <p className="text-ink-muted">Letra ainda não cadastrada para este canto.</p>;
  }

  if (!showChords) {
    const text = blocks
      .map((b): (Styled & { chorus?: boolean }) | null =>
        b.type === "pair"
          ? { text: b.words.map((w) => w.text).join(""), marks: b.words.flatMap((w) => w.marks), chorus: b.chorus }
          : b.type === "lyric"
            ? b
            : b.type === "blank"
              ? { text: "", marks: [] }
              : null,
      )
      .filter((l) => l !== null)
      .map((l) => ({ ...trimStyled(l), chorus: l.chorus }));
    const first = text.findIndex((l) => l.text);
    const dropCap = "first-letter:float-left first-letter:mr-2 first-letter:font-sc first-letter:text-[3.4em] first-letter:leading-[0.8] first-letter:text-primary";
    return (
      <div className={`${plain ? "font-sans leading-snug" : "font-serif leading-relaxed"} ${className}`} style={{ fontSize: plain ? fontSize : fontSize + 4 }}>
        {text.map((l, i) =>
          l.text ? (
            <p key={i} className={`${l.chorus ? "font-bold" : ""} ${i === first && !plain ? dropCap : ""}`}>
              <StyledText text={l.text} marks={l.marks} plain={plain} verse />
            </p>
          ) : (
            <div key={i} className={plain ? "h-[0.5em]" : "h-[0.9em]"} />
          ),
        )}
      </div>
    );
  }

  return (
    <div
      key={transpose}
      className={`chord-flash font-mono ${className}`}
      style={{ fontSize, lineHeight: 1.35 }}
      aria-label="Letra com cifra"
      {...handlers}
    >
      {popover}
      {blocks.map((b, i) => {
        if (b.type === "blank") return <div key={i} className="h-[1em]" />;
        if (b.type === "chords")
          return (
            <div key={i} aria-hidden className={`chord whitespace-pre-wrap font-bold ${chordClassName}`}>
              {row(transposeLine(b.text, transpose, preferFlats))}
            </div>
          );
        if (b.type === "lyric")
          return (
            <div key={i} className={`whitespace-pre-wrap ${b.chorus ? "font-bold" : ""}`}>
              <StyledText text={b.text} marks={b.marks} plain={plain} verse />
            </div>
          );
        const hasChords = b.words.some((w) => w.chords.length);
        return (
          <div key={i} className="mb-[0.35em] flex flex-wrap items-end">
            {b.words.map((w, k) => (
              <span key={k} className="inline-flex flex-col whitespace-pre">
                {hasChords && (
                  <span aria-hidden className={`chord min-h-[1.35em] font-bold ${chordClassName}`}>
                    {w.chords.length ? row(chordRow(w.chords, t)) : " "}
                  </span>
                )}
                <span className={b.chorus ? "font-bold" : undefined}><StyledText text={w.text} marks={w.marks} plain={plain} verse={k === 0} /></span>
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Cada acorde vira um alvo: passar o mouse ou tocar mostra o desenho no violão.
 * O ::before alarga a área de toque além das letras (um "C" sozinho é estreito demais para o dedo).
 */
function ChordRow({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, i) =>
        part && !/^\s+$/.test(part) && isChordToken(part) ? (
          <span
            key={i}
            data-chord={part.replace(/[,;.]$/, "")}
            className="relative cursor-pointer rounded-sm before:absolute before:-inset-x-2 before:-inset-y-1.5 hover:bg-primary-soft">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

const VERSE = 8;

/**
 * Letra com a formatação da linha (negrito, itálico, sublinhado) e, com `verse`,
 * o número da estrofe ("1.", "2.") em destaque.
 */
export function StyledText({ text, marks, plain = false, verse = false }: Styled & { plain?: boolean; verse?: boolean }) {
  let ms = marks;
  const m = verse ? text.match(/^(\s*)(\d+\.)/) : null;
  if (m) {
    ms = [...marks];
    for (let i = m[1].length; i < m[0].length; i++) ms[i] = (ms[i] ?? 0) | VERSE;
  }
  return (
    <>
      {runs(text, ms).map((r, i) => {
        if (!r.mark) return <Fragment key={i}>{r.text}</Fragment>;
        const cls = [
          r.mark & (BOLD | VERSE) ? "font-bold" : "",
          r.mark & VERSE && !plain ? "text-gold-ink" : "",
          r.mark & ITALIC ? "italic" : "",
          r.mark & UNDERLINE ? "underline decoration-1 underline-offset-[0.2em]" : "",
        ];
        return (
          <span key={i} className={cls.filter(Boolean).join(" ")}>
            {r.text}
          </span>
        );
      })}
    </>
  );
}
