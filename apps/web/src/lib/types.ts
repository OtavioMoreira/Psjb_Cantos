// Contratos de dados compartilhados — ver planning.md §3.
// Quando a API existir, estes tipos devem migrar para um pacote comum (packages/types).

export type MomentId =
  | "velas"
  | "entrada"
  | "ato-penitencial"
  | "gloria"
  | "salmo"
  | "aclamacao"
  | "evangelho"
  | "preces"
  | "ofertorio"
  | "prece-eucaristica"
  | "santo"
  | "cordeiro"
  | "comunhao"
  | "saida";

export type SeasonId = "advento" | "natal" | "quaresma" | "pascoa" | "tempo-comum";
export type YearId = "A" | "B" | "C";

export interface SongMedia {
  audiomack: string | null;
  audio: string | null;
  cifraPdf: string | null;
  partituraPdf: string | null;
}

export interface Song {
  id: number;
  number: number | null;
  slug: string;
  title: string;
  composer: string | null;
  key: string | null;
  moments: MomentId[];
  seasons: SeasonId[];
  years: YearId[];
  themes: string[];
  media: SongMedia;
  /** Letra com cifra no formato "acordes na linha de cima". */
  lyrics: string;
  /** Crédito da fonte, nos cantos importados (ex.: salmos da Diocese de Montenegro). */
  source?: { name: string; url: string } | null;
  /** Veio da API e ainda está oculto (aguardando aprovação): só o admin vê. */
  hidden?: boolean;
}

/** Versão leve usada em listagens (sem a letra completa). */
export type SongSummary = Omit<Song, "lyrics" | "media"> & {
  has: { cifra: boolean; partitura: boolean; audio: boolean };
  excerpt: string;
};

export interface Category {
  id: string;
  label: string;
  description?: string;
  order?: number;
  color?: string;
}

export interface Taxonomy {
  moments: (Category & { id: MomentId })[];
  seasons: (Category & { id: SeasonId })[];
  years: (Category & { id: YearId })[];
  themes: Category[];
}

export type UserRole = "admin" | "musico";
/** pendente = aguardando um admin ativar (com a API) ou a confirmação do e-mail (demonstração). */
export type UserStatus = "ativo" | "pendente" | "bloqueado";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** Movimentos da pessoa (pode ter vários; vazio = nenhum), em ordem alfabética. */
  movements: { id: number; name: string }[];
  parish: string;
  instrument?: string;
  phone?: string | null;
  photoUrl?: string | null;
  createdAt: string;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  blockedReason?: string;
  /** Senha temporária (gerada pelo admin): a pessoa precisa trocar antes de usar o painel. */
  mustChangePassword?: boolean;
}

/** Limite da observação de cada canto (o mesmo da API). */
export const NOTE_MAX = 300;

export interface MassItem {
  songId: number;
  /** Transposição em semitons salva só nesta missa. */
  transpose: number;
  /** Observação para quem toca ou canta, só nesta missa (ex.: "capotraste na 1ª casa"). */
  note?: string;
}

export interface MassSlot {
  id: string;
  moment: MomentId | "extra";
  label: string;
  items: MassItem[];
  /** Só no momento "evangelho": o folheto (PDF) escolhido. Nesse momento não entram cantos. */
  gospelId?: number | null;
}

/** Evangelho: o folheto da missa em PDF, cadastrado pelo admin (não é canto). */
export interface Gospel {
  id: number;
  title: string;
  /** yyyy-mm-dd */
  date: string;
  pdfUrl: string | null;
}

export interface Mass {
  id: string;
  name: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  season: SeasonId | null;
  year: YearId | null;
  slots: MassSlot[];
  updatedAt: string;
  /** Quem criou a missa. Missas antigas (sem dono) valem para qualquer pessoa do aparelho. */
  ownerId?: string;
  /** IDs dos usuários com quem a missa foi compartilhada. */
  sharedWith?: string[];
  /** Com a API: token do link de convite (só o dono recebe). */
  shareToken?: string | null;
  /** Com a API: versão no servidor (controle de concorrência na edição). */
  version?: number;
  /** Sugerida por um admin para todos (a "missa do padre"): aparece em "Sugestões da semana". */
  suggested?: boolean;
  /** Roteiro da celebração (PDF de 1 página da equipe de liturgia). */
  script?: MassScript | null;
}

/** Item do roteiro: texto livre ou um momento da missa (os números dos cantos vêm dos momentos). */
export interface ScriptItem {
  id: string;
  title: string;
  kind: "texto" | "cantos";
  /** Só em "cantos": de quais momentos vêm os cantos. */
  slotIds: string[];
  /** Aceita **negrito** e *instrução* (vermelho); linhas com Padre:, R.:, L.:, T.: ganham destaque. */
  text: string;
  /** Com moldura no PDF. */
  boxed: boolean;
}

export interface MassScript {
  title: string;
  /** Lembretes importantes (cor litúrgica, acolhida...). */
  notes: string;
  items: ScriptItem[];
}
