"use client";

import Image from "next/image";
import { canBuy, firstVariant, priceLabel, soldOutLabel } from "@/lib/price";
import { Tilt } from "./tilt";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useCart } from "./cart";
import { Heart } from "./heart";
import { ALL_CATEGORIES, products, type Category, type ProductWithImages } from "@/data/products";
import type { CatalogStart } from "@/data/totals";
import { getDict, type Locale } from "@/lib/i18n";
import { formatPrice } from "@/lib/site";
import { productHref, useExtraProducts, useExtraState } from "@/lib/extra-products";
import { MIN_ORDERS, hitLabel, orderedText, useSales } from "@/lib/sales";
import { PRICE_RANGES, inPrice, isPriceKey, priceRangeLabel, type PriceKey } from "@/lib/goals";
import { useRating } from "@/lib/ratings";
import { searchProducts } from "@/lib/search";
import { newestFirst } from "@/lib/showcase";
import { Lines } from "./lines";

const F = {
  ru: { sort: "Порядок", price: "Цена", sorts: { "": "Сначала новинки", cheap: "Дешевле", dear: "Дороже" }, sale: "Со скидкой", query: "Поиск", clear: "Сбросить", more: "Показать ещё", wait: "Загружаем…" },
  uz: { sort: "Tartib", price: "Narx", sorts: { "": "Avval yangilar", cheap: "Arzonroq", dear: "Qimmatroq" }, sale: "Chegirmada", query: "Qidiruv", clear: "Tozalash", more: "Yana ko‘rsatish", wait: "Yuklanmoqda…" },
} as const;
type Sort = "" | "cheap" | "dear";
/** Карточек за раз: делится на 2, 3, 4 и 6 колонок (столько же готовит сервер — CATALOG_STEP) */
const STEP = 48;
type Filters = { cat: Category | "all"; brand: string; price: PriceKey; sort: Sort; sale: boolean; q: string };
const NONE: Filters = { cat: "all", brand: "", price: "", sort: "", sale: false, q: "" };

function parse(params: URLSearchParams): Filters {
  const cat = params.get("cat");
  const price = params.get("price");
  const sort = params.get("sort");
  return {
    cat: ALL_CATEGORIES.find((c) => c === cat) ?? "all",
    brand: params.get("brand") ?? "",
    price: isPriceKey(price) ? price : "",
    sort: sort === "cheap" || sort === "dear" ? sort : "",
    sale: params.get("sale") === "1",
    q: params.get("q") ?? "",
  };
}

/** Следит за адресом: ссылка вида /ru/catalog?brand=Dior открывает каталог с этим фильтром */
function UrlFilters({ onChange }: { onChange: (f: Filters) => void }) {
  const params = useSearchParams();
  useEffect(() => onChange(parse(new URLSearchParams(params.toString()))), [params, onChange]);
  return null;
}

/**
 * `category` — страница раздела: категория зафиксирована, чипы категорий скрыты.
 * `start` — первые карточки и числа с сервера: видны сразу, пока в браузер едет весь каталог.
 */
export function Catalog({ lang, category, start }: { lang: Locale; category?: Category; start: CatalogStart }) {
  const t = getDict(lang);
  const f = F[lang];
  const [filters, setFilters] = useState<Filters>(NONE);
  const { brand, price, sort, sale, q } = filters;
  const cat = category ?? filters.cat;

  const [shown, setShown] = useState(STEP);
  // фильтры — в адресе: ссылкой можно поделиться, а «назад» со страницы товара их сохраняет
  const change = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setShown(STEP);
    const url = new URLSearchParams();
    if (!category && next.cat !== "all") url.set("cat", next.cat);
    if (next.brand) url.set("brand", next.brand);
    if (next.price) url.set("price", next.price);
    if (next.sort) url.set("sort", next.sort);
    if (next.sale) url.set("sale", "1");
    if (next.q.trim()) url.set("q", next.q);
    window.history.replaceState(null, "", url.size ? `?${url}` : window.location.pathname);
  };

  const { list: extra, done } = useExtraState();
  const ready = extra.length > 0;
  const all = useMemo(
    () => (ready ? newestFirst([...extra, ...products]) : start.list),
    [extra, ready, start],
  );
  const counts = useMemo(() => {
    const m: Partial<Record<Category, number>> = {};
    for (const p of all) m[p.category] = (m[p.category] ?? 0) + 1;
    return ready ? m : start.counts;
  }, [all, ready, start]);
  const brands = useMemo(
    () => [...new Set(all.filter((p) => !category || p.category === category).map((p) => p.brand))].sort((a, b) => a.localeCompare(b)),
    [all, category],
  );
  const hasSale = all.some((p) => p.oldPrice && (!category || p.category === category));

  const list = useMemo(() => {
    const found = searchProducts(all, q).filter(
      (p) => (cat === "all" || p.category === cat) && (!brand || p.brand === brand) && (!sale || p.oldPrice) && inPrice(p, price),
    );
    if (!sort) return found;
    const dir = sort === "cheap" ? 1 : -1;
    // товары с ценой в долларах («под заказ») и без цены — в конце
    return [...found].sort((a, b) => Number(!canBuy(a)) - Number(!canBuy(b)) || (a.price - b.price) * dir);
  }, [all, cat, brand, price, sale, sort, q]);

  const active = !!(brand || price || sale || q || (!category && cat !== "all"));
  // фильтр уже выбран, а весь каталог ещё едет: не показываем «ничего не нашлось»
  const pending = !done && (active || !!sort);
  const reset = () => change({ ...NONE, sort });

  return (
    <div>
      <Suspense fallback={null}>
        <UrlFilters onChange={setFilters} />
      </Suspense>
      <div className="sticky top-[calc(4.25rem+3px)] z-20 -mx-[var(--gutter)] border-b border-line/70 bg-paper/95 px-[var(--gutter)] py-3 backdrop-blur-md">
        {category ? null : (
          <div className="-mx-[var(--gutter)] mb-2.5 flex gap-2 overflow-x-auto px-[var(--gutter)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip active={cat === "all"} onClick={() => change({ cat: "all" })}>
              {t.catalog.all} <span className="opacity-60">{ready ? all.length : start.total}</span>
            </Chip>
            {ALL_CATEGORIES.filter((c) => counts[c]).map((c) => (
              <Chip key={c} active={cat === c} onClick={() => change({ cat: c })}>
                {t.categories[c]} <span className="opacity-60">{counts[c]}</span>
              </Chip>
            ))}
          </div>
        )}
        <div className="-mx-[var(--gutter)] flex items-center gap-2 overflow-x-auto px-[var(--gutter)] [scrollbar-width:none] sm:mx-0 sm:px-0">
          {/* на телефоне вместо поля — «Поиск» в нижней панели */}
          <label className="relative hidden min-w-56 flex-1 md:block">
            <span className="sr-only">{t.catalog.search}</span>
            <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa" width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input type="search" className="field h-11 min-h-0 rounded-full py-0 pl-10" placeholder={t.catalog.search} value={q} onChange={(e) => change({ q: e.target.value })} />
          </label>
          <Pick label={t.catalog.brand} value={brand} onChange={(v) => change({ brand: v })} options={[["", t.catalog.allBrands], ...brands.map((b): [string, string] => [b, b])]} />
          <Pick
            label={f.price}
            value={price}
            onChange={(v) => change({ price: isPriceKey(v) ? v : "" })}
            options={[["", priceRangeLabel("", lang)], ...PRICE_RANGES.map((r): [string, string] => [r.key, priceRangeLabel(r.key, lang)])]}
          />
          <Pick label={f.sort} value={sort} plain onChange={(v) => change({ sort: v as Sort })} options={(["", "cheap", "dear"] as const).map((s) => [s, f.sorts[s]])} />
          {hasSale ? (
            <Chip active={sale} onClick={() => change({ sale: !sale })}>
              {f.sale}
            </Chip>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-cocoa">
        <p aria-live="polite">{pending ? f.wait : t.catalog.found(ready ? list.length : start.total)}</p>
        {q ? (
          <p className="md:hidden">
            {f.query}: «{q}»
          </p>
        ) : null}
        {active ? (
          <button type="button" onClick={reset} className="underline underline-offset-4 hover:text-ink">
            {f.clear}
          </button>
        ) : null}
      </div>

      {pending ? (
        <div className="min-h-[60vh]" aria-busy="true" />
      ) : list.length === 0 ? (
        <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl bg-well p-6">
          <p className="text-cocoa"><Lines text={t.catalog.empty} /></p>
          <button type="button" className="btn btn-ghost" onClick={reset}>
            {t.catalog.reset}
          </button>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {list.slice(0, shown).map((p, i) => (
            <li key={p.slug}>
              <ProductCard p={p} lang={lang} priority={!active && i < 4} />
            </li>
          ))}
        </ul>
      )}
      {list.length > shown ? (
        <div className="mt-10 flex justify-center">
          <button type="button" className="btn btn-ghost" onClick={() => setShown(shown + STEP)}>
            {f.more} <span className="tabular-nums opacity-60">{list.length - shown}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Выпадающий список-таблетка; выбранный фильтр выделен */
function Pick({ label, value, onChange, options, plain }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; plain?: boolean }) {
  return (
    <label className="shrink-0">
      <span className="sr-only">{label}</span>
      <select className="pill-select" data-on={value && !plain ? "" : undefined} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full border px-3.5 py-2 text-sm transition-colors ${
        active ? "border-ink bg-ink text-paper" : "border-line bg-white/60 text-ink hover:border-cocoa"
      }`}
    >
      {children}
    </button>
  );
}

export function ProductCard({ p, lang, priority }: { p: ProductWithImages; lang: Locale; priority?: boolean }) {
  const t = getDict(lang);
  const { add, setQty, lines } = useCart();
  // сколько штук этого товара уже в корзине (все варианты)
  // «+» на карточке добавляет первый вариант (5 ml, первый оттенок); другой — на странице товара
  const quick = firstVariant(p);
  const qty = lines.filter((l) => l.slug === p.slug && l.variant === quick).reduce((n, l) => n + l.qty, 0);
  const href = productHref(lang, p);
  const sales = useSales();
  useExtraProducts(); // перерисовать карточку, когда придут правки из админки
  const ordered = sales.orders.get(p.slug) ?? 0;
  const hit = sales.hits.has(p.slug);
  const rating = useRating(p.slug);

  return (
    <article className="group flex h-full flex-col font-product">
      <div className="relative">
      <Tilt max={7} radius="0.75rem">
      <Link href={href} className="card-3d relative block aspect-[4/5] overflow-hidden rounded-xl bg-well">
        {p.images[0] ? (
          <Image
            src={p.images[0]}
            alt={`${p.brand} ${p.name}`}
            fill
            priority={priority}
            sizes="(min-width: 1280px) 16vw, (min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${p.soldOut ? "opacity-55" : ""}`}
          />
        ) : null}
        {p.oldPrice || hit || p.soldOut ? (
          <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
            {p.soldOut ? <span className="rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-paper">{soldOutLabel[lang]}</span> : null}
            {hit ? (
              <span className="hit-badge flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-paper">
                <FlameIcon />
                {hitLabel(lang)}
              </span>
            ) : null}
            {p.oldPrice ? (
              <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-rose">
                −{Math.round((1 - p.price / p.oldPrice) * 100)}%
              </span>
            ) : null}
          </span>
        ) : null}
      </Link>
      </Tilt>
      <Heart slug={p.slug} name={p.name} lang={lang} className="absolute right-2 top-2 z-[2]" />
      <div className="absolute bottom-2.5 right-2.5 z-[2]">
          {!canBuy(p) ? (
            <Link
              href={href}
              className="relative grid size-10 shrink-0 place-items-center rounded-full bg-paper text-ink shadow-sm transition-colors hover:bg-ink hover:text-paper"
              aria-label={`${t.catalog.choose}: ${p.name}${qty ? ` (${qty})` : ""}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {qty ? (
                <span key={qty} className="qty-pop absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-rose px-1 text-[0.7rem] font-bold leading-5 text-white">
                  {qty}
                </span>
              ) : null}
            </Link>
          ) : qty ? (
            /* уже в корзине — переключатель количества */
            <div className="stepper flex h-10 items-center rounded-full bg-ink text-paper shadow-sm" role="group" aria-label={`${p.name}: ${qty}`}>
              <button
                type="button"
                onClick={() => setQty(p.slug, quick, qty - 1)}
                className="grid size-10 place-items-center rounded-full transition-colors hover:bg-white/10"
                aria-label={qty === 1 ? t.cart.remove : t.cart.less}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                  <path d="M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </button>
              <span key={qty} className="qty-pop min-w-5 text-center text-sm font-bold tabular-nums" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => add(p.slug, quick)}
                className="grid size-10 place-items-center rounded-full transition-colors hover:bg-white/10"
                aria-label={t.cart.more}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => add(p.slug, quick)}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-paper shadow-sm transition-colors hover:bg-rose-deep"
              aria-label={`${t.product.add}: ${p.name}${quick ? `, ${quick}` : ""}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
      </div>
      </div>
      <div className="flex flex-1 flex-col pt-3">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-cocoa">{p.brand}</p>
        <h3 className="mt-1 text-[1rem] font-semibold leading-snug tracking-[-0.015em] text-balance">
          <Link href={href} className="hover:text-rose-deep">
            {p.name}
          </Link>
        </h3>
        {rating ? (
          <p className="mt-1 flex items-center gap-1 text-[0.78rem] text-cocoa">
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden fill="var(--gold-deep)">
              <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8z" />
            </svg>
            <span className="font-semibold text-ink">{rating.avg.toFixed(1)}</span> {t.reviews.count(rating.count)}
          </p>
        ) : null}
        {ordered >= MIN_ORDERS ? (
          <p className="mt-1 flex items-center gap-1 text-[0.78rem] text-cocoa">
            <BagIcon />
            {orderedText(ordered, lang)}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-3">
          <span className="tag">{priceLabel(p, lang)}</span>
          {quick && qty ? <span className="text-xs text-cocoa">{quick} × {qty}</span> : null}
          {p.oldPrice ? <s className="text-xs text-cocoa">{formatPrice(p.oldPrice, t.currency)}</s> : null}
        </div>
      </div>
    </article>
  );
}

function FlameIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M12 2c.6 3.2-1.2 5-2.6 6.6C8 10.2 7 11.7 7 14a5 5 0 0 0 10 0c0-1.9-.8-3.4-1.8-4.6-.2 1.4-.9 2.4-2 2.9.4-3.6-.2-7.1-1.2-10.3Z" />
    </svg>
  );
}

export function BagIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M5.5 8h13l-1 12.5h-11L5.5 8Z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" strokeLinecap="round" />
    </svg>
  );
}
