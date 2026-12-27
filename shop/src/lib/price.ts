import type { Product, ProductWithImages } from "@/data/products";
import { getDict, type Locale } from "@/lib/i18n";
import { formatPrice } from "@/lib/site";

/** Можно ли положить в корзину: есть в наличии и цена в сумах известна. Остальное — через Telegram */
export const canBuy = (p: Product & Pick<ProductWithImages, "soldOut">) => !p.soldOut && !p.usd && p.price > 0 && (!p.variants || p.variants.some((v) => !v.off));

/** Вариант, который «+» кладёт в корзину: первый из тех, что есть в наличии */
export const firstVariant = (p: Product) => (p.variants?.find((v) => !v.off) ?? p.variants?.[0])?.label;

export const soldOutLabel = { ru: "Нет в наличии", uz: "Hozir yo‘q" } as const;

export const askPrice = { ru: "Цена по запросу", uz: "Narxi so‘rov bo‘yicha" } as const;

/** Цена для карточки: «от …» у товаров с разными вариантами, $ у флаконов под заказ */
export function priceLabel(p: Product, lang: Locale) {
  const t = getDict(lang);
  if (p.usd) {
    const min = Math.min(...p.usd.map((u) => u.usd));
    return p.usd.length > 1 ? (lang === "ru" ? `от ${min} $` : `${min} $ dan`) : `${min} $`;
  }
  if (!p.price) return askPrice[lang];
  const many = p.variants && new Set(p.variants.map((v) => v.price)).size > 1;
  const base = formatPrice(p.price, t.currency);
  return many ? (lang === "ru" ? `от ${base}` : `${base} dan`) : base;
}
