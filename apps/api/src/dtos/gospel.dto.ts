import { z } from "zod";
import type { Gospel } from "../domain/gospel.js";

export const gospelBodySchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(200),
  date: z.iso.date("Data inválida (use aaaa-mm-dd)."),
});
export type GospelBody = z.infer<typeof gospelBodySchema>;

export const gospelPatchSchema = gospelBodySchema.partial().refine((v) => Object.keys(v).length > 0, "Envie pelo menos um campo.");
export type GospelPatch = z.infer<typeof gospelPatchSchema>;

export const gospelIdParamSchema = z.object({ id: z.coerce.number().int().positive("ID inválido.") });

/** `around`: ordena pelos mais próximos dessa data (o seletor da missa usa a data da missa). */
export const listGospelsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  around: z.iso.date("Data inválida (use aaaa-mm-dd).").optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListGospelsQuery = z.infer<typeof listGospelsQuerySchema>;

export const gospelUploadRequestSchema = z.object({
  contentType: z.literal("application/pdf", "Envie um arquivo PDF."),
  size: z.number().int().positive(),
});

export interface GospelDTO {
  id: number;
  title: string;
  date: string;
  pdfUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export const toGospelDTO = (g: Gospel): GospelDTO => ({
  id: g.id,
  title: g.title,
  date: g.date,
  pdfUrl: g.pdfUrl,
  createdAt: g.createdAt.toISOString(),
  updatedAt: g.updatedAt.toISOString(),
});
