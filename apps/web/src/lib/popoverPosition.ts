// Posição de um cartão flutuante (ex.: desenho do acorde) junto a um elemento, sempre dentro da tela.

export type Box = { top: number; bottom: number; left: number; right: number };
export type Size = { width: number; height: number };

const MARGIN = 8;
const GAP = 8;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

/**
 * Prefere acima do elemento, depois abaixo, depois ao lado. Se não couber em lugar nenhum
 * (celular deitado), encosta na tela; se for mais alto que a tela, devolve maxHeight para rolar.
 */
export function placePopover(anchor: Box, card: Size, viewport: Size): { left: number; top: number; maxHeight?: number } {
  const { width: vw, height: vh } = viewport;
  const w = Math.min(card.width, vw - 2 * MARGIN);
  const h = Math.min(card.height, vh - 2 * MARGIN);
  const maxHeight = card.height > vh - 2 * MARGIN ? vh - 2 * MARGIN : undefined;
  const centerX = clamp((anchor.left + anchor.right) / 2 - w / 2, MARGIN, vw - w - MARGIN);
  const centerY = clamp((anchor.top + anchor.bottom) / 2 - h / 2, MARGIN, vh - h - MARGIN);

  if (anchor.top - GAP - h >= MARGIN) return { left: centerX, top: anchor.top - GAP - h, maxHeight };
  if (anchor.bottom + GAP + h <= vh - MARGIN) return { left: centerX, top: anchor.bottom + GAP, maxHeight };
  if (anchor.right + GAP + w <= vw - MARGIN) return { left: anchor.right + GAP, top: centerY, maxHeight };
  if (anchor.left - GAP - w >= MARGIN) return { left: anchor.left - GAP - w, top: centerY, maxHeight };
  // Não cabe sem cobrir o acorde: fica do lado com mais espaço, inteiro na tela.
  const above = anchor.top > vh - anchor.bottom;
  return { left: centerX, top: clamp(above ? anchor.top - GAP - h : anchor.bottom + GAP, MARGIN, vh - h - MARGIN), maxHeight };
}

/** O elemento ainda aparece (ao menos em parte) dentro da tela e de todos os recortes (containers com rolagem)? */
export function isVisibleIn(anchor: Box, clips: Box[]) {
  return clips.every((c) => anchor.bottom > c.top && anchor.top < c.bottom && anchor.right > c.left && anchor.left < c.right);
}
