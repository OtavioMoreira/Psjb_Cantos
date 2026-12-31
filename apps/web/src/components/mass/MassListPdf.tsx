"use client";

import { useState } from "react";
import { FileDown, ListMusic, Loader2, Share2 } from "lucide-react";
import type { Mass, Song } from "@/lib/types";
import { usePrefs } from "@/lib/store";
import { fetchSong, loadSongIndex } from "@/lib/useSongIndex";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

/** Índice do site + os cantos da missa que ainda não estão nele (aprovados e não publicados). */
async function songsFor(mass: Mass) {
  const index = await loadSongIndex();
  const byId = new Map<number, Song>(index.map((s) => [s.id, s]));
  const missing = [...new Set(mass.slots.flatMap((s) => s.items.map((i) => i.songId)))].filter((id) => !byId.has(id));
  for (const s of await Promise.all(missing.map(fetchSong))) if (s && !s.hidden) byId.set(s.id, s);
  return byId;
}

/**
 * "Lista de cantos (PDF)" no modal Compartilhar: 1 página com momento, número, título e tom, para o
 * grupo do WhatsApp. No celular, "Enviar" abre o compartilhamento do aparelho já com o arquivo.
 */
export function MassListPdf({ mass }: { mass: Mass }) {
  const prefs = usePrefs();
  const [busy, setBusy] = useState<"baixar" | "enviar" | null>(null);
  const count = mass.slots.reduce((n, s) => n + s.items.length, 0);
  const canShareFiles = typeof navigator !== "undefined" && "canShare" in navigator && navigator.canShare({ files: [new File([""], "x.pdf", { type: "application/pdf" })] });

  const make = async () => {
    const [byId, { generateMassListPdf }] = await Promise.all([songsFor(mass), import("@/lib/massListPdf")]);
    return generateMassListPdf(mass, byId, prefs.preferFlats);
  };

  const download = async () => {
    setBusy("baixar");
    try {
      const { blob, filename } = await make();
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: filename });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast(`PDF pronto: ${filename}`);
    } catch {
      toast("Não foi possível gerar o PDF. Verifique sua conexão e tente de novo.");
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy("enviar");
    try {
      const { blob, filename } = await make();
      const file = new File([blob], filename, { type: "application/pdf" });
      await navigator.share({ files: [file], title: mass.name || "Missa" });
    } catch (err) {
      // Fechar a janela de compartilhar não é erro.
      if ((err as Error)?.name !== "AbortError") toast("Não foi possível enviar. Use “Baixar” e anexe o arquivo.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-5 rounded-[12px] border border-border bg-surface-2 p-3 sm:p-4" aria-labelledby="list-pdf-title">
      <h3 id="list-pdf-title" className="flex items-center gap-2 text-sm font-semibold">
        <ListMusic size={16} className="text-gold-ink" /> Lista de cantos (PDF)
      </h3>
      <p className="mt-1 text-sm text-ink-muted">
        Uma página com o momento, o número, o título, o tom e a observação de cada canto, para mandar no grupo do WhatsApp.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {canShareFiles && (
          <Button className="min-h-11 flex-1 sm:flex-none" disabled={count === 0 || busy !== null} onClick={share}>
            {busy === "enviar" ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />} Enviar
          </Button>
        )}
        <Button variant="secondary" className="min-h-11 flex-1 sm:flex-none" disabled={count === 0 || busy !== null} onClick={download}>
          {busy === "baixar" ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} Baixar
        </Button>
      </div>
      {count === 0 && <p className="mt-2 text-xs text-ink-muted">Escolha ao menos um canto para gerar a lista.</p>}
    </section>
  );
}
