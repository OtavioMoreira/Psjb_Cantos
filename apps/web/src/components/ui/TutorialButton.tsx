"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { READY, TUTORIALS, tutorialPoster, tutorialVideo, type TutorialId } from "@/lib/tutorials";
import { Modal } from "./Modal";

/** Botão "Como usar" no topo da seção: abre o vídeo tutorial dela. Sem vídeo pronto, não aparece. */
export function TutorialButton({ id, className = "" }: { id: TutorialId; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!READY.includes(id)) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-primary hover:border-primary ${className}`}
      >
        <PlayCircle size={18} className="text-gold-ink" /> Como usar
      </button>
      {open && (
        <Modal title={`Como usar: ${TUTORIALS[id]}`} onClose={() => setOpen(false)} wide>
          {/* O vídeo só é baixado quando a pessoa abre o tutorial. */}
          <video src={tutorialVideo(id)} poster={tutorialPoster(id)} controls autoPlay playsInline preload="none" className="aspect-video w-full rounded-[10px] bg-black" />
        </Modal>
      )}
    </>
  );
}
