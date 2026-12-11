import { AppError } from "../../domain/errors.js";
import { canEditMass, massAccess, type Mass, type MassAccess, type MassViewer } from "../../domain/mass.js";
import { hasRole } from "../../domain/user.js";
import type { MassRepository, UserRepository } from "../../interfaces/index.js";

export type MassDeps = { masses: MassRepository; users: UserRepository };

/** Quem está pedindo. O papel vem do banco: tirar o admin de alguém vale na hora, não só no próximo refresh. */
export async function viewerOf(users: UserRepository, userId: string): Promise<MassViewer> {
  const user = await users.findById(userId);
  return { id: userId, name: user?.name ?? "", isAdmin: Boolean(user && user.status === "active" && hasRole(user, "admin")) };
}

/**
 * Carrega a missa e confere a permissão:
 * - `view` (padrão): dono, convidado ou administrador; os outros levam 403 (regra §7);
 * - `edit`: editar e compartilhar, só o dono ou um administrador (convidado só vê);
 * - `owner`: só o dono (excluir).
 */
export async function loadMass(
  deps: MassDeps,
  id: string,
  userId: string,
  opts: { need?: "view" | "edit" | "owner"; action?: string } = {},
): Promise<{ mass: Mass; access: MassAccess | null; viewer: MassViewer }> {
  const mass = await deps.masses.findById(id);
  if (!mass) throw new AppError("NOT_FOUND", "Missa não encontrada.");
  const viewer = await viewerOf(deps.users, userId);
  const access = massAccess(mass, userId);
  if (!access && !viewer.isAdmin) throw new AppError("FORBIDDEN", "Você não tem acesso a esta missa.");
  const need = opts.need ?? "view";
  if (need === "owner" && access !== "owner")
    throw new AppError("FORBIDDEN", `Só quem criou a missa pode ${opts.action ?? "fazer isso"}.`);
  if (need === "edit" && !canEditMass(mass, viewer))
    throw new AppError("FORBIDDEN", `Só quem criou a missa ou um administrador pode ${opts.action ?? "fazer isso"}.`);
  return { mass, access, viewer };
}
