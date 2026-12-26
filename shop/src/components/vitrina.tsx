"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "./cart";
import { Heart } from "./heart";
import { getDetails } from "@/data/details";
import { PANS, panOf } from "@/data/pans";
import { CATEGORIES, products, type Category, type ProductWithImages } from "@/data/products";
import { productHref, useExtraProducts } from "@/lib/extra-products";
import { getDict, type Locale } from "@/lib/i18n";
import { priceLabel } from "@/lib/price";

const AUTO_MS = 4200;
const ORDER = Object.keys(PANS);
/** Таблеток на одном слое палетки: 4 ряда по 7, на телефоне 7 рядов по 4 */
const PER = 28;

const T = {
  ru: { palette: "Палетка товаров", mirror: "Выбранный товар", more: "Подробнее", all: "Вся палетка", allOf: (n: number) => `все ${n}`, prev: "Предыдущий слой", next: "Следующий слой", layer: "Слой" },
  uz: { palette: "Mahsulotlar palitrasi", mirror: "Tanlangan mahsulot", more: "Batafsil", all: "Butun palitra", allOf: (n: number) => `hammasi ${n}`, prev: "Oldingi qavat", next: "Keyingi qavat", layer: "Qavat" },
} as const;

/** Светлый ли цвет таблетки — от этого зависит, тёмным или светлым выдавлено название */
function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
}

function Flip({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid size-11 place-items-center rounded-full border border-paper/25 transition-colors hover:border-gold hover:text-gold">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** Фото в зеркале: old — прошлое, снизу; wait — ещё грузится; new — проявляется поверх */
function Photo({ src, state, onLoad }: { src: string; state: "old" | "wait" | "new"; onLoad?: () => void }) {
  return (
    <span className="vp-shot" data-state={state}>
      <Image src={src} alt="" fill sizes="(min-width: 1024px) 18rem, 34vw" className="object-cover" onLoad={onLoad} />
    </span>
  );
}

/**
 * Витрина-палетка: раскрытая пудреница. В корпусе — таблетки, по одной на товар (цвет с его фото),
 * в зеркале — выбранный товар. При смене новое фото мягко проявляется поверх старого. Пока палетку не трогали, товары сменяются сами.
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

  // прошлый товар остаётся снизу, пока поверх не проявится новый
  const [view, setView] = useState<{ slug: string; prev: string | null }>({ slug: "dior-glow-stick-012-rosewood", prev: null });
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const { slug } = view;
  const [cat, setCat] = useState<Category | null>(null);
  const [page, setPage] = useState(0);
  const [added, setAdded] = useState("");
  const [touched, setTouched] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const swipe = useRef<[number, number] | null>(null);

  // пока товары помещаются в палетку, таблетка — это товар, а раздел просто подсвечивается;
  // когда их больше, таблетка — это бренд. Открытый бренд показывает фото всех своих товаров.
  const [brand, setBrand] = useState<string | null>(null);
  const byBrand = list.length > PER;
  const groups = useMemo(() => {
    const m = new Map<string, ProductWithImages[]>();
    for (const p of list) if (!byBrand || !cat || p.category === cat) m.set(p.brand, [...(m.get(p.brand) ?? []), p]);
    return m;
  }, [list, byBrand, cat]);
  const pool = useMemo(
    () => (brand ? (groups.get(brand) ?? []) : byBrand ? [...groups.values()].map((g) => g[0]) : list),
    [list, groups, brand, byBrand],
  );
  const pages = Math.max(1, Math.ceil(pool.length / PER));
  const at = Math.min(page, pages - 1);
  const pans = useMemo(() => pool.slice(at * PER, (at + 1) * PER), [pool, at]);
  const open = (b: string | null) => {
    setTouched(true);
    setBrand(b);
    setPage(0);
  };
  const flip = (d: 1 | -1) => {
    setTouched(true);
    setPage((at + d + pages) % pages);
  };

  // сама листает, пока видна и пока не выбрали товар руками
  useEffect(() => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (root.current) io.observe(root.current);
    const id = setInterval(() => {
      if (!visible || document.hidden) return;
      // через 5 таблеток — чтобы оттенки соседних товаров отличались
      setView((v) => ({ slug: pans[(pans.findIndex((p) => p.slug === v.slug) + 5) % pans.length].slug, prev: v.slug }));
    }, AUTO_MS);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, [pans, touched]);

  const p = list.find((x) => x.slug === slug) ?? list[0];
  if (!p) return null;
  const pan = panOf(p);
  const before = list.find((x) => x.slug === view.prev);
  const d = getDetails(p.slug);
  const points = d?.kind === "care" ? d.points[lang].slice(0, 3) : [];
  const quick = p.variants?.[0]?.label;
  const ofBrand = groups.get(p.brand)?.length ?? 0;
  const href = productHref(lang, p);
  const cats = CATEGORIES.filter((c) => list.some((x) => x.category === c));

  const choose = (s: string) => {
    setTouched(true);
    setView((v) => (v.slug === s ? v : { slug: s, prev: v.slug }));
  };

  return (
    <div className="shell pt-8" ref={root} onPointerDown={() => setTouched(true)} onFocus={() => setTouched(true)}>
      <div className="vp-case" style={{ ["--vp-c" as string]: pan.color }}>
        {/* ——— крышка с зеркалом ——— */}
        <section aria-label={L.mirror} className="vp-lid">
          <div className="vp-mirror">
            <span aria-hidden className="vp-tint" />
            <div className="vp-view">
              <Link href={href} className="vp-photo" tabIndex={-1} aria-hidden>
                {before ? <Photo key={before.slug} src={before.images[0]} state="old" /> : null}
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
                  <p className="flex items-center gap-2.5 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-cocoa">
                    {p.brand}
                    {!brand && ofBrand > 1 ? (
                      <button type="button" onClick={() => open(p.brand)} className="rounded-full border border-cocoa/35 px-2.5 py-1 text-[0.72rem] font-medium normal-case tracking-normal transition-colors hover:border-ink hover:text-ink">
                        {L.allOf(ofBrand)}
                      </button>
                    ) : null}
                  </p>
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
            {brand ? (
              <>
                <button type="button" onClick={() => open(null)} className="shrink-0 rounded-full border border-gold bg-gold px-3 py-1.5 text-[0.8rem] text-ink transition-colors hover:bg-paper">
                  ← {L.all}
                </button>
                <p className="shrink-0 px-2 py-1.5 text-[0.85rem] font-medium text-paper">
                  {brand} <span className="tabular-nums text-paper/60">{pool.length}</span>
                </p>
              </>
            ) : null}
            {(brand ? [] : [null, ...cats]).map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={cat === c}
                onClick={() => {
                  setCat(c);
                  setPage(0);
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
          <ul
            key={`${at}-${brand ?? (byBrand ? cat : "")}`}
            className="vp-pans"
            data-few={brand && pool.length <= 8 ? "" : undefined}
            style={touched ? { ["--wait" as string]: "0ms" } : undefined}
            onTouchStart={(e) => (swipe.current = [e.touches[0].clientX, e.touches[0].clientY])}
            onTouchEnd={(e) => {
              if (pages < 2 || !swipe.current) return;
              const dx = e.changedTouches[0].clientX - swipe.current[0];
              const dy = e.changedTouches[0].clientY - swipe.current[1];
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) flip(dx < 0 ? 1 : -1);
            }}
          >
            {pans.map((x, i) => {
              const s = panOf(x);
              const isBrand = byBrand && !brand;
              const many = groups.get(x.brand)?.length ?? 1;
              return (
                <li key={x.slug} className={!byBrand && !brand && cat && x.category !== cat ? "vp-dim" : ""} style={{ ["--i" as string]: i }}>
                  <button
                    type="button"
                    onClick={() => {
                      choose(x.slug);
                      if (isBrand && many > 1) open(x.brand);
                    }}
                    aria-pressed={isBrand ? x.brand === p.brand : x.slug === p.slug}
                    aria-label={isBrand ? `${x.brand}, ${many}` : `${x.brand} ${x.name}`}
                    title={isBrand ? x.brand : `${x.brand} ${x.name}`}
                    data-finish={brand ? undefined : s.finish}
                    data-photo={brand ? "" : undefined}
                    data-light={isLight(s.color) ? "" : undefined}
                    className="vp-pan"
                    style={{ ["--p" as string]: s.color }}
                  >
                    {brand ? <Image src={x.images[0]} alt="" fill sizes="(min-width: 1024px) 9rem, 30vw" className="object-cover" /> : null}
                    <span>
                      {brand ? x.name : x.brand}
                      {isBrand && many > 1 ? <b>{many}</b> : null}
                    </span>
                  </button>
                </li>
              );
            })}
            {/* пустые лунки — чтобы последний слой был той же высоты */}
            {pages > 1 ? Array.from({ length: PER - pans.length }, (_, i) => <li key={`w${i}`} aria-hidden className="vp-well" />) : null}
          </ul>
          {pages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-4 text-paper">
              <Flip label={L.prev} d="m15 5-7 7 7 7" onClick={() => flip(-1)} />
              <p className="min-w-24 text-center text-sm tabular-nums text-paper/80" aria-live="polite">
                {L.layer} {at + 1} / {pages}
              </p>
              <Flip label={L.next} d="m9 5 7 7-7 7" onClick={() => flip(1)} />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
