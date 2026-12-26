import fs from "node:fs";
import path from "node:path";
import { CATEGORIES, MORE_CATEGORIES, products, type Category, type ProductWithImages } from "./products";
import { readChannel, type ChannelFile } from "@/lib/channel";
import { newestFirst } from "@/lib/showcase";

/**
 * Весь каталог на сервере, во время сборки: сколько товаров в разделах, какие бренды, первые карточки.
 * Только для серверных компонентов — в браузер попадает лишь то, что передано в свойства.
 */
const channel = readChannel(JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "catalog.json"), "utf8")) as ChannelFile);

export const everything: ProductWithImages[] = newestFirst([...channel, ...products]);

export const countOf = (c: Category) => everything.filter((p) => p.category === c).length;

/** Разделы, в которых есть товары: сначала косметика, потом сумки, техника и остальное */
export const usedCategories = [...CATEGORIES, ...MORE_CATEGORIES].filter((c) => countOf(c) > 0);

/** Бренды и число товаров: у кого больше — первыми */
export const brandCounts: [brand: string, count: number][] = [
  ...everything.reduce((m, p) => m.set(p.brand, (m.get(p.brand) ?? 0) + 1), new Map<string, number>()),
].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

export type CatalogStart = { list: ProductWithImages[]; counts: Partial<Record<Category, number>>; total: number };

/** Первая страница каталога (или раздела) — чтобы карточки были сразу, до загрузки всего каталога */
export function catalogStart(size: number, category?: Category): CatalogStart {
  const list = category ? everything.filter((p) => p.category === category) : everything;
  return {
    list: list.slice(0, size),
    counts: Object.fromEntries(usedCategories.map((c) => [c, countOf(c)])),
    total: list.length,
  };
}

/** Последние товары разных брендов с ценой — для «Новинок недели» */
export function newest(n: number) {
  const seen = new Set<string>();
  return everything
    .filter((p) => p.images[0] && (p.price > 0 || p.usd) && !(MORE_CATEGORIES as Category[]).includes(p.category))
    .filter((p) => !seen.has(p.brand) && seen.add(p.brand))
    .slice(0, n);
}
