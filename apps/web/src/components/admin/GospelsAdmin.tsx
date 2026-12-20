"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Check, ExternalLink, FileUp, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api, ApiError, type GospelPage } from "@/lib/api";
import type { Gospel } from "@/lib/types";
import { formatDateShort, todayIso } from "@/lib/liturgy";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { AdminTitle } from "./AdminShell";

const input =
  "h-11 w-full min-w-0 rounded-[10px] border border-border bg-surface px-3 outline-none focus:border-primary focus:ring-2 focus:ring-gold/40";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Não foi possível agora. Tente de novo.");

/** Evangelhos: o folheto da missa em PDF. Só aparece no momento "Evangelho" das missas. */
export function GospelsAdmin() {
  const [q, setQ] = useState("");
  const [data, setData] = useState<GospelPage | null>(null);
  const [editing, setEditing] = useState<Gospel | null>(null);
  const [removing, setRemoving] = useState<Gospel | null>(null);

  const load = useCallback((search: string) => api.admin.gospels({ q: search.trim() || undefined, pageSize: 100 }).then(setData).catch(() => setData({ gospels: [], total: 0, page: 1, pageSize: 100 })), []);
  useEffect(() => {
    const t = setTimeout(() => void load(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, load]);

  return (
    <div className="max-w-[820px]">
      <AdminTitle
        title="Evangelhos"
        description="O folheto da missa em PDF. Cadastre o título, a data e o arquivo: na missa, o momento Evangelho mostra só estes folhetos (os mais próximos da data da missa primeiro), e o Modo Missa abre o PDF."
      />

      <GospelForm key="novo" onSaved={() => void load(q)} />

      <label className="relative mt-8 block">
        <span className="sr-only">Buscar evangelho</span>
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo título…" className={`${input} pl-10`} />
      </label>

      {!data ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 size={14} className="animate-spin" /> Carregando…
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-[16px] border border-border bg-surface shadow-card">
          {data.gospels.map((g) => (
            <li key={g.id} className="flex min-h-16 items-center gap-2 px-4 py-2">
              <BookOpen size={20} className="shrink-0 text-gold-ink" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{g.title}</span>
                <span className="text-xs text-ink-muted [font-variant-numeric:lining-nums]">
                  {formatDateShort(g.date)} {g.date.slice(0, 4)}
                  {!g.pdfUrl && <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 font-semibold text-gold-ink">Sem PDF: não aparece nas missas</span>}
                </span>
              </span>
              {g.pdfUrl && (
                <a href={g.pdfUrl} target="_blank" rel="noreferrer" aria-label={`Abrir o PDF de ${g.title}`} className="grid h-11 w-11 place-items-center rounded-full text-ink-muted hover:bg-surface-2">
                  <ExternalLink size={16} />
                </a>
              )}
              <button onClick={() => setEditing(g)} aria-label={`Editar ${g.title}`} className="grid h-11 w-11 place-items-center rounded-full text-ink-muted hover:bg-surface-2">
                <Pencil size={16} />
              </button>
              <button onClick={() => setRemoving(g)} aria-label={`Excluir ${g.title}`} className="grid h-11 w-11 place-items-center rounded-full text-danger hover:bg-danger/10">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
          {data.gospels.length === 0 && <li className="p-6 text-center text-sm text-ink-muted">{q ? "Nenhum evangelho com esse título." : "Nenhum evangelho cadastrado ainda."}</li>}
        </ul>
      )}

      {editing && (
        <Modal title="Editar evangelho" onClose={() => setEditing(null)}>
          <GospelForm
            gospel={editing}
            onSaved={() => {
              setEditing(null);
              void load(q);
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {removing && (
        <ConfirmRemove
          gospel={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            setRemoving(null);
            void load(q);
          }}
        />
      )}
    </div>
  );
}

/** Novo evangelho (sem `gospel`) ou edição. O PDF é obrigatório no cadastro e opcional na edição (troca o atual). */
function GospelForm({ gospel, onSaved, onCancel }: { gospel?: Gospel; onSaved: () => void; onCancel?: () => void }) {
  const [title, setTitle] = useState(gospel?.title ?? "");
  const [date, setDate] = useState(gospel?.date ?? todayIso());
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ready = title.trim().length > 0 && Boolean(date) && (Boolean(gospel) || Boolean(file));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy("Salvando…");
    try {
      const saved = gospel
        ? await api.admin.updateGospel(gospel.id, { title: title.trim(), date })
        : await api.admin.createGospel({ title: title.trim(), date });
      if (file) {
        setBusy("Enviando o PDF…");
        try {
          await api.admin.uploadGospelPdf(saved.id, file, (pct) => setBusy(`Enviando ${pct}%`));
        } catch (err) {
          // O evangelho ficou salvo: avisa e deixa enviar o PDF de novo pela edição.
          toast(`“${saved.title}” foi salvo, mas o PDF não foi enviado: ${message(err)}`);
          onSaved();
          return;
        }
      }
      toast(gospel ? "Evangelho atualizado." : `“${saved.title}” cadastrado.`);
      if (!gospel) {
        setTitle("");
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      }
      onSaved();
    } catch (err) {
      toast(message(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <form onSubmit={submit} className={gospel ? "space-y-4" : "mt-6 space-y-4 rounded-[16px] border border-border bg-surface p-4 shadow-card sm:p-5"}>
      {!gospel && <p className="font-serif text-xl font-semibold">Novo evangelho</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
        <label className="block min-w-0">
          <span className="mb-1.5 block text-sm font-medium">Título</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: 4º Domingo do Advento" maxLength={200} className={input} />
        </label>
        <label className="block min-w-0">
          <span className="mb-1.5 block text-sm font-medium">Data da missa</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{gospel ? (gospel.pdfUrl ? "Trocar o PDF (opcional)" : "PDF do folheto") : "PDF do folheto"}</span>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-[10px] file:border file:border-primary file:bg-surface file:px-4 file:font-semibold file:text-primary"
        />
        <span className="mt-1 block text-xs text-ink-muted">Até 25 MB.</span>
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={Boolean(busy)}>
            <X size={18} /> Cancelar
          </Button>
        )}
        <Button type="submit" disabled={!ready || Boolean(busy)}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : gospel ? <Check size={18} /> : file ? <FileUp size={18} /> : <Plus size={18} />}
          {busy ?? (gospel ? "Salvar" : "Cadastrar")}
        </Button>
      </div>
    </form>
  );
}

/** Excluir pede confirmação; evangelho que está em alguma missa é recusado pela API (GOSPEL_IN_USE). */
function ConfirmRemove({ gospel, onClose, onRemoved }: { gospel: Gospel; onClose: () => void; onRemoved: () => void }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      await api.admin.deleteGospel(gospel.id);
      toast(`“${gospel.title}” excluído.`);
      onRemoved();
    } catch (err) {
      toast(message(err));
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Excluir evangelho?"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={remove} disabled={busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />} Excluir
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">
        <strong className="text-ink">{gospel.title}</strong> e o PDF dele serão apagados. Se o folheto estiver em alguma missa, a exclusão é recusada: troque o folheto nessas missas antes.
      </p>
    </Modal>
  );
}
