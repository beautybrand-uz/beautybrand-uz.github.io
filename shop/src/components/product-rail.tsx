"use client";

import Link from "next/link";
import { ProductCard } from "./catalog";
import { getProduct, products, type ProductWithImages } from "@/data/products";
import { useExtraProducts } from "@/lib/extra-products";
import { similarTo } from "@/lib/goals";
import type { Locale } from "@/lib/i18n";
import { useRecent } from "@/lib/saved";

const T = {
  ru: { similar: "Похожие товары", recent: "Вы недавно смотрели", all: "Весь раздел" },
  uz: { similar: "O‘xshash mahsulotlar", recent: "Yaqinda ko‘rganlaringiz", all: "Butun bo‘lim" },
} as const;

/** Ряд карточек: на компьютере — все сразу, на телефоне листается пальцем */
function Rail({ id, title, items, lang, more }: { id: string; title: string; items: ProductWithImages[]; lang: Locale; more?: { href: string; label: string } }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id} className="pt-14">
      <div className="flex items-end justify-between gap-4">
        <h2 id={id} className="font-display text-2xl font-medium sm:text-3xl">
          {title}
        </h2>
        {more ? (
          <Link href={more.href} className="shrink-0 text-sm text-cocoa underline underline-offset-4 hover:text-ink">
            {more.label}
          </Link>
        ) : null}
      </div>
      <ul className="-mx-[var(--gutter)] mt-3 flex snap-x scroll-px-[var(--gutter)] gap-3 overflow-x-auto px-[var(--gutter)] pb-8 pt-3 [scrollbar-width:none] sm:gap-4">
        {items.map((p) => (
          <li key={p.slug} className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[calc((100%-5rem)/6)] lg:min-w-40">
            <ProductCard p={p} lang={lang} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SimilarProducts({ slug, lang }: { slug: string; lang: Locale }) {
  const extra = useExtraProducts();
  const p = getProduct(slug);
  if (!p) return null;
  return (
    <Rail id="similar-title" title={T[lang].similar} items={similarTo(p, [...products, ...extra], 6)} lang={lang} more={{ href: `/${lang}/c/${p.category}`, label: T[lang].all }} />
  );
}

/** Недавно смотрели: список помнит браузер, у нового посетителя блока нет */
export function RecentlyViewed({ lang, except, className = "" }: { lang: Locale; except?: string; className?: string }) {
  const slugs = useRecent();
  useExtraProducts(); // товары из админки узнаём после загрузки
  const items = slugs
    .filter((s) => s !== except)
    .map(getProduct)
    .filter((p): p is ProductWithImages => !!p)
    .slice(0, 6);
  if (!items.length) return null;
  return (
    <div className={className}>
      <Rail id="recent-title" title={T[lang].recent} items={items} lang={lang} />
    </div>
  );
}
