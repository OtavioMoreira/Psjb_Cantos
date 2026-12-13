/** Rolagem automática do Modo Missa. */

/** Na velocidade padrão, a letra inteira passa em ~2,5 min (duração típica de um canto na missa, sem contar as repetições). */
export const AUTO_SCROLL_BASE_SECONDS = 150;
/** Níveis 1 a 9: o 5 é o padrão; os outros multiplicam a velocidade. */
export const AUTO_SCROLL_FACTORS = [0.5, 0.6, 0.7, 0.85, 1, 1.2, 1.45, 1.75, 2.1];
export const AUTO_SCROLL_DEFAULT = 5;

export function clampScrollLevel(level: number | undefined): number {
  if (!Number.isFinite(level)) return AUTO_SCROLL_DEFAULT;
  return Math.min(AUTO_SCROLL_FACTORS.length, Math.max(1, Math.round(level as number)));
}

/**
 * Velocidade em px/s: proporcional ao quanto falta rolar no canto, então se adapta sozinha
 * ao tamanho da letra, da fonte e à cifra (com cifra a página é mais longa e desce mais rápido).
 */
export function autoScrollSpeed(scrollable: number, level: number): number {
  if (scrollable <= 0) return 0;
  return (scrollable / AUTO_SCROLL_BASE_SECONDS) * AUTO_SCROLL_FACTORS[clampScrollLevel(level) - 1];
}
