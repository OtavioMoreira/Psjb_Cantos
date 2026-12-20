// O que conta como conteúdo da missa: cantos e o folheto do Evangelho (que não é canto).
import type { Mass, MassSlot } from "./types";

/** Momento preenchido: tem canto ou, no Evangelho, o folheto. */
export const slotFilled = (s: Pick<MassSlot, "items" | "gospelId">) => s.items.length > 0 || Boolean(s.gospelId);

/** Cantos + folhetos (para habilitar o Modo Missa e o PDF). */
export const contentCount = (m: Pick<Mass, "slots">) => m.slots.reduce((n, s) => n + s.items.length + (s.gospelId ? 1 : 0), 0);

export const gospelIdsOf = (m: Pick<Mass, "slots">) => [...new Set(m.slots.flatMap((s) => (s.gospelId ? [s.gospelId] : [])))];
