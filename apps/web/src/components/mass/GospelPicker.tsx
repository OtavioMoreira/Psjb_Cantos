"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, Search, ServerOff, X } from "lucide-react";
import type { Gospel, Mass, MassSlot } from "@/lib/types";
import { api, API_ENABLED, ApiError } from "@/lib/api";
import { rememberGospel } from "@/lib/gospels";
import { formatDateShort } from "@/lib/liturgy";

/**
 * Seletor do momento Evangelho: lista os folhetos (PDF) cadastrados pelo admin, os mais próximos da
 * data da missa primeiro. Aqui não entram cantos.
 */
export function GospelPicker({ slot, mass, onPick, onClose }: { slot: MassSlot; mass: Mass; onPick: (g: Gospel) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ q: string; gospels: Gospel[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!API_ENABLED) return;
    let alive = true;
    const t = setTimeout(
      () =>
        api.gospels
          .list({ q: q.trim() || undefined, around: mass.date || undefined, pageSize: 30 })
          .then((r) => {
            if (!alive) return;
            r.gospels.forEach(rememberGospel);
            setResult({ q, gospels: r.gospels, total: r.total });
            setError(null);
          })
          .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Não foi possível carregar os evangelhos.")),
      q ? 250 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, mass.date]);

  const loading = API_ENABLED && !error && result?.q !== q;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">Escolher o folheto para</p>
          <p className="font-serif text-2xl font-semibold text-primary">{slot.label}</p>
        </div>
        <button aria-label="Fechar seletor" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2">
          <X size={22} />
        </button>
      </div>

      {!API_ENABLED ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-ink-muted">
          <ServerOff size={36} className="text-gold" />
          <p className="mt-3 font-serif text-2xl font-semibold text-ink">Disponível na versão com servidor</p>
          <p className="mt-2">Os folhetos do Evangelho são cadastrados pela coordenação no servidor. Nesta demonstração, eles não existem.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 border-b border-border px-4 py-3">
            <label className="relative block">
              <span className="sr-only">Buscar evangelho</span>
              <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar pelo nome (ex.: Advento)…"
                className="h-11 w-full rounded-[10px] border border-border bg-surface pl-10 pr-3 outline-none focus:border-primary focus:ring-2 focus:ring-gold/40"
              />
            </label>
            <p className="text-xs text-ink-muted" aria-live="polite">
              {loading ? "Carregando…" : result ? `${result.total} ${result.total === 1 ? "folheto" : "folhetos"}${mass.date ? ", os mais próximos da data da missa primeiro" : ""}` : ""}
            </p>
          </div>
          <ul className="flex-1 space-y-2 overflow-y-auto p-3">
            {error && <li className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{error}</li>}
            {loading && !result && (
              <li className="flex items-center justify-center gap-2 py-10 text-ink-muted">
                <Loader2 size={16} className="animate-spin" /> Carregando…
              </li>
            )}
            {result?.gospels.map((g) => {
              const on = slot.gospelId === g.id;
              return (
                <li key={g.id} className={`flex items-center gap-3 rounded-[10px] border p-3 ${on ? "border-primary bg-primary-soft" : "border-border bg-surface"}`}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gold-ink [font-variant-numeric:lining-nums]">{formatDateShort(g.date)} {g.date.slice(0, 4)}</p>
                    <p className="font-serif text-lg font-semibold leading-tight">{g.title}</p>
                  </div>
                  {g.pdfUrl && (
                    <a
                      href={g.pdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Abrir o folheto ${g.title}`}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-primary"
                    >
                      <ExternalLink size={18} />
                    </a>
                  )}
                  <button
                    onClick={() => onPick(g)}
                    disabled={on}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] bg-primary-solid px-3 text-sm font-semibold text-[#FFFDF8] hover:bg-primary-hover disabled:bg-transparent disabled:text-primary"
                  >
                    {on ? (
                      <>
                        <Check size={16} /> Escolhido
                      </>
                    ) : (
                      "Escolher"
                    )}
                  </button>
                </li>
              );
            })}
            {result && result.gospels.length === 0 && (
              <li className="px-2 py-10 text-center text-ink-muted">
                {q ? "Nenhum folheto com esse nome." : "Nenhum folheto cadastrado ainda. A coordenação cadastra em Administração › Evangelhos."}
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
