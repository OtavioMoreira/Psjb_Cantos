"use client";

import { useRef } from "react";
import { Bold, Italic, Underline } from "lucide-react";
import { isChordLine } from "@/lib/chords";
import { toggleMark, type Marker } from "@/lib/inline";

const TOOLS: { marker: Marker; key: string; label: string; Icon: typeof Bold }[] = [
  { marker: "**", key: "b", label: "Negrito", Icon: Bold },
  { marker: "*", key: "i", label: "Itálico", Icon: Italic },
  { marker: "__", key: "u", label: "Sublinhado", Icon: Underline },
];

/**
 * Letra e cifra em texto, com negrito, itálico e sublinhado (botões ou Ctrl+B/I/U).
 * A formatação vira marcadores no texto (**…**, *…*, __…__), que não contam na posição dos acordes.
 */
export function LyricsEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const pending = useRef(0);

  const apply = (marker: Marker) => {
    const el = ref.current;
    if (!el) return;
    const r = toggleMark(el.value, el.selectionStart, el.selectionEnd, marker, isChordLine);
    if (r.value === el.value) return;
    // Troca só o trecho que mudou com insertText, para o Ctrl+Z do navegador desfazer.
    let a = 0;
    while (a < r.value.length && r.value[a] === el.value[a]) a++;
    let b = 0;
    while (b < el.value.length - a && b < r.value.length - a && r.value[r.value.length - 1 - b] === el.value[el.value.length - 1 - b]) b++;
    el.focus();
    el.setSelectionRange(a, el.value.length - b);
    const ok = document.execCommand?.("insertText", false, r.value.slice(a, r.value.length - b));
    if (pending.current) cancelAnimationFrame(pending.current);
    pending.current = 0;
    if (ok && el.value === r.value) {
      // Na hora: um ajuste atrasado desfaria uma seleção nova feita logo em seguida.
      el.setSelectionRange(r.start, r.end);
    } else {
      onChange(r.value);
      pending.current = requestAnimationFrame(() => {
        pending.current = 0;
        el.setSelectionRange(r.start, r.end);
      });
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-[8px] border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-gold/40">
      <div role="toolbar" aria-label="Formatação da letra" className="flex items-center gap-1 border-b border-border bg-surface-2 px-1.5 py-1">
        {TOOLS.map(({ marker, key, label, Icon }) => (
          <button
            key={marker}
            type="button"
            title={`${label} (Ctrl+${key.toUpperCase()} ou ⌘${key.toUpperCase()})`}
            aria-label={label}
            // Não tira o foco da letra (a seleção continua lá).
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => apply(marker)}
            className="flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-surface hover:text-primary">
            <Icon size={18} />
          </button>
        ))}
        <span className="ml-2 hidden text-xs text-ink-muted sm:inline">Selecione o trecho da letra e escolha a formatação.</span>
      </div>
      <textarea
        ref={ref}
        aria-label="Letra e cifra"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
          const tool = TOOLS.find((t) => t.key === e.key.toLowerCase());
          if (!tool) return;
          e.preventDefault();
          apply(tool.marker);
        }}
        rows={18}
        spellCheck={false}
        className="block w-full bg-surface p-3 font-mono text-sm leading-6 outline-none"
      />
    </div>
  );
}
