"use client";

import { useEffect, useState } from "react";
import { rest, supabaseEnabled } from "./supabase";

export type Rating = { avg: number; count: number };
const EMPTY = new Map<string, Rating>();
let cache: Promise<Map<string, Rating>> | null = null;

/** Средняя оценка по проверенным отзывам — один запрос на весь сайт; пока отзывов нет, звёзды не показываем */
function load() {
  if (!supabaseEnabled) return Promise.resolve(EMPTY);
  cache ??= rest<{ product: string; rating: number }[]>("reviews?select=product,rating&status=eq.approved&limit=1000")
    .then((rows) => {
      const m = new Map<string, Rating>();
      for (const r of rows) {
        const x = m.get(r.product) ?? { avg: 0, count: 0 };
        m.set(r.product, { avg: (x.avg * x.count + r.rating) / (x.count + 1), count: x.count + 1 });
      }
      return m;
    })
    .catch(() => EMPTY);
  return cache;
}

export function useRating(slug: string): Rating | undefined {
  const [m, setM] = useState(EMPTY);
  useEffect(() => {
    let live = true;
    load().then((x) => live && setM(x));
    return () => {
      live = false;
    };
  }, []);
  return m.get(slug);
}
