import { randomUUID } from "node:crypto";
import { AppError } from "../../domain/errors.js";
import { gospelPdfPath, isOwnGospelFile } from "../../domain/gospel.js";
import { toGospelDTO, type GospelBody, type GospelDTO, type GospelPatch, type ListGospelsQuery } from "../../dtos/gospel.dto.js";
import { supportsDirectUpload, type FileStorage, type GospelRepository, type MassRepository } from "../../interfaces/index.js";
import { SONG_FILE_MAX_BYTES } from "../songs/SongActions.js";
import { SONG_FILE_DIRECT_MAX_BYTES, type UploadTicket } from "../songs/DirectUploadActions.js";

// Evangelhos: o folheto da missa em PDF. Só o admin cadastra; quem está logado vê (para usar na missa).

type Deps = { gospels: GospelRepository; storage: FileStorage };

const notFound = () => new AppError("NOT_FOUND", "Evangelho não encontrado.");
const isPdf = (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-";
const notPdf = () => new AppError("INVALID_FILE", "Envie um arquivo PDF.");

export class ListGospelsAction {
  constructor(private readonly deps: Deps) {}
  /** O seletor da missa só vê os que já têm PDF; o admin vê todos. */
  async execute(q: ListGospelsQuery, opts: { admin: boolean }) {
    const { gospels, total } = await this.deps.gospels.list({ ...q, withPdfOnly: !opts.admin });
    return { gospels: gospels.map(toGospelDTO), total, page: q.page, pageSize: q.pageSize };
  }
}

export class GetGospelAction {
  constructor(private readonly deps: Deps) {}
  async execute(id: number): Promise<GospelDTO> {
    const g = await this.deps.gospels.findById(id);
    if (!g) throw notFound();
    return toGospelDTO(g);
  }
}

export class CreateGospelAction {
  constructor(private readonly deps: Deps) {}
  async execute(userId: string, body: GospelBody): Promise<GospelDTO> {
    return toGospelDTO(await this.deps.gospels.create(body, userId));
  }
}

export class UpdateGospelAction {
  constructor(private readonly deps: Deps) {}
  async execute(userId: string, id: number, changes: GospelPatch): Promise<GospelDTO> {
    const current = await this.deps.gospels.findById(id);
    if (!current) throw notFound();
    const updated = await this.deps.gospels.update(id, { title: changes.title ?? current.title, date: changes.date ?? current.date }, userId);
    return toGospelDTO(updated!);
  }
}

/** Evangelho que está em alguma missa não é excluído (a missa ficaria sem o folheto). */
export class DeleteGospelAction {
  constructor(private readonly deps: Deps & { masses: MassRepository }) {}
  async execute(id: number): Promise<void> {
    const g = await this.deps.gospels.findById(id);
    if (!g) throw notFound();
    const uses = await this.deps.masses.countGospelUsage(id);
    if (uses) throw new AppError("GOSPEL_IN_USE", `Este evangelho está em ${uses} missa(s). Troque o folheto nelas antes de excluir.`, { masses: uses });
    await this.deps.gospels.delete(id);
    if (isOwnGospelFile(g.pdfUrl)) await this.deps.storage.delete(g.pdfUrl!).catch(() => undefined);
  }
}

/** Troca o PDF e apaga o anterior do storage. */
async function swapPdf(deps: Deps, userId: string, id: number, old: string | null, url: string) {
  const updated = await deps.gospels.setPdf(id, url, userId);
  if (old && old !== url && isOwnGospelFile(old)) await deps.storage.delete(old).catch(() => undefined);
  return toGospelDTO(updated!);
}

/** Até 4 MB, o PDF passa pela API (limite do corpo das Functions da Vercel). */
export class UploadGospelPdfAction {
  constructor(private readonly deps: Deps) {}
  async execute(userId: string, id: number, data: Buffer): Promise<GospelDTO> {
    if (!isPdf(data)) throw notPdf();
    if (data.length > SONG_FILE_MAX_BYTES) throw new AppError("INVALID_FILE", `O arquivo pode ter no máximo ${SONG_FILE_MAX_BYTES / 1024 / 1024} MB.`);
    const g = await this.deps.gospels.findById(id);
    if (!g) throw notFound();
    const url = await this.deps.storage.put(gospelPdfPath(id, randomUUID()), data, "application/pdf");
    return swapPdf(this.deps, userId, id, g.pdfUrl, url);
  }
}

/** PDF maior: token de uso único para o navegador mandar direto ao Blob (ou `mode: "server"` sem Blob). */
export class CreateGospelUploadAction {
  constructor(private readonly deps: Deps) {}
  async execute(id: number, file: { size: number }): Promise<UploadTicket> {
    const { storage } = this.deps;
    if (!(await this.deps.gospels.findById(id))) throw notFound();
    if (!supportsDirectUpload(storage)) return { mode: "server", maxBytes: SONG_FILE_MAX_BYTES };
    if (file.size > SONG_FILE_DIRECT_MAX_BYTES)
      throw new AppError("INVALID_FILE", `O arquivo pode ter no máximo ${SONG_FILE_DIRECT_MAX_BYTES / 1024 / 1024} MB.`);
    const pathname = gospelPdfPath(id, randomUUID());
    const token = await storage.createUploadToken(pathname, { contentTypes: ["application/pdf"], maxBytes: SONG_FILE_DIRECT_MAX_BYTES });
    return { mode: "direct", token, pathname, maxBytes: SONG_FILE_DIRECT_MAX_BYTES };
  }
}

/** Depois do envio direto: confere que é do nosso Blob, no caminho deste evangelho, e que é mesmo PDF. */
export class AttachGospelUploadAction {
  constructor(private readonly deps: Deps) {}
  async execute(userId: string, id: number, url: string): Promise<GospelDTO> {
    const { storage } = this.deps;
    if (!supportsDirectUpload(storage)) throw new AppError("NOT_CONFIGURED", "O envio direto não está disponível neste ambiente.");
    const g = await this.deps.gospels.findById(id);
    if (!g) throw notFound();
    const path = storage.pathOf(url);
    if (!path || !new RegExp(`^gospels/${id}/folheto-[0-9a-f-]{36}\\.pdf$`).test(path))
      throw new AppError("VALIDATION_ERROR", "Arquivo de outro lugar: envie de novo pela tela de evangelhos.");
    const { size, firstBytes } = await storage.inspect(url).catch(() => {
      throw new AppError("INVALID_FILE", "O arquivo não foi encontrado. Envie de novo.");
    });
    if (size > SONG_FILE_DIRECT_MAX_BYTES || !isPdf(firstBytes)) {
      await storage.delete(url).catch(() => undefined);
      throw notPdf();
    }
    return swapPdf(this.deps, userId, id, g.pdfUrl, url);
  }
}
