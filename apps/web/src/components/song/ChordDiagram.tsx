"use client";

import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { chordVoicings, type Voicing } from "@/lib/chordShapes";

const STRINGS = 6;
const ROWS = 5;
const GAP_X = 17;
const GAP_Y = 20;
const LEFT = 26;
const TOP = 24;

/** Desenho do braço do violão: cordas na vertical (6ª à esquerda), casas na horizontal, dedos numerados. */
export function ChordDiagram({ voicing, name }: { voicing: Voicing; name: string }) {
  const fretted = voicing.frets.filter((f) => f > 0);
  const max = fretted.length ? Math.max(...fretted) : 0;
  const base = max <= ROWS ? 1 : Math.min(...fretted);
  const x = (s: number) => LEFT + s * GAP_X;
  const y = (f: number) => TOP + (f - base + 0.5) * GAP_Y;
  const width = LEFT + (STRINGS - 1) * GAP_X + 14;
  const height = TOP + ROWS * GAP_Y + 8;
  const describe = voicing.frets
    .map((f, i) => `${6 - i}ª corda ${f < 0 ? "não toca" : f === 0 ? "solta" : `casa ${f}`}`)
    .join(", ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width * 1.4} height={height * 1.4} role="img" aria-label={`Acorde ${name}: ${describe}`}>
      {/* Casas e cordas */}
      {Array.from({ length: ROWS + 1 }, (_, r) => (
        <line key={`f${r}`} x1={x(0)} x2={x(STRINGS - 1)} y1={TOP + r * GAP_Y} y2={TOP + r * GAP_Y} className="stroke-ink-muted/60" strokeWidth={1} />
      ))}
      {Array.from({ length: STRINGS }, (_, s) => (
        <line key={`s${s}`} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + ROWS * GAP_Y} className="stroke-ink-muted" strokeWidth={1 + (STRINGS - 1 - s) * 0.12} />
      ))}
      {base === 1 ? (
        <rect x={x(0) - 1} y={TOP - 4} width={x(STRINGS - 1) - x(0) + 2} height={5} rx={1.5} className="fill-ink" />
      ) : (
        <text x={LEFT - 9} y={y(base) + 4} textAnchor="end" className="fill-ink-muted text-[11px] font-semibold">
          {base}ª
        </text>
      )}

      {/* Cordas soltas (○) e abafadas (×) */}
      {voicing.frets.map((f, s) =>
        f === 0 ? (
          <circle key={`o${s}`} cx={x(s)} cy={TOP - 12} r={4} className="fill-none stroke-ink" strokeWidth={1.4} />
        ) : f < 0 ? (
          <g key={`x${s}`} className="stroke-ink-muted" strokeWidth={1.6} strokeLinecap="round">
            <line x1={x(s) - 3.5} x2={x(s) + 3.5} y1={TOP - 15.5} y2={TOP - 8.5} />
            <line x1={x(s) - 3.5} x2={x(s) + 3.5} y1={TOP - 8.5} y2={TOP - 15.5} />
          </g>
        ) : null,
      )}

      {/* Pestana */}
      {voicing.barre && (
        <g>
          <rect
            x={x(voicing.barre.from) - 7}
            y={y(voicing.barre.fret) - 7}
            width={x(voicing.barre.to) - x(voicing.barre.from) + 14}
            height={14}
            rx={7}
            className="fill-primary-solid"
          />
          <text x={(x(voicing.barre.from) + x(voicing.barre.to)) / 2} y={y(voicing.barre.fret) + 3.8} textAnchor="middle" className="fill-white text-[10px] font-bold">
            1
          </text>
        </g>
      )}

      {/* Dedos */}
      {voicing.frets.map((f, s) =>
        f > 0 && !(voicing.barre && f === voicing.barre.fret && s >= voicing.barre.from && s <= voicing.barre.to) ? (
          <g key={`d${s}`}>
            <circle cx={x(s)} cy={y(f)} r={7.2} className="fill-primary-solid" />
            <text x={x(s)} y={y(f) + 3.8} textAnchor="middle" className="fill-white text-[10px] font-bold">
              {voicing.fingers[s] || ""}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );
}

type Anchor = { name: string; rect: DOMRect; pinned: boolean };

/**
 * Mostra o desenho do acorde ao passar o mouse (ou tocar) num acorde da cifra.
 * Os acordes são marcados com data-chord; um só controlador para a cifra inteira.
 */
export function useChordPopover() {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const openTimer = useRef<number | undefined>(undefined);

  const cancel = () => {
    window.clearTimeout(closeTimer.current);
    window.clearTimeout(openTimer.current);
  };
  const scheduleClose = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setAnchor((a) => (a?.pinned ? a : null)), 180);
  };

  const chordAt = (target: EventTarget | null) => (target instanceof Element ? (target.closest("[data-chord]") as HTMLElement | null) : null);

  const handlers = {
    onPointerOver(e: React.PointerEvent) {
      if (e.pointerType !== "mouse") return;
      const el = chordAt(e.target);
      if (!el) return;
      cancel();
      const show = () => setAnchor((a) => (a?.pinned ? a : { name: el.dataset.chord!, rect: el.getBoundingClientRect(), pinned: false }));
      // Passando de um acorde para outro, troca na hora; vindo do texto, espera um instante para não piscar.
      if (anchor) show();
      else openTimer.current = window.setTimeout(show, 120);
    },
    onPointerOut(e: React.PointerEvent) {
      if (e.pointerType !== "mouse" || !chordAt(e.target)) return;
      scheduleClose();
    },
    onClick(e: React.MouseEvent) {
      const el = chordAt(e.target);
      if (!el) return;
      cancel();
      const name = el.dataset.chord!;
      setAnchor((a) => (a?.pinned && a.name === name ? null : { name, rect: el.getBoundingClientRect(), pinned: true }));
    },
  };

  const popover = anchor ? (
    <ChordPopover key={anchor.name} anchor={anchor} onEnter={cancel} onLeave={scheduleClose} onClose={() => setAnchor(null)} />
  ) : null;

  return { handlers, popover };
}

const CARD_W = 220;

function ChordPopover({ anchor, onEnter, onLeave, onClose }: { anchor: Anchor; onEnter: () => void; onLeave: () => void; onClose: () => void }) {
  const voicings = chordVoicings(anchor.name);
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 240;
    const r = anchor.rect;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - CARD_W / 2), window.innerWidth - CARD_W - 8);
    const above = r.top - h - 8;
    setPos({ left, top: above >= 8 ? above : r.bottom + 8 });
  }, [anchor]);

  useEffect(() => {
    const close = () => onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const outside = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node) || (e.target instanceof Element && e.target.closest("[data-chord]"))) return;
      onClose();
    };
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
    };
  }, [onClose]);

  const v = voicings[i];
  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={`Acorde ${anchor.name}`}
      onPointerEnter={onEnter}
      onPointerLeave={(e) => e.pointerType === "mouse" && onLeave()}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: CARD_W }}
      className="fixed z-[80] flex flex-col items-center rounded-2xl border border-border bg-surface px-3 pb-2 pt-3 font-sans shadow-xl"
    >
      <p className="font-mono text-xl font-bold text-primary">{anchor.name}</p>
      {v ? (
        <>
          <ChordDiagram voicing={v} name={anchor.name} />
          {voicings.length > 1 && (
            <div className="mt-1 flex w-full items-center justify-between">
              <button
                type="button"
                aria-label="Posição anterior"
                onClick={() => setI((i - 1 + voicings.length) % voicings.length)}
                className="grid h-11 w-11 place-items-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-primary"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="whitespace-nowrap text-xs text-ink-muted [font-variant-numeric:lining-nums]">
                Posição {i + 1} de {voicings.length}
              </span>
              <button
                type="button"
                aria-label="Próxima posição"
                onClick={() => setI((i + 1) % voicings.length)}
                className="grid h-11 w-11 place-items-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-primary"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="py-6 text-center text-sm text-ink-muted">Desenho ainda não disponível para este acorde.</p>
      )}
    </div>,
    document.body,
  );
}
