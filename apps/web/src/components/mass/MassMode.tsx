"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Expand, FileMusic, Guitar, Headphones, List, MicVocal, Minus, Moon, Pause, Play, Plus, Shrink, SlidersHorizontal, Sun, SunDim, X } from "lucide-react";
import type { MassItem, MassSlot } from "@/lib/types";
import { saveMass, setPrefs, useCanEditMass, usePrefs, useMasses } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useSongMap } from "@/lib/useSongIndex";
import { keyLabel, wrapSemitones } from "@/lib/chords";
import { formatNumber } from "@/lib/liturgy";
import { ChordSheet } from "@/components/song/ChordSheet";
import { Cross } from "@/components/ui/Ornament";
import { massEditUrl } from "@/lib/routes";
import { useOffline, useOfflineReady } from "@/lib/offline";
import { PdfScore } from "@/components/mass/PdfScore";
import { useGospels } from "@/lib/gospels";
import { gospelIdsOf } from "@/lib/massContent";
import { AUTO_SCROLL_DEFAULT, AUTO_SCROLL_FACTORS, autoScrollSpeed, clampScrollLevel } from "@/lib/autoScroll";

// Paletas próprias de alto contraste (ux.md §2.1)
const PALETTES = {
  dia: { bg: "#FFFFFF", ink: "#000000", chord: "#1F3D2B", ui: "#F3ECDD", muted: "#5B6159", line: "#E4DAC6", soft: "#E3ECE5", score: undefined, Icon: Sun, label: "Dia" },
  noite: { bg: "#000000", ink: "#F2E9D8", chord: "#F2B84B", ui: "#141414", muted: "#A9A294", line: "#2A2A2A", soft: "#1F2E25", score: "invert(0.92) hue-rotate(180deg)", Icon: Moon, label: "Noite" },
  sepia: { bg: "#F4ECD8", ink: "#2B2118", chord: "#7A1F1F", ui: "#E8DCC0", muted: "#6B5B45", line: "#D8C9A6", soft: "#E8DCC0", score: "sepia(0.45) brightness(0.97)", Icon: SunDim, label: "Sépia" },
} as const;

// Salmo e Aclamação vêm da diocese com a melodia na partitura: nesses momentos, o PDF aparece no lugar da letra.
const SCORE_MOMENTS = new Set<string>(["salmo", "aclamacao"]);


/** Um canto, ou o folheto do Evangelho (PDF, sem tom nem letra). */
interface Step {
  slot: MassSlot;
  item?: MassItem;
  gospelId?: number;
}

type WakeLockSentinelLike = { release: () => Promise<void> };

export function MassMode() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const hydrated = useHydrated();
  const stored = useMasses().find((m) => m.id === id);
  const canEdit = useCanEditMass(stored);
  // Quem só recebeu a missa muda o tom só neste aparelho, enquanto estiver aqui (não salva na missa).
  const [localTone, setLocalTone] = useState<Record<string, number>>({});
  const mass = useMemo(
    () =>
      stored && {
        ...stored,
        slots: stored.slots.map((s) => ({
          ...s,
          items: s.items.map((it) => ({ ...it, transpose: localTone[`${s.id}:${it.songId}`] ?? it.transpose })),
        })),
      },
    [stored, localTone],
  );
  const prefs = usePrefs();
  // Índice do site + os cantos da missa que ainda não estão nele (aprovados e não publicados).
  const { songs, error, byId } = useSongMap(useMemo(() => (mass ? mass.slots.flatMap((s) => s.items.map((i) => i.songId)) : []), [mass]));
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [controls, setControls] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [wakeLockOk, setWakeLockOk] = useState<boolean | null>(null);
  const [wakeDismissed, setWakeDismissed] = useState(false);
  const [visited, setVisited] = useState<Set<number>>(new Set([0]));
  // Player do canto atual (ensaio, ou para puxar a melodia). Continua aberto ao trocar de canto.
  const [audioOpen, setAudioOpen] = useState(false);
  // Partitura ou letra no Salmo e na Aclamação (a escolha vale para os dois até sair do Modo Missa).
  const [preferScore, setPreferScore] = useState(true);
  const [failedScores, setFailedScores] = useState<Set<string>>(new Set());
  // 1º acorde de cada partitura (null = PDF sem acordes em texto, ex.: escaneado: aí não dá para trocar o tom).
  const [scoreKeys, setScoreKeys] = useState<Record<string, string | null>>({});
  const scroller = useRef<HTMLDivElement>(null);
  // Ajustes da letra (A−, A+, cifra, paleta): no celular ficam numa linha que abre pelo botão, para o título caber.
  const [tools, setTools] = useState(false);
  // Altura das barras de cima: elas ficam POR CIMA da letra (a letra usa a tela inteira e não pula quando
  // os controles somem ou voltam); a letra só começa abaixo delas.
  const [topPad, setTopPad] = useState(0);
  const overlayRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(() => setTopPad(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Rolagem automática: o botão ▶ só aparece se a letra passar da tela.
  const [autoScroll, setAutoScroll] = useState(false);
  const [canScroll, setCanScroll] = useState(false);

  // Guarda esta missa para abrir sem internet (página, scripts e índice de cantos; as missas já estão no aparelho).
  const offlineReady = useOfflineReady(Boolean(mass && songs));
  const offline = useOffline();

  const pal = PALETTES[prefs.massPalette];
  const fontSize = prefs.massFontSize;
  const showChords = prefs.massShowChords ?? true;
  const scrollLevel = clampScrollLevel(prefs.massScrollLevel);

  const steps: Step[] = useMemo(
    () =>
      mass
        ? mass.slots.flatMap((slot): Step[] =>
            slot.moment === "evangelho" ? (slot.gospelId ? [{ slot, gospelId: slot.gospelId }] : []) : slot.items.map((item) => ({ slot, item })),
          )
        : [],
    [mass],
  );
  const { byId: gospels, loading: gospelsLoading } = useGospels(useMemo(() => (mass ? gospelIdsOf(mass) : []), [mass]));
  const step = steps[index];
  const song = step?.item ? byId.get(step.item.songId) : undefined;
  const gospel = step?.gospelId ? gospels.get(step.gospelId) : undefined;
  const gospelUrl = gospel?.pdfUrl && !failedScores.has(gospel.pdfUrl) ? gospel.pdfUrl : null;
  const scorePdf = step && SCORE_MOMENTS.has(step.slot.moment) ? song?.media.partituraPdf ?? null : null;
  const scoreFailed = Boolean(scorePdf && failedScores.has(scorePdf));
  const scoreUrl = scorePdf && !scoreFailed ? scorePdf : null;
  const showScore = Boolean(scoreUrl && preferScore && !done);
  const onScoreError = useCallback((url: string) => setFailedScores((s) => new Set(s).add(url)), []);
  // O tom da partitura vem do 1º acorde do próprio PDF (fundamental + menor), para bater com o que aparece nela.
  const onScoreChords = useCallback(
    (url: string, first: string | null) => setScoreKeys((k) => ({ ...k, [url]: first?.match(/^[A-G][#b]?(m(?!aj))?/)?.[0] ?? null })),
    [],
  );
  const scoreKey = showScore && scoreUrl ? scoreKeys[scoreUrl] : null;
  // Tom: na partitura, só se ela tiver acordes em texto; na letra, só com a cifra à mostra.
  const tomKey = done ? null : showScore ? (scoreKey ?? null) : showChords ? (song?.key ?? null) : null;

  // Controles somem após 4s sem interação.
  const poke = useCallback(() => {
    setControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControls(false), 4000);
  }, []);
  const go = useCallback(
    (i: number) => {
      if (i >= steps.length) {
        setDone(true);
        return;
      }
      if (i < 0) return;
      setDone(false);
      setIndex(i);
      setVisited((v) => new Set(v).add(i));
      setDrawer(false);
      setAutoScroll(false);
      poke();
      scroller.current?.scrollTo({ top: 0 });
    },
    [steps.length, poke],
  );

  useEffect(() => {
    hideTimer.current = setTimeout(() => setControls(false), 4000);
    return () => clearTimeout(hideTimer.current);
  }, []);

  // Tem barra de rolagem? (muda com a fonte, a cifra, o giro da tela e a partitura carregando)
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const check = () => setCanScroll(el.scrollHeight - el.clientHeight > 8);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [song, gospel, index, done, showScore, showChords, fontSize]);

  // Rolagem automática: desce aos poucos, a cada quadro. Se a pessoa rolar com o dedo, continua de onde ela deixou.
  useEffect(() => {
    const el = scroller.current;
    if (!autoScroll || !el) return;
    let pos = el.scrollTop;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (Math.abs(el.scrollTop - pos) > 2) pos = el.scrollTop;
      const max = el.scrollHeight - el.clientHeight;
      if (pos >= max - 1) {
        setAutoScroll(false);
        return;
      }
      pos = Math.min(max, pos + autoScrollSpeed(max, scrollLevel) * dt);
      el.scrollTop = pos;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [autoScroll, scrollLevel]);

  // Teclado e pedal Bluetooth (envia setas / PageUp / PageDown).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown"].includes(e.key)) go(index + 1);
      else if (["ArrowLeft", "PageUp"].includes(e.key)) go(index - 1);
      else if (e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        scroller.current?.scrollBy({ top: scroller.current.clientHeight * 0.85, behavior: "smooth" });
      } else if (e.key === "ArrowUp") scroller.current?.scrollBy({ top: -scroller.current.clientHeight * 0.85, behavior: "smooth" });
      else if (e.key === "Escape") setDrawer(false);
      else if (e.key === "p" || e.key === "P") setAutoScroll((v) => !v);
      poke();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, poke]);

  // Tela sempre acesa (Wake Lock API).
  useEffect(() => {
    let lock: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } };
    const request = async () => {
      try {
        if (!nav.wakeLock) return setWakeLockOk(false);
        lock = await nav.wakeLock.request("screen");
        setWakeLockOk(true);
      } catch {
        setWakeLockOk(false);
      }
    };
    request();
    const onVis = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  // Entra em tela cheia no primeiro toque ou tecla (o navegador exige um gesto). Se a pessoa sair, não força de novo.
  useEffect(() => {
    const enter = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      window.removeEventListener("pointerdown", enter);
      window.removeEventListener("keydown", enter);
    };
    window.addEventListener("pointerdown", enter);
    window.addEventListener("keydown", enter);
    return () => {
      window.removeEventListener("pointerdown", enter);
      window.removeEventListener("keydown", enter);
    };
  }, []);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Swipe horizontal (ignora rolagem vertical).
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY, t: Date.now() };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    if (!s) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - s.x;
    const dy = p.clientY - s.y;
    const fast = Math.abs(dx) / Math.max(1, Date.now() - s.t) > 0.3;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && fast) go(index + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  const setTranspose = (delta: number) => {
    if (!mass || !step?.item) return;
    const item = step.item;
    if (!canEdit) {
      setLocalTone((t) => ({ ...t, [`${step.slot.id}:${item.songId}`]: wrapSemitones(item.transpose + delta) }));
      return;
    }
    saveMass({
      ...mass,
      slots: mass.slots.map((s) =>
        s.id === step.slot.id
          ? { ...s, items: s.items.map((it) => (it.songId === item.songId ? { ...it, transpose: wrapSemitones(it.transpose + delta) } : it)) }
          : s,
      ),
    });
  };

  const cyclePalette = () => {
    const order = ["dia", "noite", "sepia"] as const;
    setPrefs({ massPalette: order[(order.indexOf(prefs.massPalette) + 1) % 3] });
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const style = { background: pal.bg, color: pal.ink, "--mm-chord": pal.chord } as React.CSSProperties;

  if (!hydrated || (!songs && !error)) {
    return (
      <div className="grid min-h-screen place-items-center" style={style}>
        <Cross size={24} className="animate-pulse" />
      </div>
    );
  }
  if (!mass || steps.length === 0 || error) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center" style={style}>
        <div>
          <p className="font-serif text-3xl font-semibold">{error ? "Não conseguimos carregar os cantos." : !mass ? "Missa não encontrada." : "Esta missa ainda não tem cantos."}</p>
          <Link href={mass ? massEditUrl(mass.id) : "/painel/missas"} className="mt-6 inline-block text-lg font-semibold underline underline-offset-4">
            {mass ? "Escolher cantos" : "Ver minhas missas"}
          </Link>
        </div>
      </div>
    );
  }

  const audioButton = !done && song?.media.audio && (
    <button
      aria-label={audioOpen ? "Fechar o áudio" : "Ouvir o áudio deste canto"}
      aria-pressed={audioOpen}
      onClick={() => setAudioOpen((v) => !v)}
      className="grid h-14 w-14 shrink-0 place-items-center rounded-full transition active:scale-95"
      style={audioOpen ? { background: pal.soft, color: pal.chord } : undefined}
    >
      <Headphones size={22} />
    </button>
  );

  const playing = autoScroll && canScroll && !done;
  const setScrollLevel = (delta: number) =>
    setPrefs({ massScrollLevel: clampScrollLevel(scrollLevel + delta) });

  const prev = steps[index - 1];
  const next = steps[index + 1];
  const btn = "grid h-14 w-14 place-items-center rounded-full transition active:scale-95";

  const letterTools = (
    <>
      <button aria-label="Diminuir letra" onClick={() => setPrefs({ massFontSize: Math.max(18, fontSize - 2) })} className={`${btn} text-sm font-bold`}>
        A−
      </button>
      <button aria-label="Aumentar letra" onClick={() => setPrefs({ massFontSize: Math.min(56, fontSize + 2) })} className={`${btn} text-lg font-bold`}>
        A+
      </button>
      <button
        aria-label={showChords ? "Mostrar só a letra" : "Mostrar cifra"}
        title={showChords ? "Só letra" : "Cifra"}
        onClick={() => setPrefs({ massShowChords: !showChords })}
        className={btn}
      >
        {showChords ? <MicVocal size={22} /> : <Guitar size={22} />}
      </button>
      <button aria-label={`Paleta: ${pal.label}. Trocar`} onClick={cyclePalette} className={btn}>
        <pal.Icon size={22} />
      </button>
    </>
  );

  const roteiro = (
    <nav aria-label="Roteiro da missa" className="flex h-full flex-col">
      <p className="px-4 pb-2 pt-4 text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: pal.muted }}>
        Roteiro
      </p>
      <ol className="flex-1 overflow-y-auto px-2 pb-4">
        {steps.map((s, i) => {
          const title = s.item ? byId.get(s.item.songId)?.title : s.gospelId ? gospels.get(s.gospelId)?.title : undefined;
          const current = i === index && !done;
          return (
            <li key={`${s.slot.id}-${s.item?.songId ?? "folheto"}`}>
              <button
                onClick={() => go(i)}
                aria-current={current ? "step" : undefined}
                className="flex min-h-14 w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left"
                style={current ? { background: pal.soft } : undefined}
              >
                <span className="w-6 text-center font-serif text-lg font-semibold" style={{ color: pal.chord }}>
                  {current ? "▶" : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
                    {s.slot.label}
                  </span>
                  <span className="block truncate text-[15px] font-medium">{title}</span>
                </span>
                {visited.has(i) && !current && <span style={{ color: pal.muted }}>✓</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  return (
    <div className="fixed inset-0 flex select-none flex-col" style={style} onPointerDown={poke}>
      <div className="flex min-h-0 flex-1">
        {/* Roteiro lateral (paisagem / telas largas) */}
        {sidebar && (
          <aside className="hidden w-[260px] shrink-0 border-r lg:block" style={{ borderColor: pal.line, background: pal.ui }}>
            {roteiro}
          </aside>
        )}

        <div className="relative flex min-w-0 flex-1 flex-col">
          <div ref={overlayRef} className="pointer-events-none absolute inset-x-0 top-0 z-10">
            {/* Barras de cima: somem com os controles, e a letra continua no lugar */}
            <div className={`transition duration-300 ${controls ? "pointer-events-auto opacity-100" : "-translate-y-2 opacity-0"}`} style={{ background: pal.bg }}>
          <header className="flex items-center gap-2 border-b px-3 py-2 sm:px-4" style={{ borderColor: pal.line }}>
            <button aria-label="Abrir roteiro" onClick={() => (window.matchMedia("(min-width: 1024px)").matches ? setSidebar((v) => !v) : setDrawer(true))} className={btn}>
              <List size={24} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] sm:text-sm" style={{ color: pal.muted }}>
                {done ? "Fim" : `${step.slot.label} · ${index + 1}/${steps.length}`}
              </p>
              <h1 className="truncate font-serif text-xl font-semibold leading-tight sm:text-2xl">{done ? mass.name : song?.title ?? gospel?.title}</h1>
            </div>
            {tomKey && step?.item && (
              <div className="hidden items-center gap-1 lg:flex" aria-label="Tom">
                <button aria-label="Descer meio tom" onClick={() => setTranspose(-1)} className={btn}>
                  <Minus size={22} />
                </button>
                <span className="min-w-[6.5rem] text-center text-sm font-semibold" aria-live="polite">
                  {keyLabel(tomKey, step.item.transpose, prefs.preferFlats)}
                </span>
                <button aria-label="Subir meio tom" onClick={() => setTranspose(1)} className={btn}>
                  <Plus size={22} />
                </button>
              </div>
            )}
            {/* No celular, o botão fica no rodapé (não cabe no cabeçalho em 360 px). */}
            {audioButton && <span className="hidden sm:contents">{audioButton}</span>}
            {!done && scoreUrl && (
              <button
                aria-label={preferScore ? "Mostrar a letra" : "Mostrar a partitura"}
                aria-pressed={preferScore}
                title={preferScore ? "Letra" : "Partitura"}
                onClick={() => setPreferScore((v) => !v)}
                className={btn}
                style={preferScore ? { background: pal.soft, color: pal.chord } : undefined}
              >
                <FileMusic size={22} />
              </button>
            )}
            <span className="hidden sm:contents">{letterTools}</span>
            <button
              aria-label="Ajustes da letra"
              aria-expanded={tools}
              onClick={() => setTools((v) => !v)}
              className={`${btn} sm:hidden`}
              style={tools ? { background: pal.soft, color: pal.chord } : undefined}
            >
              <SlidersHorizontal size={22} />
            </button>
            <button aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"} onClick={toggleFullscreen} className={`${btn} hidden sm:grid`}>
              {fullscreen ? <Shrink size={22} /> : <Expand size={22} />}
            </button>
            <button aria-label="Sair do Modo Missa" onClick={() => router.push(massEditUrl(mass.id))} className={btn}>
              <X size={24} />
            </button>
          </header>

          {/* Celular: A−, A+, cifra e paleta numa linha própria, aberta pelo botão de ajustes. */}
          {tools && (
            <div className="flex items-center justify-around border-b sm:hidden" style={{ borderColor: pal.line }}>
              {letterTools}
            </div>
          )}

          {/* Tom no retrato/celular */}
          {tomKey && step?.item && (
            <div className="flex items-center justify-center gap-2 border-b py-1 lg:hidden" style={{ borderColor: pal.line }}>
              <button aria-label="Descer meio tom" onClick={() => setTranspose(-1)} className={btn}>
                <Minus size={20} />
              </button>
              <span className="text-sm font-semibold">Tom: {keyLabel(tomKey, step.item.transpose, prefs.preferFlats)}</span>
              <button aria-label="Subir meio tom" onClick={() => setTranspose(1)} className={btn}>
                <Plus size={20} />
              </button>
            </div>
          )}

            </div>

            {/* Áudio do canto atual: fica visível mesmo quando os controles somem */}
            {audioOpen && !done && song?.media.audio && (
              <div className="pointer-events-auto">
                <MassAudio key={song.media.audio} src={song.media.audio} pal={pal} />
              </div>
            )}
          </div>

          {/* Letra: começa abaixo das barras de cima e rola por baixo delas */}
          <div
            ref={scroller}
            className="flex-1 overflow-y-auto overscroll-contain"
            style={{ paddingTop: topPad }}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {done ? (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <Cross size={28} className="mx-auto" />
                  <p className="mt-6 font-serif text-4xl font-semibold">Missa concluída.</p>
                  <p className="mt-2 font-serif text-2xl italic" style={{ color: pal.muted }}>
                    Deus seja louvado!
                  </p>
                  <div className="mt-10 flex flex-wrap justify-center gap-3">
                    <button onClick={() => go(0)} className="min-h-14 rounded-[10px] border px-6 text-lg font-semibold" style={{ borderColor: pal.line }}>
                      Recomeçar
                    </button>
                    <Link href="/painel" className="grid min-h-14 place-items-center rounded-[10px] px-6 text-lg font-semibold" style={{ background: pal.chord, color: pal.bg }}>
                      Voltar ao painel
                    </Link>
                  </div>
                </div>
              </div>
            ) : song ? (
              <div key={index} className="animate-fade-in mx-auto max-w-5xl px-5 py-6 sm:px-10 sm:py-8">
                <h2 className="font-sans font-bold leading-tight" style={{ fontSize: Math.round(fontSize * 1.2) }}>
                  {song.title}
                </h2>
                <p className="mb-5 mt-1 text-sm" style={{ color: pal.muted }}>
                  {formatNumber(song.number)}
                  {song.composer && ` · ${song.composer}`}
                </p>
                {step.item?.note?.trim() && (
                  <p
                    className="mb-5 whitespace-pre-line break-words rounded-r-[10px] border-l-4 px-4 py-2.5 font-semibold leading-snug"
                    style={{ borderColor: pal.chord, background: pal.soft, fontSize: Math.max(16, Math.round(fontSize * 0.75)) }}
                  >
                    <span className="block text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
                      Observação
                    </span>
                    {step.item.note.trim()}
                  </p>
                )}
                {scoreFailed && (
                  <p className="mb-4 text-sm" style={{ color: pal.muted }}>
                    Não conseguimos abrir a partitura agora. Mostrando a letra.
                  </p>
                )}
                {showScore && scoreUrl ? (
                  <PdfScore
                    key={scoreUrl}
                    src={scoreUrl}
                    title={song.title}
                    filter={pal.score}
                    transpose={step.item?.transpose ?? 0}
                    preferFlats={prefs.preferFlats}
                    onError={onScoreError}
                    onChords={onScoreChords}
                  />
                ) : (
                  <ChordSheet
                    lyrics={song.lyrics}
                    transpose={step.item?.transpose ?? 0}
                    fontSize={fontSize}
                    preferFlats={prefs.preferFlats}
                    showChords={showChords}
                    plain
                    chordClassName="[color:var(--mm-chord)]"
                  />
                )}
                <div className="h-24" />
              </div>
            ) : step?.gospelId ? (
              // Evangelho: o folheto em PDF, todas as páginas na largura da tela.
              <div key={index} className="animate-fade-in mx-auto max-w-5xl px-5 py-6 sm:px-10 sm:py-8">
                <h2 className="font-sans font-bold leading-tight" style={{ fontSize: Math.round(fontSize * 1.2) }}>
                  {gospel?.title ?? step.slot.label}
                </h2>
                <p className="mb-5 mt-1 text-sm" style={{ color: pal.muted }}>
                  Folheto da missa
                </p>
                {gospelUrl ? (
                  <PdfScore key={gospelUrl} src={gospelUrl} title={gospel!.title} filter={pal.score} onError={onScoreError} />
                ) : gospelsLoading ? (
                  <Cross size={24} className="mx-auto animate-pulse" />
                ) : (
                  <p className="text-lg" style={{ color: pal.muted }}>
                    Não conseguimos abrir o folheto agora. Verifique a internet e tente de novo.
                  </p>
                )}
                <div className="h-24" />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Navegação inferior */}
      {/* No celular a barra fica por cima da letra e some com os controles (a letra ganha a tela toda);
          do tablet em diante continua no lugar, esmaecida. */}
      <footer
        className={`flex h-[76px] shrink-0 items-center gap-2 border-t px-2 transition-opacity duration-300 max-sm:absolute max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-10 sm:px-4 ${
          controls ? "opacity-100" : "max-sm:pointer-events-none max-sm:opacity-0 sm:opacity-40"
        }`}
        style={{ borderColor: pal.line, background: pal.ui }}
      >
        <button
          onClick={() => go(done ? steps.length - 1 : index - 1)}
          disabled={!done && !prev}
          className="flex h-14 min-w-0 flex-1 items-center gap-2 rounded-[10px] px-3 text-left disabled:opacity-30 sm:flex-none sm:basis-[240px]"
        >
          <ChevronLeft size={28} className="shrink-0" />
          <span className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
              Anterior
            </span>
            <span className="block truncate font-semibold">{done ? steps.at(-1)?.slot.label : prev?.slot.label ?? "—"}</span>
          </span>
        </button>
        {audioButton && <span className="contents sm:hidden">{audioButton}</span>}
        <div className="hidden flex-1 items-center justify-center gap-0.5 sm:flex" aria-hidden>
          {steps.map((_, i) => (
            <button key={i} tabIndex={-1} onClick={() => go(i)} className="grid h-8 min-w-6 place-items-center">
              <span
                className="block h-3 rounded-full transition-all"
                style={{ width: i === index && !done ? 24 : 12, background: i === index && !done ? pal.chord : visited.has(i) ? pal.muted : pal.line }}
              />
            </button>
          ))}
        </div>
        <button
          onClick={() => go(index + 1)}
          disabled={done}
          className="flex h-14 min-w-0 flex-1 items-center justify-end gap-2 rounded-[10px] px-3 text-right disabled:opacity-30 sm:flex-none sm:basis-[240px]"
          style={!done ? { background: pal.soft } : undefined}
        >
          <span className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
              Próximo
            </span>
            <span className="block truncate font-semibold">{done ? "—" : next ? next.slot.label : "Fim ✣"}</span>
          </span>
          <ChevronRight size={28} className="shrink-0" />
        </button>
      </footer>

      {offline && (
        <p
          role="status"
          className="pointer-events-none absolute left-3 top-[76px] rounded-full px-3 py-1 text-xs font-semibold shadow-card"
          style={{ background: pal.ui, color: pal.muted }}
        >
          {offlineReady === "pronto" ? "Sem internet · disponível offline ✓" : "Sem internet"}
        </p>
      )}

      {/* Rolagem automática: ▶/⏸ e velocidade juntos, com os controles, quando a letra passa da tela */}
      {!done && canScroll && controls && (
        <div
          role="group"
          aria-label="Rolagem automática"
          className={`absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full px-1 shadow-raised ${
            wakeLockOk === false && !wakeDismissed ? "bottom-[148px]" : "bottom-[84px]"
          }`}
          style={{ background: pal.ui, color: pal.ink }}
        >
          <button aria-label="Rolar mais devagar" onClick={() => setScrollLevel(-1)} disabled={scrollLevel <= 1} className={`${btn} disabled:opacity-30`}>
            <Minus size={20} />
          </button>
          <button
            aria-label={playing ? "Pausar a rolagem automática" : "Rolar a letra automaticamente"}
            aria-pressed={playing}
            onClick={() => setAutoScroll((v) => !v)}
            className="flex h-14 items-center gap-2 rounded-full px-4 transition active:scale-95"
            style={playing ? { background: pal.soft, color: pal.chord } : undefined}
          >
            {playing ? <Pause size={22} /> : <Play size={22} />}
            <span className="text-left leading-tight">
              <span className="block whitespace-nowrap text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
                {playing ? "Rolando" : "Rolar"}
                {scrollLevel === AUTO_SCROLL_DEFAULT && " · padrão"}
              </span>
              <span className="block text-sm font-semibold" aria-live="polite">
                Velocidade {scrollLevel}
              </span>
            </span>
          </button>
          <button aria-label="Rolar mais rápido" onClick={() => setScrollLevel(1)} disabled={scrollLevel >= AUTO_SCROLL_FACTORS.length} className={`${btn} disabled:opacity-30`}>
            <Plus size={20} />
          </button>
        </div>
      )}

      {wakeLockOk === false && controls && !wakeDismissed && (
        <button
          onClick={() => setWakeDismissed(true)}
          className="absolute bottom-[84px] left-1/2 flex w-[90%] max-w-md -translate-x-1/2 items-center gap-3 rounded-[10px] px-4 py-2 text-left text-xs shadow-raised"
          style={{ background: pal.ui, color: pal.muted }}
        >
          <span className="flex-1">Seu aparelho pode apagar a tela. Desative o bloqueio automático nas configurações.</span>
          <X size={16} className="shrink-0" aria-label="Fechar aviso" />
        </button>
      )}

      {drawer && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Roteiro">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
          <div className="animate-fade-in absolute inset-y-0 left-0 w-[85vw] max-w-[340px]" style={{ background: pal.ui, color: pal.ink }}>
            {roteiro}
          </div>
        </div>
      )}

    </div>
  );
}

/** Player compacto do Modo Missa, nas cores da paleta. Trocar de canto troca o áudio (e para o anterior). */
function MassAudio({ src, pal }: { src: string; pal: (typeof PALETTES)[keyof typeof PALETTES] }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate;
  }, [rate]);
  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-4" style={{ borderColor: pal.line, background: pal.ui }}>
      <audio ref={ref} controls preload="none" src={src} className="h-11 min-w-0 flex-1 basis-60" />
      <div className="flex items-center gap-1" role="group" aria-label="Velocidade">
        {[0.75, 1, 1.25].map((r) => (
          <button
            key={r}
            aria-pressed={rate === r}
            onClick={() => setRate(r)}
            className="min-h-11 min-w-11 rounded-full px-2 text-sm font-semibold"
            style={rate === r ? { background: pal.soft, color: pal.chord } : { color: pal.muted }}
          >
            {String(r).replace(".", ",")}×
          </button>
        ))}
      </div>
    </div>
  );
}
