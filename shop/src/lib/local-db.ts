import type { Order } from "@/components/admin/data";
import type { ShopProductRow } from "./extra-products";
import type { NewsRow, Settings, StoryRow } from "./site-data";
import { supabaseEnabled } from "./supabase";

/**
 * Когда ключей базы нет (копия сайта на своём компьютере), админка хранит правки прямо в этом браузере,
 * и сайт в соседней вкладке их сразу показывает. На настоящем сайте ключи есть всегда, и этот файл не участвует.
 */
export type LocalDb = { products: ShopProductRow[]; news: NewsRow[]; stories: StoryRow[]; settings: Settings; orders: Order[] };
const KEY = "bb-local-db";
const EMPTY: LocalDb = { products: [], news: [], stories: [], settings: {}, orders: [] };
const subs = new Set<() => void>();

export function readLocal(): LocalDb {
  if (supabaseEnabled || typeof window === "undefined") return EMPTY;
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LocalDb>) };
  } catch {
    return EMPTY;
  }
}

/** Не поместилось в память браузера (много фото) — ошибка, админка скажет, что не сохранилось */
export function writeLocal(patch: Partial<LocalDb>) {
  localStorage.setItem(KEY, JSON.stringify({ ...readLocal(), ...patch }));
  subs.forEach((f) => f());
}

/** Правки из админки: в этой вкладке и из соседней */
export function onLocalChange(f: () => void) {
  if (supabaseEnabled || typeof window === "undefined") return;
  subs.add(f);
  window.addEventListener("storage", (e) => e.key === KEY && f());
}
