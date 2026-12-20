"use client";

import { useEffect, useState } from "react";
import { api, API_ENABLED } from "./api";
import type { Gospel } from "./types";

// Evangelhos (folheto da missa em PDF) vêm só da API, para quem está logado. Ficam num cache em
// memória enquanto a página estiver aberta (o editor, o Modo Missa e o PDF pedem os mesmos).
const cache = new Map<number, Gospel>();

export function rememberGospel(g: Gospel) {
  cache.set(g.id, g);
}

/** null se não existe mais ou se não deu para buscar (sem internet). */
export async function loadGospel(id: number): Promise<Gospel | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  if (!API_ENABLED) return null;
  try {
    const g = await api.gospels.get(id);
    cache.set(id, g);
    return g;
  } catch {
    return null;
  }
}

/** Os evangelhos destes ids. `loading` enquanto busca; os que falharam ficam de fora do mapa. */
export function useGospels(ids: number[]) {
  const key = [...new Set(ids)].sort((a, b) => a - b).join(",");
  const [state, setState] = useState<{ key: string; map: Map<number, Gospel> }>({ key: "", map: new Map() });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    Promise.all(key.split(",").map((id) => loadGospel(Number(id)))).then((list) => {
      if (alive) setState({ key, map: new Map(list.filter((g): g is Gospel => Boolean(g)).map((g) => [g.id, g])) });
    });
    return () => {
      alive = false;
    };
  }, [key]);
  const map = state.key === key ? state.map : new Map<number, Gospel>([...cache].filter(([id]) => key.split(",").includes(String(id))));
  return { byId: map, loading: Boolean(key) && state.key !== key };
}
