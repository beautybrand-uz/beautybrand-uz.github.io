import { PANS } from "@/data/pans";
import { MORE_CATEGORIES, type Category, type ProductWithImages } from "@/data/products";

/** beauty — косметика и уход, more — «Сумки и техника» */
export type Zone = "beauty" | "more";

/** Таблеток на одном слое палетки: 4 ряда по 7, на телефоне 7 рядов по 4 */
export const PER = 28;

const ORDER = new Map(Object.keys(PANS).map((slug, i) => [slug, i]));
const isMore = (c: Category) => MORE_CATEGORIES.includes(c);

/** Порядок каталога: косметика, за ней сумки и техника; внутри новые — первыми (у товаров из админки поста нет, они выше) */
export function newestFirst(all: ProductWithImages[]) {
  return [...all].sort((a, b) => Number(isMore(a.category)) - Number(isMore(b.category)) || (b.post || 1e9) - (a.post || 1e9));
}

/** Последние косметические товары разных брендов: в наличии, с ценой и настоящим фото. all — уже по порядку новизны */
export function newestOf(all: ProductWithImages[], n: number, skip: Category[] = []) {
  const seen = new Set<string>();
  return all
    .filter((p) => p.images[0] && !(p.noPhoto && p.images[0].includes("/products/c/")) && !p.soldOut && (p.price > 0 || p.usd))
    .filter((p) => !isMore(p.category) && !skip.includes(p.category))
    .filter((p) => !seen.has(p.brand) && seen.add(p.brand))
    .slice(0, n);
}

/** Товары витрины: сначала подобранные вручную (порядок палетки), затем новые */
export function showcaseList(all: ProductWithImages[], zone: Zone) {
  const at = (p: ProductWithImages) => ORDER.get(p.slug) ?? 999;
  return all
    .filter((p) => p.images[0] && isMore(p.category) === (zone === "more"))
    .sort((a, b) => MORE_CATEGORIES.indexOf(a.category) - MORE_CATEGORIES.indexOf(b.category) || at(a) - at(b) || (b.post || 1e9) - (a.post || 1e9));
}

/** По брендам: у кого больше товаров — первыми */
export function byBrands(list: ProductWithImages[]) {
  const m = new Map<string, ProductWithImages[]>();
  for (const p of list) {
    const own = m.get(p.brand);
    if (own) own.push(p);
    else m.set(p.brand, [p]);
  }
  return new Map([...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])));
}

/** Первый слой витрины с сервера — чтобы палетка была сразу, до загрузки всего каталога */
export type ShowcaseStart = { list: ProductWithImages[]; brands: [brand: string, count: number][] };

export function showcaseStart(all: ProductWithImages[], zone: Zone): ShowcaseStart {
  const list = showcaseList(all, zone);
  const groups = [...byBrands(list)];
  return {
    list: zone === "more" ? list : groups.slice(0, PER).map(([, own]) => own[0]),
    brands: groups.map(([b, own]) => [b, own.length]),
  };
}
