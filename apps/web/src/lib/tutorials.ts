import { BASE_PATH } from "./routes";

/** Vídeos "Como usar", um por seção do menu (roteiros em docs/tutoriais/). */
export const TUTORIALS = {
  cantos: "Cantos",
  painel: "Visão geral",
  missas: "Minhas Missas",
  "nova-missa": "Monte sua Missa",
  perfil: "Meu perfil",
  admin: "Administração",
  "admin-usuarios": "Usuários",
  "admin-cantos": "Cantos (admin)",
  "admin-flags": "Flags",
  "admin-salmos": "Salmos da diocese",
  "admin-movimentos": "Movimentos",
  "admin-auditoria": "Auditoria",
} as const;

export type TutorialId = keyof typeof TUTORIALS;

/** Só as seções com vídeo pronto em public/tutoriais/ mostram o botão. */
export const READY: readonly TutorialId[] = Object.keys(TUTORIALS) as TutorialId[];

export const tutorialVideo = (id: TutorialId) => `${BASE_PATH}/tutoriais/${id}.mp4`;
export const tutorialPoster = (id: TutorialId) => `${BASE_PATH}/tutoriais/${id}.jpg`;
