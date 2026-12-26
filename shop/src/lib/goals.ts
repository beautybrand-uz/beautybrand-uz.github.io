import type { ProductWithImages } from "@/data/products";

/** Для чего ищут косметику — подбор на главной и «похожие товары» */
export type Goal = "glow" | "eyes" | "lips" | "hair" | "skin" | "gift";
export const GOALS: Goal[] = ["glow", "eyes", "lips", "hair", "skin", "gift"];

const TAGS: Record<string, Goal[]> = {
  "makeup-forever-hd-skin-face-essentials": ["glow", "gift"],
  "dior-backstage-glow-maximizer-007": ["glow", "gift"],
  "dior-glow-stick-012-rosewood": ["glow"],
  "makeup-by-mario-softsculpt-shaping-stick": ["glow"],
  "armani-blush-balm-05": ["glow", "lips"],
  "tom-ford-highlighter-01-capri": ["glow", "gift"],
  "charlotte-tilbury-loose-setting-powder": ["glow"],
  "tom-ford-soleil-sunlit-rose-lip-balm": ["lips", "gift"],
  "bobbi-brown-extra-plump-lip-serum": ["lips"],
  "vivienne-sabo-volume-lip-pencil": ["lips"],
  "too-faced-lip-injection-plumpgasm": ["lips"],
  "makeup-by-mario-neutrals-palette": ["eyes", "gift"],
  "makeup-by-mario-ethereal-eyes-nature": ["eyes", "gift"],
  "patrick-ta-major-dimension": ["eyes"],
  "burberry-eye-quad": ["eyes", "gift"],
  "ysl-lash-clash-loveshine-set": ["gift", "eyes", "lips"],
};

/** Товару из админки метки не проставлены — смотрим на раздел */
export function goalsOf(p: ProductWithImages): Goal[] {
  if (TAGS[p.slug]) return TAGS[p.slug];
  if (p.category === "hair") return ["hair"];
  if (p.category === "skin" || p.category === "body") return ["skin"];
  if (p.category === "sets" || p.category === "tools") return ["gift"];
  return [];
}

/** Границы цены в сумах: ключ — как в адресе каталога (?price=…) */
export const PRICE_RANGES = [
  { key: "0-500000", min: 0, max: 500_000 },
  { key: "500000-1000000", min: 500_000, max: 1_000_000 },
  { key: "1000000-", min: 1_000_000, max: Infinity },
] as const;
export type PriceKey = "" | (typeof PRICE_RANGES)[number]["key"];

export const isPriceKey = (v: string | null): v is PriceKey => PRICE_RANGES.some((r) => r.key === v);

export function inPrice(p: ProductWithImages, key: PriceKey) {
  const r = PRICE_RANGES.find((x) => x.key === key);
  // цена в долларах («под заказ») в диапазоны в сумах не попадает
  return !r || (!p.usd && p.price >= r.min && p.price < r.max);
}

export const priceRangeLabel = (key: PriceKey, lang: "ru" | "uz") =>
  ({
    ru: { "": "Любая цена", "0-500000": "До 500 000", "500000-1000000": "500 000 – 1 млн", "1000000-": "От 1 млн" },
    uz: { "": "Har qanday narx", "0-500000": "500 000 gacha", "500000-1000000": "500 000 – 1 mln", "1000000-": "1 mln dan" },
  })[lang][key];

/** Похожие товары: тот же повод, раздел и бренд, близкая цена */
export function similarTo(p: ProductWithImages, list: ProductWithImages[], n: number) {
  const goals = goalsOf(p);
  return list
    .filter((x) => x.slug !== p.slug && x.images[0])
    .map((x) => ({
      x,
      score:
        goalsOf(x).filter((g) => goals.includes(g)).length * 3 +
        (x.category === p.category ? 3 : 0) +
        (x.brand === p.brand ? 2 : 0) -
        Math.min(2, Math.abs(x.price - p.price) / 500_000),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((r) => r.x);
}
