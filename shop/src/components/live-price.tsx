"use client";

import { getProduct, type ProductWithImages } from "@/data/products";
import { useExtraState } from "@/lib/extra-products";
import type { Locale } from "@/lib/i18n";
import { priceLabel } from "@/lib/price";

/** Цена товара: сразу из каталога, а если её поменяли в админке — свежая */
export function LivePrice({ product, lang }: { product: Pick<ProductWithImages, "slug" | "price" | "usd" | "variants">; lang: Locale }) {
  const { done } = useExtraState();
  return <>{priceLabel((done && getProduct(product.slug)) || (product as ProductWithImages), lang)}</>;
}
