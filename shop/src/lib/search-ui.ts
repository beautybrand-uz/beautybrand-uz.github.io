"use client";

import { useSyncExternalStore } from "react";

/** Открыто ли окно поиска: его открывают кнопка в шапке, вкладка на телефоне и клавиша «/» */
let open = false;
const subs = new Set<() => void>();

export function setSearchOpen(v: boolean) {
  if (open === v) return;
  open = v;
  subs.forEach((f) => f());
}

export const useSearchOpen = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => open,
    () => false,
  );
