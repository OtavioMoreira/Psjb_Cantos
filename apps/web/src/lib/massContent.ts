// O que conta como conteúdo da missa: cantos e o folheto do Evangelho (que não é canto).
import type { Mass, MassSlot } from "./types";

/** Momento preenchido: tem canto ou, no Evangelho, o folheto. */
export const slotFilled = (s: Pick<MassSlot, "items" | "gospelId">) => s.items.length > 0 || Boolean(s.gospelId);

/** Cantos + folhetos (para habilitar o Modo Missa e o PDF). */
export const contentCount = (m: Pick<Mass, "slots">) => m.slots.reduce((n, s) => n + s.items.length + (s.gospelId ? 1 : 0), 0);

export const gospelIdsOf = (m: Pick<Mass, "slots">) => [...new Set(m.slots.flatMap((s) => (s.gospelId ? [s.gospelId] : [])))];

type DefaultSlot = { moment: MassSlot["moment"]; label: string };

/** Momentos padrão que a missa não tem (ex.: missa criada antes de o Evangelho existir). */
export const missingDefaults = (slots: MassSlot[], defaults: DefaultSlot[]) => defaults.filter((d) => !slots.some((s) => s.moment === d.moment));

/**
 * Põe o momento padrão no lugar dele: logo depois do último momento que vem antes dele na ordem
 * padrão (ex.: Evangelho depois da Aclamação). Se não houver nenhum antes, entra no começo.
 */
export function insertDefaultSlot(slots: MassSlot[], slot: MassSlot, defaults: DefaultSlot[]): MassSlot[] {
  const order = (m: MassSlot["moment"]) => defaults.findIndex((d) => d.moment === m);
  const mine = order(slot.moment);
  let at = 0;
  slots.forEach((s, i) => {
    const o = order(s.moment);
    if (o >= 0 && o < mine) at = i + 1;
  });
  return [...slots.slice(0, at), slot, ...slots.slice(at)];
}
