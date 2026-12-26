"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ProductCard } from "./catalog";
import { HeartIcon } from "./heart";
import { getProduct, type ProductWithImages } from "@/data/products";
import { useExtraProducts } from "@/lib/extra-products";
import type { Locale } from "@/lib/i18n";
import { favorites, useFavorites } from "@/lib/saved";
import { Lines } from "./lines";

const T = {
  ru: { title: "Избранное", lead: "Список хранится в этом браузере, вход не нужен.", empty: "Здесь пока пусто", emptyText: "Нажмите на сердце на карточке товара, и он появится здесь.", go: "Перейти в каталог", clear: "Очистить избранное" },
  uz: { title: "Sevimlilar", lead: "Ro‘yxat shu brauzerda saqlanadi, kirish shart emas.", empty: "Hozircha bo‘sh", emptyText: "Mahsulot kartasidagi yurakni bosing, u shu yerda paydo bo‘ladi.", go: "Katalogga o‘tish", clear: "Sevimlilarni tozalash" },
} as const;

const noop = () => () => {};

export function FavoritesView({ lang }: { lang: Locale }) {
  const t = T[lang];
  const slugs = useFavorites();
  useExtraProducts();
  // список известен только в браузере — до этого не показываем «пусто»
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const items = slugs.map(getProduct).filter((p): p is ProductWithImages => !!p);

  return (
    <div className="shell min-h-[60vh] pt-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium sm:text-4xl">{t.title}</h1>
          <p className="mt-2 text-cocoa"><Lines text={t.lead} /></p>
        </div>
        {items.length ? (
          <button type="button" onClick={favorites.clear} className="py-2 text-sm text-cocoa underline underline-offset-4 hover:text-ink">
            {t.clear}
          </button>
        ) : null}
      </div>
      {!ready ? null : items.length ? (
        <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((p) => (
            <li key={p.slug}>
              <ProductCard p={p} lang={lang} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
          <span className="grid size-20 place-items-center rounded-full bg-well text-rose">
            <HeartIcon size={32} />
          </span>
          <p className="mt-6 font-display text-2xl font-medium">{t.empty}</p>
          <p className="mt-2 text-cocoa">{t.emptyText}</p>
          <Link href={`/${lang}/catalog`} className="btn btn-primary mt-7">
            {t.go}
          </Link>
        </div>
      )}
    </div>
  );
}
