"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BuyBox, Gallery, ProductActions } from "./product-client";
import { RecentlyViewed, SimilarProducts } from "./product-rail";
import { ProductReviews } from "./reviews";
import { getProduct } from "@/data/products";
import { loadExtraProducts } from "@/lib/extra-products";
import { getDict, type Locale } from "@/lib/i18n";
import { Lines } from "./lines";

export function ItemView({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  // адрес читаем при каждом переходе: у похожих товаров меняется только ?p=, страница та же
  const slug = useSearchParams().get("p") ?? "";
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadExtraProducts().then(() => setReady(true));
  }, []);
  const p = getProduct(slug);

  if (!ready) return <div className="shell min-h-[60vh] pt-10" aria-busy="true" />;
  if (!p)
    return (
      <div className="shell flex min-h-[50vh] flex-col items-start justify-center gap-4 pt-10">
        <h1 className="font-display text-3xl">{t.notFound.title}</h1>
        <Link href={`/${lang}/catalog`} className="btn btn-primary">
          {t.notFound.action}
        </Link>
      </div>
    );

  return (
    /* key: у нового товара фото, вариант и кнопка «В корзину» начинаются заново */
    <div key={p.slug} className="shell pt-5">
      <Link
        href={`/${lang}/c/${p.category}`}
        className="inline-flex items-center gap-1.5 py-2 text-sm text-cocoa hover:text-ink"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        {`${t.product.back}: ${t.categories[p.category]}`}
      </Link>
      <div className="mt-3 grid gap-6 font-product md:grid-cols-[minmax(0,19rem)_minmax(0,40rem)] md:gap-8 lg:justify-start lg:grid-cols-[auto_minmax(0,40rem)] lg:gap-14">
        <div className="product-photo">
          <Gallery images={p.images} alt={`${p.brand} ${p.name}`} />
        </div>
        <div className="min-w-0 md:pt-1">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.78rem] font-semibold uppercase tracking-[0.12em] text-cocoa">{p.brand}</p>
            <ProductActions slug={p.slug} name={`${p.brand} ${p.name}`} lang={lang} />
          </div>
          <h1 className="mt-2 text-[2rem] font-semibold leading-[1.04] tracking-[-0.035em] text-balance sm:text-[2.5rem]">{p.name}</h1>
          {p.description[lang] ? <p className="mt-5 max-w-[60ch] leading-relaxed"><Lines text={p.description[lang]} /></p> : null}
          <BuyBox slug={p.slug} lang={lang} />
          <ul className="mt-8 space-y-2 border-t border-line pt-6 text-sm text-cocoa">
            <li>{t.product.original}</li>
            <li>{t.product.pickup}</li>
          </ul>
        </div>
      </div>
      <SimilarProducts slug={p.slug} lang={lang} />
      <ProductReviews slug={p.slug} productName={`${p.brand} ${p.name}`} lang={lang} />
      <RecentlyViewed lang={lang} except={p.slug} />
    </div>
  );
}
