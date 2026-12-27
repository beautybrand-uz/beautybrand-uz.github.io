"use client";

import { useSyncExternalStore } from "react";

/**
 * Списки, которые помнит браузер (localStorage): избранное и недавно просмотренное.
 * Одно хранилище на сайт: все кнопки и страницы видят изменения сразу, в том числе из другой вкладки.
 */
const EMPTY: string[] = [];

function savedList(key: string) {
  let items = EMPTY;
  let loaded = false;
  const subs = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      items = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : EMPTY;
    } catch {
      items = EMPTY;
    }
  };
  const emit = (next: string[]) => {
    items = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* приватный режим — список живёт до перезагрузки */
    }
    subs.forEach((f) => f());
  };
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      loaded = false;
      load();
      subs.forEach((f) => f());
    });

  return {
    toggle(id: string) {
      load();
      emit(items.includes(id) ? items.filter((x) => x !== id) : [id, ...items]);
    },
    /** в начало списка, не больше max */
    push(id: string, max: number) {
      load();
      if (items[0] !== id) emit([id, ...items.filter((x) => x !== id)].slice(0, max));
    },
    clear: () => emit(EMPTY),
    useList: () =>
      useSyncExternalStore(
        (f) => {
          subs.add(f);
          return () => subs.delete(f);
        },
        () => (load(), items),
        () => EMPTY,
      ),
  };
}

/** Избранное (slug), новые — первыми */
export const favorites = savedList("bb-favorites-v1");
export const useFavorites = favorites.useList;

/** Недавно просмотренные товары (slug), последние — первыми */
export const recent = savedList("bb-recent-v1");
export const useRecent = recent.useList;

/** Прочитанные уведомления (id) */
export const seenNews = savedList("bb-news-seen");
