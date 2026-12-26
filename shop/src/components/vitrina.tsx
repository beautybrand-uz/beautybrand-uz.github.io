"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "./cart";
import { Heart } from "./heart";
import { getDetails } from "@/data/details";
import { PANS, panOf } from "@/data/pans";
import { CATEGORIES, products, type Category } from "@/data/products";
import { productHref, useExtraProducts } from "@/lib/extra-products";
import { getDict, type Locale } from "@/lib/i18n";
import { priceLabel } from "@/lib/price";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const AUTO_MS = 4200;
const ORDER = Object.keys(PANS);

const T = {
  ru: { palette: "Палетка товаров", mirror: "Выбранный товар", more: "Подробнее", all: "Вся палетка" },
  uz: { palette: "Mahsulotlar palitrasi", mirror: "Tanlangan mahsulot", more: "Batafsil", all: "Butun palitra" },
} as const;

/** Светлый ли цвет таблетки — от этого зависит, тёмным или светлым выдавлено название */
function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
}

/** Фото в зеркале: old — под блеском, wait — ещё грузится (виден блеск), new — проступает вслед за волной */
function Photo({ src, state, onLoad }: { src: string; state: "old" | "wait" | "new"; onLoad?: () => void }) {
  return (
    <span className="vp-shot" data-state={state}>
      <Image src={src} alt="" fill sizes="(min-width: 1024px) 18rem, 34vw" className="object-cover" onLoad={onLoad} />
    </span>
  );
}

/**
 * Витрина-палетка: раскрытая пудреница. В корпусе — таблетки, по одной на товар (цвет с его фото),
 * в зеркале — выбранный товар. При смене по фото проходит волна блеска этого цвета, следом проступает новое. Пока палетку не трогали, товары сменяются сами.
 * Стили — «Витрина-палетка» в globals.css.
 */
export function Vitrina({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  const L = T[lang];
  const { add, setOpen } = useCart();
  const extra = useExtraProducts();
  const list = useMemo(() => {
    const at = (slug: string) => (ORDER.indexOf(slug) + 1 || 999);
    return [...[...products].sort((a, b) => at(a.slug) - at(b.slug)), ...extra].filter((p) => p.images[0]);
  }, [extra]);

  // прошлый товар остаётся под блеском, пока его не закроет новое фото
  const [view, setView] = useState<{ slug: string; prev: string | null }>({ slug: "dior-glow-stick-012-rosewood", prev: null });
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const { slug } = view;
  const [cat, setCat] = useState<Category | null>(null);
  const [added, setAdded] = useState("");
  const [touched, setTouched] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // сама листает, пока видна и пока не выбрали товар руками
  useEffect(() => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (root.current) io.observe(root.current);
    const id = setInterval(() => {
      if (!visible || document.hidden) return;
      // через 5 таблеток — чтобы оттенки соседних товаров отличались
      setView((v) => ({ slug: list[(list.findIndex((p) => p.slug === v.slug) + 5) % list.length].slug, prev: v.slug }));
    }, AUTO_MS);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, [list, touched]);

  const p = list.find((x) => x.slug === slug) ?? list[0];
  if (!p) return null;
  const pan = panOf(p);
  const before = list.find((x) => x.slug === view.prev);
  const d = getDetails(p.slug);
  const points = d?.kind === "care" ? d.points[lang].slice(0, 3) : [];
  const quick = p.variants?.[0]?.label;
  const href = productHref(lang, p);
  const cats = CATEGORIES.filter((c) => list.some((x) => x.category === c));

  const choose = (s: string) => {
    setTouched(true);
    setView((v) => (v.slug === s ? v : { slug: s, prev: v.slug }));
  };

  return (
    <div className="shell pt-8" ref={root} onPointerDown={() => setTouched(true)} onFocus={() => setTouched(true)}>
      <div className="vp-case" style={{ ["--vp-c" as string]: pan.color, ["--mask" as string]: `url(${BASE}/brand/gloss-mask.webp)`, ["--gloss" as string]: `url(${BASE}/brand/gloss.webp)` }}>
        {/* ——— крышка с зеркалом ——— */}
        <section aria-label={L.mirror} className="vp-lid">
          <div className="vp-mirror">
            <span aria-hidden className="vp-tint" />
            <span key={`c-${p.slug}`} aria-hidden className="vp-puff" />
            <div className="vp-view">
              <Link href={href} className="vp-photo" tabIndex={-1} aria-hidden>
                {before ? <Photo key={before.slug} src={before.images[0]} state="old" /> : null}
                <span key={`coat-${p.slug}`} className="vp-coat" />
                <Photo
                  key={p.slug}
                  src={p.images[0]}
                  // первый товар открывается и без скриптов
                  state={loaded[p.slug] || !before ? "new" : "wait"}
                  onLoad={() => setLoaded((l) => (l[p.slug] ? l : { ...l, [p.slug]: true }))}
                />
              </Link>
              <div aria-live={touched ? "polite" : "off"}>
                <div key={`t-${p.slug}`} className="vp-text">
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-cocoa">{p.brand}</p>
                  <h2 className="mt-1 text-[1.05rem] font-semibold leading-tight tracking-[-0.015em] text-balance lg:text-[1.55rem]">
                    <Link href={href} className="hover:text-rose-deep">
                      {p.name}
                    </Link>
                  </h2>
                  {points.length ? (
                    <ul className="mt-4 hidden space-y-1.5 text-[0.9rem] leading-snug text-ink/85 lg:block">
                      {points.map((x) => (
                        <li key={x} className="flex gap-2.5">
                          <span aria-hidden className="mt-[0.45em] size-1.5 shrink-0 rounded-full" style={{ background: pan.color }} />
                          {x}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-1.5 font-display text-[1.05rem] font-medium text-rose-deep lg:mt-4 lg:text-[1.5rem]">{priceLabel(p, lang)}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 lg:mt-4">
                  {p.usd ? null : (
                    <button
                      type="button"
                      className={`btn btn-primary min-h-10 px-4 text-sm lg:min-h-12 lg:px-6 ${added === p.slug ? "bg-rose" : ""}`}
                      onClick={() => {
                        if (added === p.slug) return setOpen(true);
                        add(p.slug, quick);
                        setAdded(p.slug);
                      }}
                    >
                      {added === p.slug ? t.product.added : t.product.add}
                    </button>
                  )}
                  <Link href={href} className="btn btn-ghost hidden min-h-10 px-4 text-sm sm:inline-flex lg:min-h-12 lg:px-5">
                    {L.more}
                  </Link>
                  <Heart slug={p.slug} name={p.name} lang={lang} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <span aria-hidden className="vp-hinge">
          <i />
          <i />
        </span>

        {/* ——— таблетки ——— */}
        <section aria-label={L.palette} className="vp-base">
          <div className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none] lg:flex-wrap">
            {[null, ...cats].map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={cat === c}
                onClick={() => {
                  setCat(c);
                  const first = c && list.find((x) => x.category === c);
                  if (first && p.category !== c) choose(first.slug);
                }}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[0.8rem] transition-colors ${
                  cat === c ? "border-gold bg-gold text-ink" : "border-paper/20 text-paper/80 hover:border-gold hover:text-paper"
                }`}
              >
                {c ? t.categories[c] : L.all}
              </button>
            ))}
          </div>
          <ul className="vp-pans">
            {list.map((x, i) => {
              const s = panOf(x);
              return (
                <li key={x.slug} className={cat && x.category !== cat ? "vp-dim" : ""} style={{ ["--i" as string]: i }}>
                  <button
                    type="button"
                    onClick={() => choose(x.slug)}
                    aria-pressed={x.slug === p.slug}
                    aria-label={`${x.brand} ${x.name}`}
                    title={`${x.brand} ${x.name}`}
                    data-finish={s.finish}
                    data-light={isLight(s.color) ? "" : undefined}
                    className="vp-pan"
                    style={{ ["--p" as string]: s.color }}
                  >
                    <span>{x.brand}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
