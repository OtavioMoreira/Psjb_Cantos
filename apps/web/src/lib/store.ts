"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import usersJson from "@data/users.json";
import type { Mass, MassSlot, MomentId, User } from "./types";
import { mergeMass } from "./massMerge";
import { liturgicalSeason, liturgicalYear, nextSundayIso, suggestionWeek } from "./liturgy";
import { api, API_ENABLED, ApiError, type ApiMass, type ApiPerson, type ApiUser } from "./api";

/**
 * Estado do cliente (Fase 1, sem API): sessão ilustrativa, perfil e missas em localStorage.
 * Na Fase 3 isto vira chamadas à API (cookie httpOnly + /api/me, /api/masses).
 */

type Listener = () => void;

function createStore<T>(key: string, fallback: T, migrate: (stored: T) => T = (v) => v) {
  const listeners = new Set<Listener>();
  let cache: T | undefined;

  function read(): T {
    if (cache !== undefined) return cache;
    try {
      const raw = localStorage.getItem(key);
      cache = raw ? migrate(JSON.parse(raw) as T) : fallback;
    } catch {
      cache = fallback;
    }
    return cache;
  }

  function write(value: T) {
    cache = value;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* armazenamento indisponível: mantém em memória */
    }
    listeners.forEach((l) => l());
  }

  function subscribe(l: Listener) {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = undefined;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback);
  }

  return { read, write, useValue };
}

/* ---------------- Usuários e sessão ---------------- */

type StoredUser = User & { password: string; token?: string | null };

/** Contas de demonstração exibidas na tela de login. */
export const DEMO_ACCOUNTS = [
  { label: "Administrador", email: "admin@psjb.org.br", password: "admin123" },
  { label: "Músico", email: "musica@psjb.org.br", password: "cantos123" },
];

/** Dados salvos antes de 26/11/2026 tinham um movimento só (`movementId` + `movement`). */
type LegacyUser = StoredUser & { movementId?: number | null; movement?: string };
const withMovements = (list: LegacyUser[]): StoredUser[] =>
  list.map(({ movementId, movement, ...u }) => ({
    ...u,
    movements: u.movements ?? (movementId ? [{ id: movementId, name: movement ?? "" }] : []),
  }));

// Com a API, as contas de demonstração do JSON não entram: a lista vem do servidor.
const usersStore = createStore<StoredUser[]>(
  API_ENABLED ? "psjb:api-users" : "psjb:users",
  API_ENABLED ? [] : (usersJson as StoredUser[]),
  withMovements,
);
const sessionStore = createStore<{ userId: string | null }>("psjb:session", { userId: null });

const now = () => new Date().toISOString();
const token = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const strip = ({ password: _p, token: _t, ...u }: StoredUser): User => u; // eslint-disable-line @typescript-eslint/no-unused-vars

function writeUser(id: string, patch: Partial<StoredUser>) {
  usersStore.write(usersStore.read().map((u) => (u.id === id ? { ...u, ...patch } : u)));
}

export function useUsers(): User[] {
  const list = usersStore.useValue();
  return useMemo(() => list.map(strip), [list]);
}

export function useSession() {
  const { userId } = sessionStore.useValue();
  const list = usersStore.useValue();
  const user = list.find((u) => u.id === userId);
  const loggedIn = Boolean(user && user.status === "ativo");
  return { loggedIn, userId: loggedIn ? userId : null };
}

const GUEST: User = {
  id: "",
  name: "Visitante",
  email: "",
  role: "musico",
  status: "ativo",
  movements: [],
  parish: "",
  createdAt: "",
  emailVerifiedAt: null,
  lastLoginAt: null,
};

export function useUser(): User {
  const { userId } = sessionStore.useValue();
  const list = usersStore.useValue();
  return useMemo(() => {
    const u = list.find((x) => x.id === userId);
    return u ? strip(u) : GUEST;
  }, [list, userId]);
}

export function useIsAdmin() {
  const user = useUser();
  const { loggedIn } = useSession();
  return loggedIn && user.role === "admin";
}

export type LoginResult = { ok: true } | { ok: false; reason: "credenciais" | "pendente" | "bloqueado"; message?: string };

export function login(email: string, password: string): LoginResult {
  const u = usersStore.read().find((x) => sameEmail(x.email, email));
  if (!u || u.password !== password) return { ok: false, reason: "credenciais" };
  if (u.status === "pendente") return { ok: false, reason: "pendente" };
  if (u.status === "bloqueado") return { ok: false, reason: "bloqueado", message: u.blockedReason };
  writeUser(u.id, { lastLoginAt: now() });
  sessionStore.write({ userId: u.id });
  return { ok: true };
}

export function logout() {
  sessionStore.write({ userId: null });
  if (API_ENABLED) {
    void api.logout();
    // Aparelho compartilhado (tablet da paróquia): as missas da pessoa não ficam para a próxima.
    clearMassCache();
  }
}

const API_STATUS: Record<ApiUser["status"], User["status"]> = { pending: "pendente", active: "ativo", blocked: "bloqueado" };

/**
 * Com a API, o usuário que vem do servidor é espelhado na lista local e vira a sessão.
 * Assim as telas que ainda leem o store (painel, missas, perfil) continuam funcionando.
 */
function mirror(u: ApiUser): StoredUser {
  const prev = usersStore.read().find((x) => x.id === u.id);
  return {
    ...prev,
    id: u.id,
    name: u.name,
    email: u.email,
    password: "", // a senha só existe na API
    role: u.roles.includes("admin") ? "admin" : "musico",
    status: API_STATUS[u.status],
    movements: u.movements ?? [],
    parish: u.parish ?? "",
    instrument: u.instrument ?? undefined,
    phone: u.phone,
    photoUrl: u.photoUrl,
    createdAt: u.createdAt,
    emailVerifiedAt: prev?.emailVerifiedAt ?? null,
    lastLoginAt: u.lastLoginAt,
    blockedReason: u.blockedReason ?? undefined,
    mustChangePassword: u.mustChangePassword,
  };
}

export function syncApiUser(u: ApiUser) {
  const mirrored = mirror(u);
  const list = usersStore.read();
  usersStore.write(list.some((x) => x.id === u.id) ? list.map((x) => (x.id === u.id ? mirrored : x)) : [...list, mirrored]);
  if (sessionStore.read().userId !== u.id) clearMassCache(); // outra pessoa no mesmo aparelho
  sessionStore.write({ userId: u.id });
}

/* Pessoas vindas da API (donos e convidados das missas), para mostrar nome e iniciais. */

const peopleStore = createStore<Record<string, ApiPerson>>("psjb:people", {});

function rememberPeople(list: ApiPerson[]) {
  const cur = peopleStore.read();
  if (list.every((p) => cur[p.id]?.name === p.name)) return;
  peopleStore.write({ ...cur, ...Object.fromEntries(list.map((p) => [p.id, { id: p.id, name: p.name, photoUrl: p.photoUrl }])) });
}
export { rememberPeople };

/** Nome de uma pessoa pelo id: conta local (demonstração) ou alguém que veio da API. */
export function usePeopleLookup() {
  const users = usersStore.useValue();
  const people = peopleStore.useValue();
  return useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>(Object.values(people).map((p) => [p.id, p]));
    for (const u of users) byId.set(u.id, u);
    return (id: string) => byId.get(id);
  }, [users, people]);
}

/** Dados do perfil. Com a API, salva no servidor (o e-mail não muda por aqui: depende da confirmação por e-mail). */
export async function updateUser(patch: Partial<Pick<User, "name" | "email" | "parish" | "movements" | "instrument" | "phone">>) {
  const { userId } = sessionStore.read();
  if (!userId) return;
  if (!API_ENABLED) return writeUser(userId, patch);
  const { email: _e, movements, ...rest } = patch; // eslint-disable-line @typescript-eslint/no-unused-vars
  syncApiUser(await api.updateMe({ ...rest, ...(movements ? { movementIds: movements.map((m) => m.id) } : {}) }));
}

/** Troca a senha exigindo a atual. Com a API, as sessões dos outros aparelhos caem. */
export async function changePassword(current: string, next: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const { userId } = sessionStore.read();
  if (API_ENABLED) {
    try {
      syncApiUser(await api.changePassword(current, next));
      return { ok: true };
    } catch (err) {
      if (!(err instanceof ApiError)) return { ok: false, message: "Não foi possível alterar a senha agora." };
      const fields = err.details?.fields;
      return { ok: false, message: fields?.currentPassword ?? fields?.newPassword ?? err.message };
    }
  }
  const u = usersStore.read().find((x) => x.id === userId);
  if (!u || u.password !== current) return { ok: false, message: "Senha atual incorreta." };
  writeUser(u.id, { password: next, mustChangePassword: false });
  return { ok: true };
}

/* Cadastro com confirmação de e-mail — Fase 3: POST /api/auth/signup + e-mail com token */

export function signup(data: { name: string; email: string; password: string; movements: User["movements"] }) {
  if (usersStore.read().some((u) => sameEmail(u.email, data.email))) return { ok: false as const, reason: "existe" as const };
  const t = token();
  const user: StoredUser = {
    id: "u-" + uid(),
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    password: data.password,
    role: "musico",
    status: "pendente",
    movements: data.movements,
    parish: "Paróquia Catedral São João Batista",
    createdAt: now(),
    emailVerifiedAt: null,
    lastLoginAt: null,
    token: t,
  };
  usersStore.write([...usersStore.read(), user]);
  return { ok: true as const, token: t };
}

/** Reenvia (simula) o e-mail de confirmação. Devolve o token só para a demonstração. */
export function resendVerification(email: string) {
  const u = usersStore.read().find((x) => sameEmail(x.email, email) && x.status === "pendente");
  if (!u) return null;
  const t = token();
  writeUser(u.id, { token: t });
  return t;
}

export function verifyEmail(t: string): "ok" | "invalido" {
  const u = usersStore.read().find((x) => x.token && x.token === t);
  if (!u) return "invalido";
  writeUser(u.id, { status: u.status === "pendente" ? "ativo" : u.status, emailVerifiedAt: now(), token: null });
  return "ok";
}

/* Recuperação de senha — Fase 3: POST /api/auth/forgot e /api/auth/reset */

export function requestPasswordReset(email: string) {
  const u = usersStore.read().find((x) => sameEmail(x.email, email));
  if (!u) return null; // a UI responde igual nos dois casos (não revela se o e-mail existe)
  const t = token();
  writeUser(u.id, { token: t });
  return t;
}

/** No convite, os movimentos escolhidos somam aos que o admin já marcou. */
export function resetPassword(t: string, password: string, movements: User["movements"] = []) {
  const u = usersStore.read().find((x) => x.token && x.token === t);
  if (!u) return false;
  const merged = [...u.movements, ...movements.filter((m) => !u.movements.some((x) => x.id === m.id))].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  writeUser(u.id, { password, token: null, movements: merged });
  return true;
}

/* Administração — com a API, tudo vai para o servidor; sem ela, fica no localStorage (demonstração). */

/**
 * Admin: traz uma página de contas do servidor e atualiza a cópia local de cada uma (as telas e as
 * ações leem o store). Devolve os ids na ordem do servidor, o total e o resumo por status.
 */
export async function syncAdminUsers(query: Parameters<typeof api.admin.users>[0] = {}) {
  const page = await api.admin.users(query);
  const fresh = new Map(page.users.map((u) => [u.id, mirror(u)]));
  const list = usersStore.read();
  usersStore.write([...list.map((u) => fresh.get(u.id) ?? u), ...[...fresh.values()].filter((u) => !list.some((x) => x.id === u.id))]);
  return { ids: page.users.map((u) => u.id), total: page.total, counts: page.counts };
}

/** Com a API, aplica a resposta do servidor; se falhar, recarrega a lista e repassa o erro para a tela. */
async function applyAdmin(id: string, call: () => Promise<ApiUser>) {
  try {
    writeUser(id, mirror(await call()));
  } catch (err) {
    void syncAdminUsers().catch(() => undefined);
    throw err;
  }
}

/** Fila de envios dos movimentos de cada pessoa (edição direto na tabela do admin). */
const movementSaves = new Map<string, { chain: Promise<void>; last: number }>();

const ROLES_FOR: Record<User["role"], ApiUser["roles"]> = { admin: ["admin", "musico"], musico: ["musico"] };

export const admin = {
  async update(id: string, patch: Pick<User, "name" | "email" | "role" | "movements">) {
    if (!API_ENABLED) return writeUser(id, patch);
    const cur = usersStore.read().find((x) => x.id === id);
    // Papel só vai quando muda: assim o admin pode editar os próprios dados sem mexer nos papéis.
    const roles = cur && cur.role === patch.role ? undefined : ROLES_FOR[patch.role];
    await applyAdmin(id, () => api.admin.updateUser(id, { name: patch.name, email: patch.email, movementIds: patch.movements.map((m) => m.id), roles }));
  },
  /**
   * Movimentos direto na tabela: a tela muda na hora e o servidor recebe a lista inteira. Cliques
   * seguidos entram numa fila por pessoa e só o último envia (com a lista mais recente), para uma
   * resposta antiga não desfazer o clique seguinte. Se falhar, recarrega o que o servidor tem.
   */
  async setMovements(id: string, movements: User["movements"]) {
    writeUser(id, { movements: [...movements].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) });
    if (!API_ENABLED) return;
    const entry = movementSaves.get(id) ?? { chain: Promise.resolve(), last: 0 };
    movementSaves.set(id, entry);
    const ticket = ++entry.last;
    const run = entry.chain
      .catch(() => undefined)
      .then(async () => {
        if (ticket !== entry.last) return; // um clique mais novo vai mandar a lista final
        const ids = (usersStore.read().find((u) => u.id === id)?.movements ?? []).map((m) => m.id);
        const fresh = await api.admin.updateUser(id, { movementIds: ids });
        if (ticket === entry.last) writeUser(id, mirror(fresh));
      });
    entry.chain = run;
    try {
      await run;
    } catch (err) {
      void syncAdminUsers().catch(() => undefined);
      throw err;
    }
  },
  async block(id: string, reason: string) {
    if (!API_ENABLED) return writeUser(id, { status: "bloqueado", blockedReason: reason.trim() || undefined });
    await applyAdmin(id, () => api.admin.block(id, reason.trim() || null));
  },
  async unblock(id: string) {
    const u = usersStore.read().find((x) => x.id === id);
    if (!API_ENABLED) return writeUser(id, { status: u?.emailVerifiedAt ? "ativo" : "pendente", blockedReason: undefined });
    await applyAdmin(id, () => api.admin.unblock(id));
  },
  activate(id: string) {
    writeUser(id, { status: "ativo", emailVerifiedAt: now(), token: null });
    // Na API, a resposta traz o usuário atualizado; se falhar, volta o que o servidor tem.
    if (API_ENABLED) return applyAdmin(id, () => api.admin.activate(id));
  },
  resendVerification(id: string) {
    writeUser(id, { token: token() });
  },
  /** Com a API, o e-mail sai de verdade; um erro (EMAIL_FAILED) chega na tela. */
  async sendResetLink(id: string) {
    if (API_ENABLED) return void (await api.admin.sendResetLink(id));
    writeUser(id, { token: token() });
  },
  /** Só com a API: manda um convite novo para a conta pendente. */
  async resendInvite(id: string) {
    await api.admin.resendInvite(id);
  },
  /** Gera uma senha temporária, mostrada uma única vez. A pessoa troca no próximo acesso. */
  async temporaryPassword(id: string) {
    if (API_ENABLED) {
      const r = await api.admin.resetPassword(id);
      writeUser(id, mirror(r.user));
      return r.temporaryPassword;
    }
    const pwd = Math.random().toString(36).slice(2, 6) + "-" + Math.random().toString(36).slice(2, 6);
    writeUser(id, { password: pwd, mustChangePassword: true });
    return pwd;
  },
  /**
   * Convida uma lista (até 50) com o mesmo papel. Um resultado por pessoa: convidada, já tinha conta
   * ou e-mail que não saiu (a conta fica pendente para "Reenviar convite").
   */
  async inviteBulk(people: { name: string; email: string }[], role: User["role"]): Promise<{ email: string; name: string; status: "invited" | "exists" | "email_failed" }[]> {
    if (API_ENABLED) {
      const results = await api.admin.inviteBulk({ people, roles: ROLES_FOR[role] });
      const created = results.flatMap((r) => (r.user ? [mirror(r.user)] : []));
      usersStore.write([...usersStore.read().filter((u) => !created.some((c) => c.id === u.id)), ...created]);
      return results.map(({ name, email, status }) => ({ name, email, status }));
    }
    const out: { email: string; name: string; status: "invited" | "exists" | "email_failed" }[] = [];
    for (const p of people) out.push({ ...p, status: (await this.invite({ ...p, role })) ? "invited" : "exists" });
    return out;
  },
  /** false = e-mail já cadastrado. Com a API, outros erros (ex.: EMAIL_FAILED) chegam na tela. */
  async invite(data: { name: string; email: string; role: User["role"] }) {
    if (API_ENABLED) {
      try {
        const u = await api.admin.invite({ name: data.name.trim(), email: data.email.trim(), roles: ROLES_FOR[data.role] });
        usersStore.write([...usersStore.read(), mirror(u)]);
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.code === "EMAIL_TAKEN") return false;
        // O convite pode ter sido criado mesmo com o e-mail falhando: traz a lista do servidor.
        void syncAdminUsers().catch(() => undefined);
        throw err;
      }
    }
    if (usersStore.read().some((u) => sameEmail(u.email, data.email))) return false;
    usersStore.write([
      ...usersStore.read(),
      {
        id: "u-" + uid(),
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: token().slice(0, 10),
        role: data.role,
        status: "pendente",
        movements: [],
        parish: "Paróquia Catedral São João Batista",
        createdAt: now(),
        emailVerifiedAt: null,
        lastLoginAt: null,
        token: token(),
      },
    ]);
    return true;
  },
  /**
   * Some da lista na hora e devolve o "Desfazer". Com a API, a exclusão só vai para o servidor
   * depois dos 6,5 s do aviso; se falhar, a pessoa volta para a lista e `onError` avisa.
   */
  remove(id: string, onError?: (err: unknown) => void) {
    const list = usersStore.read();
    const removed = list.find((u) => u.id === id);
    usersStore.write(list.filter((u) => u.id !== id));
    const restore = () => removed && !usersStore.read().some((u) => u.id === id) && usersStore.write([...usersStore.read(), removed]);
    if (!API_ENABLED) return restore;
    const timer = setTimeout(() => {
      api.admin.deleteUser(id).catch((err) => {
        restore();
        onError?.(err);
      });
    }, 6500);
    return () => {
      clearTimeout(timer);
      restore();
    };
  },
};

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/* ---------------- Preferências ---------------- */

export interface Prefs {
  fontSize: number;
  massFontSize: number;
  preferFlats: boolean;
  theme: "light" | "dark" | "system";
  massPalette: "dia" | "noite" | "sepia";
  /** Modo Missa: false = só a letra (para quem canta). */
  massShowChords: boolean;
  /** Modo Missa: nível da rolagem automática (1 a 9, padrão 5; ler com clampScrollLevel, campo novo). */
  massScrollLevel: number;
}

const prefsStore = createStore<Prefs>("psjb:prefs", {
  fontSize: 16,
  massFontSize: 24,
  preferFlats: false,
  theme: "light",
  massPalette: "dia",
  massShowChords: true,
  massScrollLevel: 5,
});
export const usePrefs = prefsStore.useValue;
export function setPrefs(patch: Partial<Prefs>) {
  prefsStore.write({ ...prefsStore.read(), ...patch });
  if (patch.theme) applyTheme(patch.theme);
}

export function applyTheme(theme: Prefs["theme"]) {
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/* ---------------- Missas ---------------- */

export const DEFAULT_SLOTS: { moment: MomentId; label: string }[] = [
  { moment: "velas", label: "Velas" },
  { moment: "entrada", label: "Entrada" },
  { moment: "ato-penitencial", label: "Ato Penitencial" },
  { moment: "gloria", label: "Glória" },
  { moment: "salmo", label: "Salmo" },
  { moment: "aclamacao", label: "Aclamação" },
  { moment: "evangelho", label: "Evangelho" },
  { moment: "preces", label: "Preces da Comunidade" },
  { moment: "ofertorio", label: "Ofertório" },
  { moment: "prece-eucaristica", label: "Prece Eucarística" },
  { moment: "santo", label: "Santo" },
  { moment: "cordeiro", label: "Cordeiro" },
  { moment: "comunhao", label: "Comunhão" },
  { moment: "saida", label: "Saída" },
];

const uid = () => Math.random().toString(36).slice(2, 10);

function seedMasses(): Mass[] {
  const date = nextSundayIso();
  const d = new Date(date + "T12:00:00");
  const picks: Partial<Record<MomentId, number>> = {
    velas: 458,
    entrada: 77,
    "ato-penitencial": 141,
    gloria: 157,
    salmo: 214,
    aclamacao: 215,
    preces: 605,
    ofertorio: 189,
    comunhao: 382,
  };
  return [
    {
      id: "exemplo",
      name: "Domingo — Missa das 19h",
      date,
      time: "19:00",
      season: liturgicalSeason(d),
      year: liturgicalYear(d),
      updatedAt: new Date().toISOString(),
      ownerId: "u-admin",
      sharedWith: ["u-1", "u-2"],
      // Na demonstração, a missa de exemplo também é a sugestão da semana.
      suggested: true,
      slots: DEFAULT_SLOTS.map((s) => ({
        id: uid(),
        ...s,
        items: picks[s.moment] ? [{ songId: picks[s.moment]!, transpose: 0 }] : [],
      })),
    },
  ];
}

const massesStore = createStore<Mass[] | null>("psjb:masses", null);

const NO_MASSES: Mass[] = [];

export function useMasses(): Mass[] {
  const v = massesStore.useValue();
  return v ?? (API_ENABLED ? NO_MASSES : SEED);
}

/** Missas que a pessoa logada criou ou que foram compartilhadas com ela. */
export function useMyMasses(): Mass[] {
  const all = useMasses();
  const { userId } = useSession();
  return useMemo(() => all.filter((m) => massAccess(m, userId) !== null), [all, userId]);
}

/** "dono", "compartilhada" ou null (sem acesso). Missa sem dono conta como da pessoa. */
export function massAccess(m: Mass, userId: string | null): "dono" | "compartilhada" | null {
  if (!m.ownerId || m.ownerId === userId) return "dono";
  if (userId && m.sharedWith?.includes(userId)) return "compartilhada";
  return null;
}

/**
 * Editar e compartilhar: só o dono ou um administrador (que acessa qualquer missa). Quem recebeu a
 * missa só vê, abre no Modo Missa e baixa o PDF. A API confere de novo (403).
 */
export function canEditMass(m: Mass, userId: string | null, isAdmin: boolean): boolean {
  return massAccess(m, userId) === "dono" || isAdmin;
}

export function useCanEditMass(m: Mass | undefined): boolean {
  const { userId } = useSession();
  const isAdmin = useIsAdmin();
  return Boolean(m && canEditMass(m, userId, isAdmin));
}

/** Quem recebeu a missa pode sair dela; a missa continua para o dono. */
export function leaveMass(id: string) {
  const { userId } = sessionStore.read();
  const m = getMass(id);
  if (!m || !userId) return;
  const before = m.sharedWith ?? [];
  massesStore.write(allMasses().map((x) => (x.id === id ? { ...x, sharedWith: before.filter((u) => u !== userId) } : x)));
  // Na API, sair só vale depois do "Desfazer" sumir: quem saiu não consegue se adicionar de volta.
  const cancel = later(id, () => api.masses.leave(id));
  return () => {
    cancel();
    massesStore.write(allMasses().map((x) => (x.id === id ? { ...x, sharedWith: before } : x)));
  };
}
const SEED = seedMasses();

function allMasses() {
  return massesStore.read() ?? (API_ENABLED ? NO_MASSES : SEED);
}

export function getMass(id: string) {
  return allMasses().find((m) => m.id === id);
}

/** Com a API, o id é um UUID gerado aqui: o editor salva antes de falar com o servidor. */
const massId = () => (API_ENABLED ? crypto.randomUUID() : uid());

export function newMass(): Mass {
  const date = nextSundayIso();
  const d = new Date(date + "T12:00:00");
  return {
    id: massId(),
    name: "",
    date,
    time: "10:00",
    season: liturgicalSeason(d),
    year: liturgicalYear(d),
    updatedAt: new Date().toISOString(),
    slots: DEFAULT_SLOTS.map((s) => ({ id: uid(), ...s, items: [] })),
  };
}

export function saveMass(mass: Mass) {
  const list = allMasses();
  const i = list.findIndex((m) => m.id === mass.id);
  const next = {
    ...mass,
    ownerId: mass.ownerId ?? sessionStore.read().userId ?? undefined,
    // Compartilhamento e link mudam só por setMassShares/createShareLink: a cópia que o editor
    // guarda pode estar desatualizada e não pode desfazer o convite de ninguém.
    sharedWith: i >= 0 ? list[i].sharedWith : mass.sharedWith,
    shareToken: i >= 0 ? list[i].shareToken : mass.shareToken,
    updatedAt: new Date().toISOString(),
  };
  massesStore.write(i >= 0 ? list.map((m) => (m.id === mass.id ? next : m)) : [next, ...list]);
  if (API_ENABLED) pushMass(next);
  return next;
}

export function deleteMass(id: string) {
  const list = allMasses();
  const removed = list.find((m) => m.id === id);
  massesStore.write(list.filter((m) => m.id !== id));
  // Excluir na API só depois do "Desfazer" sumir (o desfazer chama saveMass, que cancela).
  later(id, () => api.masses.remove(id).then(() => serverMasses.delete(id)));
  return removed;
}

export function duplicateMass(id: string) {
  const m = getMass(id);
  if (!m) return;
  const copy: Mass = {
    ...structuredClone(m),
    id: massId(),
    name: `Cópia de ${m.name || "missa"}`,
    date: "",
    // A cópia é de quem duplicou e começa sem compartilhamento.
    ownerId: undefined,
    sharedWith: [],
    suggested: false,
  };
  return saveMass(copy);
}

/* ---------------- Sugestões da semana (a missa do padre) ---------------- */

const suggestionsStore = createStore<{ list: Mass[]; owners: Record<string, string>; loaded: boolean }>("psjb:suggestions", {
  list: [],
  owners: {},
  loaded: false,
});

/**
 * Missas que um admin sugeriu para todos, de hoje até domingo. Com a API, vêm do servidor (busca
 * uma vez por tela); na demonstração, das missas deste aparelho marcadas como sugeridas.
 */
export function useWeekSuggestions(): { list: (Mass & { ownerName: string })[]; loading: boolean } {
  const all = useMasses();
  const remote = suggestionsStore.useValue();
  const people = usePeopleLookup();
  useEffect(() => {
    if (!API_ENABLED) return;
    api.masses
      .suggestions()
      .then((list) => {
        rememberPeople(list.map((m) => m.owner));
        suggestionsStore.write({ list: list.map(fromApi), owners: Object.fromEntries(list.map((m) => [m.id, m.owner.name])), loaded: true });
      })
      .catch(() => suggestionsStore.write({ ...suggestionsStore.read(), loaded: true }));
  }, []);
  return useMemo(() => {
    if (API_ENABLED) return { list: remote.list.map((m) => ({ ...m, ownerName: remote.owners[m.id] ?? "Coordenação" })), loading: !remote.loaded };
    const { today, sunday } = suggestionWeek();
    const list = all
      .filter((m) => m.suggested && m.date >= today && m.date <= sunday)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
      .map((m) => ({ ...m, ownerName: people(m.ownerId ?? "")?.name ?? "Coordenação" }));
    return { list, loading: false };
  }, [all, remote, people]);
}

/** Cria uma missa da pessoa com base na sugestão: mesmo nome, data, horário e cantos, sem compartilhamento. */
export function massFromSuggestion(s: Mass) {
  return saveMass({
    ...structuredClone(s),
    id: massId(),
    ownerId: undefined,
    sharedWith: [],
    shareToken: null,
    version: undefined,
    suggested: false,
    // O roteiro é da equipe de liturgia: fica na sugestão (dá para baixar o PDF por lá).
    script: null,
  });
}

export function addSongToMass(massId: string, moment: MomentId, songId: number) {
  const m = getMass(massId);
  if (!m) return;
  const slots: MassSlot[] = m.slots.some((s) => s.moment === moment)
    ? m.slots.map((s) =>
        s.moment === moment && !s.items.some((i) => i.songId === songId)
          ? { ...s, items: [...s.items, { songId, transpose: 0 }] }
          : s,
      )
    : [...m.slots, { id: uid(), moment, label: moment, items: [{ songId, transpose: 0 }] }];
  saveMass({ ...m, slots });
}

export { uid };

/* ---------------- Missas na API ----------------
 * Com a API ligada, o localStorage vira cache: a tela responde na hora e cada alteração vai
 * para o servidor numa fila por missa (assim um PUT nunca chega antes do POST que criou a missa).
 */

/** Missas que já existem no servidor, com a lista de convidados que ele conhece. */
const serverMasses = new Map<string, string[]>();
/** Última versão de cada missa vinda do servidor: a base para juntar alterações simultâneas. */
const serverBase = new Map<string, ApiMass>();
const queues = new Map<string, Promise<unknown>>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const syncErrorStore = createStore<{ message: string | null }>("psjb:sync", { message: null });
export const useMassSyncError = () => syncErrorStore.useValue().message;
/** Aviso de que outra pessoa editou a missa ao mesmo tempo e as alterações foram juntadas. */
const mergeNoticeStore = createStore<{ massId: string; message: string; at: number } | null>("psjb:merge-notice", null);
export const useMassMergeNotice = mergeNoticeStore.useValue;

function enqueue(id: string, task: () => Promise<unknown>) {
  const run = (queues.get(id) ?? Promise.resolve())
    .then(task)
    .then(() => syncErrorStore.read().message && syncErrorStore.write({ message: null }))
    .catch((err) => {
      syncErrorStore.write({
        message: err instanceof ApiError && err.status !== 0 ? err.message : "Sem conexão: a missa ficou salva neste aparelho e vai para o servidor na próxima alteração.",
      });
    });
  queues.set(id, run);
  return run;
}

/** Ação na API depois de 6,5 s (o tempo do "Desfazer"). Devolve a função que cancela. */
function later(id: string, task: () => Promise<unknown>) {
  if (!API_ENABLED) return () => undefined;
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => (timers.delete(id), enqueue(id, task)), 6500));
  return () => {
    clearTimeout(timers.get(id));
    timers.delete(id);
  };
}

const toBody = (m: Mass) => ({
  name: m.name,
  date: m.date || null,
  time: m.time || null,
  season: m.season,
  year: m.year,
  slots: m.slots,
  suggested: Boolean(m.suggested),
  script: m.script ?? null,
});

function fromApi(m: ApiMass): Mass {
  return {
    id: m.id,
    name: m.name,
    date: m.date ?? "",
    time: m.time ?? "",
    season: m.season as Mass["season"],
    year: m.year as Mass["year"],
    slots: m.slots as Mass["slots"],
    updatedAt: m.updatedAt,
    ownerId: m.owner.id,
    sharedWith: m.sharedWith.map((p) => p.id),
    shareToken: m.shareToken,
    version: m.version,
    suggested: m.suggested ?? false,
    script: m.script ?? null,
  };
}

function fromServer(m: ApiMass) {
  serverMasses.set(m.id, m.sharedWith.map((p) => p.id));
  serverBase.set(m.id, m);
  rememberPeople([m.owner, ...m.sharedWith]);
}

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function pushMass(m: Mass) {
  // Salvar de novo uma missa recém-excluída é o "Desfazer": cancela a exclusão.
  clearTimeout(timers.get(m.id));
  timers.delete(m.id);
  enqueue(m.id, async () => {
    // A cópia mais nova do aparelho (pode ter sido juntada com a de outra pessoa depois do enfileiramento).
    const latest = getMass(m.id) ?? m;
    const saved = serverMasses.has(m.id) ? await updateWithMerge(latest) : await api.masses.create(m.id, toBody(latest));
    fromServer(saved);
    // Missa criada já com pessoas (ex.: cópia offline): manda o compartilhamento junto.
    const wanted = m.sharedWith ?? [];
    if (wanted.length && !sameIds(wanted, serverMasses.get(m.id) ?? [])) fromServer(await api.masses.share(m.id, wanted));
  });
}

/**
 * Grava conferindo a versão. Se outra pessoa salvou antes (409), junta as duas alterações
 * (lib/massMerge.ts), grava o resultado e avisa; o editor reabre com a missa juntada.
 */
async function updateWithMerge(local: Mass): Promise<ApiMass> {
  const base = serverBase.get(local.id);
  try {
    return await api.masses.update(local.id, toBody(local), base?.version);
  } catch (err) {
    const server = err instanceof ApiError && err.code === "MASS_CONFLICT" ? err.details?.mass : undefined;
    if (!server || !(err instanceof ApiError)) throw err;
    const merged = mergeMass(fromApi(base ?? server), local, fromApi(server));
    fromServer(server);
    const saved = await api.masses.update(local.id, toBody(merged), server.version);
    upsertMass(fromApi(saved));
    syncVersionStore.write(syncVersionStore.read() + 1);
    mergeNoticeStore.write({ massId: local.id, message: `${err.message} Juntamos as alterações de vocês.`, at: Date.now() });
    return saved;
  }
}

/** Muda com quem a missa está compartilhada (só o dono). */
export function setMassShares(id: string, userIds: string[]) {
  const m = getMass(id);
  if (!m) return;
  massesStore.write(allMasses().map((x) => (x.id === id ? { ...x, sharedWith: userIds } : x)));
  if (API_ENABLED) enqueue(id, async () => fromServer(await api.masses.share(id, userIds)));
}

/** Muda a cada sincronização com o servidor: o editor reabre com os dados novos. */
const syncVersionStore = createStore<number>("psjb:masses-sync", 0);
export const useMassesVersion = syncVersionStore.useValue;

/** Traz do servidor as missas da pessoa (criadas e compartilhadas) e substitui o cache. */
export async function syncMasses() {
  if (!API_ENABLED) return;
  const list = await api.masses.list();
  serverMasses.clear();
  serverBase.clear();
  list.forEach(fromServer);
  // Missas criadas aqui e ainda não enviadas (sem conexão) não se perdem.
  const pending = allMasses().filter((m) => !list.some((x) => x.id === m.id) && queues.has(m.id));
  massesStore.write([...list.map(fromApi), ...pending]);
  syncVersionStore.write(syncVersionStore.read() + 1);
}

/** Busca uma missa que ainda não está no cache (link direto para o editor). */
export async function fetchMass(id: string) {
  const m = await api.masses.get(id);
  fromServer(m);
  upsertMass(fromApi(m));
  return m.id;
}

function upsertMass(m: Mass) {
  const list = allMasses();
  massesStore.write(list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [m, ...list]);
}

/** Link de convite: quem abrir e estiver logado vira convidado. Devolve a URL completa. */
export async function createShareLink(id: string) {
  await queues.get(id); // a missa precisa existir no servidor
  const { path } = await api.masses.createLink(id);
  const token = new URLSearchParams(path.split("?")[1]).get("token");
  upsertMass({ ...getMass(id)!, shareToken: token });
  return path;
}

export async function revokeShareLink(id: string) {
  await api.masses.revokeLink(id);
  upsertMass({ ...getMass(id)!, shareToken: null });
}

/** Entrou pelo link de convite: vira convidado e a missa entra no cache. */
export async function joinMassByToken(token: string) {
  const m = await api.masses.join(token);
  fromServer(m);
  upsertMass(fromApi(m));
  return m.id;
}

function clearMassCache() {
  suggestionsStore.write({ list: [], owners: {}, loaded: false });
  serverMasses.clear();
  serverBase.clear();
  massesStore.write(null);
  peopleStore.write({});
}
