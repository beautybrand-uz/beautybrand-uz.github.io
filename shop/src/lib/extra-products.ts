"use client";

import { useSyncExternalStore } from "react";
import { catalogBase, getProduct, isCatalogSlug, registerExtra, type Category, type ProductWithImages, type Variant } from "@/data/products";
import { loadChannel } from "./channel";
import { onLocalChange, readLocal } from "./local-db";
import { restAll, supabaseEnabled } from "./supabase";

/** Строка таблицы shop_products (supabase/products.sql и dashboard.sql): новый товар или правка поверх товара каталога */
export type ShopProductRow = {
  slug: string;
  created_at: string;
  brand: string;
  name: string;
  category: Category;
  price: number;
  old_price: number | null;
  variants: Variant[] | null;
  usd: { label: string; usd: number }[] | null;
  bottle: string | null;
  description_ru: string;
  description_uz: string;
  images: string[];
  boutique: boolean;
  published: boolean;
  /** кто из сотрудниц добавила и последней меняла (ставит база) */
  created_by?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
  /** правка товара из каталога сайта (сам товар лежит в коде), а не новый товар */
  catalog?: boolean;
  /** «Нет в наличии» */
  sold_out?: boolean;
  /** в архиве админки (30 дней); gone — удалён навсегда */
  deleted_at?: string | null;
  deleted_by?: string | null;
  gone?: boolean;
};

/** На сайте этого товара быть не должно: скрыт, в архиве или удалён */
export const rowOff = (r: ShopProductRow) => !r.published || !!r.deleted_at || !!r.gone;

export function rowToProduct(r: ShopProductRow): ProductWithImages {
  return {
    slug: r.slug,
    brand: r.brand,
    name: r.name,
    category: r.category,
    price: r.price,
    oldPrice: r.old_price ?? undefined,
    variants: r.variants && r.variants.length ? r.variants : undefined,
    usd: r.usd && r.usd.length ? r.usd : undefined,
    bottle: r.bottle ?? undefined,
    description: { ru: r.description_ru, uz: r.description_uz || r.description_ru },
    post: 0,
    images: r.images,
    video: undefined,
    dynamic: true,
    soldOut: r.sold_out || undefined,
  };
}

type State = { list: ProductWithImages[]; done: boolean };
const EMPTY: State = { list: [], done: false };
let state = EMPTY;
let loading: Promise<ProductWithImages[]> | null = null;
let fetchedAt = 0;
let turn = 0;
const subs = new Set<() => void>();

/** Товары и правки из админки; без базы — сохранённые в этом браузере (копия сайта на своём компьютере) */
const loadRows = () =>
  supabaseEnabled
    ? restAll<ShopProductRow>("shop_products?select=*&order=created_at.desc,slug", 5000).catch(() => null)
    : Promise.resolve(readLocal().products);

/**
 * Каталог канала и товары из админки; регистрируются, чтобы их видели корзина и карточки.
 * Сначала добавленные в админке, потом каталог канала. Правка из админки заменяет товар с тем же адресом,
 * скрытые и удалённые товары на сайт не попадают.
 */
async function load(): Promise<ProductWithImages[]> {
  const my = ++turn;
  fetchedAt = Date.now();
  const [channel, rows] = await Promise.all([loadChannel(), loadRows()]);
  if (my !== turn) return loading ?? state.list;
  if (!channel.length) loading = null; // каталог не пришёл — в следующий раз спросим снова
  // база не ответила, а товары на экране уже есть — оставляем их
  if (!rows && state.done) return state.list;
  const off = new Set((rows ?? []).filter(rowOff).map((r) => r.slug));
  const own = new Map((rows ?? []).filter((r) => !r.boutique && !off.has(r.slug)).map((r) => [r.slug, rowToProduct(r)]));
  const list = channel
    .filter((p) => !off.has(p.slug))
    .map((p) => {
      const e = own.get(p.slug);
      if (!e) return p;
      own.delete(p.slug);
      return { ...p, ...e, images: e.images.length ? e.images : p.images, post: p.post };
    });
  registerExtra([...own.values(), ...list], off);
  // правки товаров каталога уже применены к ним; новыми товарами считаем только остальные
  state = { list: [...[...own.values()].filter((p) => !isCatalogSlug(p.slug)), ...list], done: true };
  subs.forEach((f) => f());
  return state.list;
}

let watching = false;
export function loadExtraProducts(): Promise<ProductWithImages[]> {
  if (!watching && typeof window !== "undefined") {
    watching = true;
    onLocalChange(refreshProducts);
    // вернулись на вкладку — цены и наличие могли поменяться
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && Date.now() - fetchedAt > 60_000 && refreshProducts());
  }
  return (loading ??= load());
}

/** Перечитать товары: после правки в админке или при возвращении на вкладку */
export function refreshProducts() {
  loading = load();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  void loadExtraProducts();
  return () => subs.delete(f);
};

/** Список и признак, что ответ уже пришёл (даже если он пустой) */
export const useExtraState = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);

export const useExtraProducts = () => useExtraState().list;

/** Товар с учётом правок из админки: компонент перерисуется, когда правки загрузятся */
export function useLiveProduct(slug: string) {
  // пока правки не пришли, товар такой же, как на готовой странице: иначе текст разойдётся с сервером
  const { done } = useExtraState();
  return done ? getProduct(slug) : catalogBase.find((p) => p.slug === slug);
}

/** Ссылка на страницу товара: у товаров из админки своя страница */
export function productHref(lang: string, p: { slug: string; dynamic?: boolean }) {
  return p.dynamic ? `/${lang}/item/?p=${encodeURIComponent(p.slug)}` : `/${lang}/p/${p.slug}`;
}
