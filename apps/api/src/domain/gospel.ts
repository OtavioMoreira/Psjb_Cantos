// Evangelho: o folheto da missa em PDF (não é canto). Regras em .claude/skills/psjb-regras-de-negocio §7.

export interface Gospel {
  id: number;
  title: string;
  /** yyyy-mm-dd: o domingo (ou o dia) da celebração. */
  date: string;
  /** null até o admin enviar o PDF. */
  pdfUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Caminho do PDF no storage: `gospels/<id>/folheto-<uuid>.pdf`. */
export const gospelPdfPath = (id: number, uuid: string) => `gospels/${id}/folheto-${uuid}.pdf`;
export const isOwnGospelFile = (url: string | null) => Boolean(url?.includes("/gospels/"));
