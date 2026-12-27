"use client";

import type { ProductWithImages } from "@/data/products";
import { useExtraState } from "@/lib/extra-products";
import type { Locale } from "@/lib/i18n";
import { priceLabel } from "@/lib/price";

/** Цена товара: сразу из каталога, а если её поменяли в админке — свежая */
export function LivePrice({ product, lang }: { product: Pick<ProductWithImages, "slug" | "price" | "usd" | "variants">; lang: Locale }) {
  const { list } = useExtraState();
  return <>{priceLabel(list.find((p) => p.slug === product.slug) ?? (product as ProductWithImages), lang)}</>;
}
