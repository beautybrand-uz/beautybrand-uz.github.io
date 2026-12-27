"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ALL_CATEGORIES, type Category, type Variant } from "@/data/products";
import { AddProduct } from "./add-product";
import { CATEGORY_RU, change, errorText, plural, productUrl, sum, type Api, type Item, type RowPatch } from "./data";
import { StaffBadge } from "./staff";

const PAGE = 100;

type State = "all" | "stock" | "sold" | "hidden" | "sale" | "edited" | "added" | "ask";
const STATES: [State, string, (p: Item) => boolean][] = [
  ["all", "Все товары", () => true],
  ["stock", "В наличии", (p) => !p.soldOut],
  ["sold", "Нет в наличии", (p) => !!p.soldOut || !!p.variants?.some((v) => v.off)],
  ["hidden", "Скрытые", (p) => p.hidden],
  ["sale", "Со скидкой", (p) => !!p.oldPrice || !!p.variants?.some((v) => v.old)],
  ["ask", "Без цены", (p) => !p.usd && !p.price],
  ["edited", "Изменённые", (p) => p.inCatalog && !!p.row],
  ["added", "Добавленные вами", (p) => !p.inCatalog],
];

type Sort = "new" | "name" | "cheap" | "dear";
const SORTS: [Sort, string, ((a: Item, b: Item) => number) | null][] = [
  ["new", "Сначала новые", null],
  ["name", "По бренду", (a, b) => `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`)],
  ["cheap", "Сначала дешёвые", (a, b) => (a.price || Infinity) - (b.price || Infinity)],
  ["dear", "Сначала дорогие", (a, b) => b.price - a.price],
];

/* ——— скидка: старая цена запоминается, новая считается от неё и округляется до тысячи ——— */

const round = (n: number) => Math.round(n / 1000) * 1000;
const lowest = (vs: Variant[]) => (vs.some((v) => !v.off) ? vs.filter((v) => !v.off) : vs).reduce((a, b) => (b.price < a.price ? b : a));

/** null — скидку поставить нельзя: цена по запросу или в долларах */
export function discountPatch(p: Item, percent: number): RowPatch | null {
  if (p.usd || !p.price) return null;
  const cut = (price: number, old?: number) => {
    const from = old && old > price ? old : price;
    const to = round(from * (1 - percent / 100));
    return to > 0 && to < from ? { price: to, old: from } : null;
  };
  if (p.variants?.length) {
    const one = p.variants.length === 1;
    const variants = p.variants.map((v) => ({ ...v, ...cut(v.price, v.old ?? (one ? p.oldPrice : undefined)) }));
    if (!variants.some((v) => v.old)) return null;
    const low = lowest(variants);
    return { variants, price: low.price, old_price: low.old ?? null };
  }
  const c = cut(p.price, p.oldPrice);
  return c && { price: c.price, old_price: c.old };
}

export function noDiscountPatch(p: Item): RowPatch | null {
  if (!p.oldPrice && !p.variants?.some((v) => v.old)) return null;
  if (p.variants?.length) {
    const one = p.variants.length === 1;
    const variants = p.variants.map(({ old, ...v }) => ({ ...v, price: old ?? (one && p.oldPrice ? p.oldPrice : v.price) }));
    return { variants, price: lowest(variants).price, old_price: null };
  }
  return { price: p.oldPrice, old_price: null };
}

const I = {
  edit: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Zm9.5-13.5 4 4",
  hide: "M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13 13 0 0 1-2.8 3.9M6.6 6.6A13.3 13.3 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  show: "M2.5 12c1-2.5 4.5-7 9.5-7s8.5 4.5 9.5 7c-1 2.5-4.5 7-9.5 7s-8.5-4.5-9.5-7Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  copy: "M8 8V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3M5 8h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z",
  trash: "M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  open: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
};
function Ico({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const goodsN = (n: number) => `${n} ${plural(n, "товар", "товара", "товаров")}`;

/**
 * Товары: весь каталог сайта и добавленные в админке. Поиск и фильтры, правка одного товара
 * и действия сразу над многими: наличие, видимость, скидка, раздел, бренд, архив. Всё видно на сайте сразу.
 */
export function Products({
  api,
  items,
  archived,
  loading,
  onAdd,
  onArchive,
  onChange,
}: {
  api: Api;
  items: Item[];
  archived: number;
  loading: boolean;
  onAdd: () => void;
  onArchive: () => void;
  onChange: () => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");
  const [brand, setBrand] = useState("");
  const [state, setState] = useState<State>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [form, setForm] = useState<{ edit?: Item; copy?: Item; from: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // «Сделано» с кнопкой «Вернуть» — несколько секунд после каждого действия
  const [done, setDone] = useState<{ text: string; undo: () => void } | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 9000);
    return () => clearTimeout(t);
  }, [done]);

  const brands = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of items) if (cat === "all" || p.category === cat) n.set(p.brand, (n.get(p.brand) ?? 0) + 1);
    return [...n].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items, cat]);
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const test = STATES.find(([s]) => s === state)![2];
    const out = items.filter(
      (p) => (cat === "all" || p.category === cat) && (!brand || p.brand === brand) && test(p) && words.every((w) => `${p.brand} ${p.name} ${p.variants?.map((v) => v.label).join(" ") ?? ""}`.toLowerCase().includes(w)),
    );
    const by = SORTS.find(([s]) => s === sort)![2];
    return by ? [...out].sort(by) : out;
  }, [items, q, cat, brand, state, sort]);
  const shown = list.slice(0, limit);
  const chosen = useMemo(() => items.filter((p) => picked.has(p.slug)), [items, picked]);
  const allPicked = list.length > 0 && list.every((p) => picked.has(p.slug));

  const filter = (f: () => void) => {
    f();
    setLimit(PAGE);
  };
  const toggle = (slug: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (!n.delete(slug)) n.add(slug);
      return n;
    });

  const say = (text: string, undo: () => void) => setDone({ text, undo });

  /** Одна правка для многих товаров; make возвращает null — этот товар пропустить */
  async function run(targets: Item[], make: (p: Item) => RowPatch | null, text: (n: number) => string) {
    const todo = targets.flatMap((p) => {
      const patch = make(p);
      return patch ? [{ p, patch }] : [];
    });
    if (!todo.length) return setError("К этим товарам такое действие не подходит: у них нет цены в сумах или менять нечего.");
    setError("");
    setBusy(true);
    try {
      await api.saveProducts(todo.map(({ p, patch }) => change(p, patch)));
      const skipped = targets.length - todo.length;
      say(`${text(todo.length)}${skipped ? ` Пропущено: ${skipped}.` : ""}`, () => void undo(todo));
      onChange();
      return true;
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function undo(todo: { p: Item; patch: RowPatch }[]) {
    setDone(null);
    setBusy(true);
    try {
      // у товара не было правок — стираем строку целиком, иначе возвращаем прежние значения этих же полей
      const clean = todo.filter(({ p }) => !p.row);
      const few = clean.length <= 30;
      if (few) await Promise.all(clean.map(({ p }) => api.deleteProduct(p.slug)));
      const back = todo.flatMap(({ p, patch }) => {
        if (!p.row && few) return [];
        const c = change({ ...p, row: undefined }, {}).base!;
        const was = { ...c, sold_out: !!p.soldOut, deleted_at: null, ...p.row } as Record<string, unknown>;
        return [{ slug: p.slug, patch: Object.fromEntries(Object.keys(patch).map((k) => [k, was[k] ?? null])) as RowPatch }];
      });
      if (back.length) await api.saveProducts(back);
      onChange();
    } catch (e) {
      setError(errorText(e, "Не удалось вернуть."));
    } finally {
      setBusy(false);
    }
  }

  const stockOf = (list2: Item[], out: boolean) =>
    run(list2, () => ({ sold_out: out }), (n) => (n === 1 ? `«${list2[0].name}»: ${out ? "нет в наличии" : "есть в наличии"}.` : `${goodsN(n)}: ${out ? "нет в наличии" : "есть в наличии"}.`));
  const showOf = (list2: Item[], on: boolean) => run(list2, () => ({ published: on }), (n) => (n === 1 ? `«${list2[0].name}» ${on ? "снова на сайте" : "скрыт с сайта"}.` : `${goodsN(n)}: ${on ? "показаны на сайте" : "скрыты с сайта"}.`));
  async function remove(list2: Item[]) {
    const what = list2.length === 1 ? `«${list2[0].brand} ${list2[0].name}»` : goodsN(list2.length);
    if (!confirm(`Удалить ${what}?\n\nС сайта пропадёт сразу и 30 дней пролежит в архиве, оттуда можно вернуть. Потом удалится навсегда.`)) return;
    const at = new Date().toISOString();
    if (await run(list2, () => ({ deleted_at: at }), (n) => (n === 1 ? `«${list2[0].name}» в архиве.` : `${goodsN(n)} в архиве.`))) setPicked(new Set());
  }

  const open = (f: { edit?: Item; copy?: Item }) => {
    setForm({ ...f, from: window.scrollY });
    window.scrollTo({ top: 0 });
  };
  const close = () => {
    const top = form?.from ?? 0;
    setForm(null);
    requestAnimationFrame(() => window.scrollTo({ top }));
  };
  if (form) {
    const live = form.edit && (items.find((p) => p.slug === form.edit!.slug) ?? form.edit);
    return <AddProduct api={api} items={items} onSaved={onChange} edit={live} copy={form.copy} onDone={close} />;
  }

  const price = (p: Item) => {
    if (p.usd) return <span>{p.usd.length > 1 ? "от " : ""}{Math.min(...p.usd.map((u) => u.usd))} $</span>;
    if (!p.price) return <span className="text-[var(--a-muted)]">по запросу</span>;
    const many = p.variants && new Set(p.variants.map((v) => v.price)).size > 1;
    return (
      <>
        <span className="block whitespace-nowrap">
          {many ? "от " : ""}
          {sum(p.price)}
        </span>
        {p.oldPrice && p.oldPrice > p.price ? (
          <span className="block whitespace-nowrap text-xs text-[var(--a-muted)]">
            <s>{sum(p.oldPrice)}</s> <span className="font-semibold text-[var(--a-rose)]">−{Math.round((1 - p.price / p.oldPrice) * 100)}%</span>
          </span>
        ) : null}
      </>
    );
  };
  const options = (p: Item) => {
    const n = p.variants?.length ?? 0;
    if (n < 2) return null;
    const off = p.variants!.filter((v) => v.off).length;
    return `${n} ${plural(n, "вариант", "варианта", "вариантов")}${off ? `, нет: ${off}` : ""}`;
  };
  const stock = (p: Item, big?: boolean) => (
    <button
      type="button"
      onClick={() => void stockOf([p], !p.soldOut)}
      disabled={busy}
      title={p.soldOut ? "Отметить: есть в наличии" : "Отметить: нет в наличии"}
      className={`a-chip hover:opacity-80 ${big ? "min-h-10 px-3.5" : ""}`}
      style={{ color: p.soldOut ? "var(--a-grey)" : "var(--a-green)", background: "color-mix(in srgb, currentColor 13%, transparent)" }}
    >
      {p.soldOut ? "Нет в наличии" : "В наличии"}
    </button>
  );
  const marks = (p: Item) => (
    <>
      {p.hidden ? <span className="a-chip shrink-0 text-[var(--a-muted)]">скрыт</span> : null}
      {!p.inCatalog ? <span className="a-chip shrink-0 text-[var(--a-blue)]">добавлен</span> : p.row && !p.hidden ? <span className="a-chip shrink-0 text-[var(--a-amber)]">изменён</span> : null}
      <StaffBadge name={p.row?.updated_by ?? p.row?.created_by} title={p.row?.updated_by ? `Последней меняла: ${p.row.updated_by}` : undefined} />
    </>
  );
  const thumb = (p: Item, size: string) =>
    p.images[0] ? (
      // eslint-disable-next-line @next/next/no-img-element -- маленькое превью
      <img src={p.images[0]} alt="" loading="lazy" className={`${size} shrink-0 rounded-lg object-cover ${p.hidden ? "opacity-45" : ""}`} />
    ) : (
      <span className={`${size} shrink-0 rounded-lg bg-[var(--a-raised)]`} />
    );
  const actions = (p: Item) => (
    <>
      <button type="button" className="a-btn a-btn-line max-md:min-w-0 max-md:flex-1" onClick={() => open({ edit: p })}>
        <Ico d={I.edit} />
        Изменить
      </button>
      {(
        [
          [p.hidden ? I.show : I.hide, p.hidden ? "Показать на сайте" : "Скрыть с сайта", () => void showOf([p], p.hidden)],
          [I.copy, "Новый товар по образцу", () => open({ copy: p })],
          [I.trash, "Удалить в архив", () => void remove([p])],
        ] as const
      ).map(([d, label, act]) => (
        <button key={label} type="button" className="a-btn a-btn-quiet size-10 shrink-0 px-0" onClick={act} disabled={busy} aria-label={`${label}: ${p.brand} ${p.name}`} title={label}>
          <Ico d={d} />
        </button>
      ))}
      <a className="a-btn a-btn-quiet size-10 shrink-0 px-0" href={productUrl(p.slug)} target="_blank" rel="noopener" aria-label={`Открыть на сайте: ${p.brand} ${p.name}`} title="Открыть на сайте">
        <Ico d={I.open} />
      </a>
    </>
  );
  const check = (p: Item) => <input type="checkbox" className="a-check" checked={picked.has(p.slug)} onChange={() => toggle(p.slug)} aria-label={`Выбрать: ${p.brand} ${p.name}`} />;
  const filtered = !!q || cat !== "all" || !!brand || state !== "all";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium sm:text-4xl">Товары</h1>
          <p className="mt-1 text-sm text-[var(--a-muted)]">
            Всего {goodsN(items.length)}. Любая правка сразу видна на сайте.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="a-btn a-btn-line" onClick={onArchive}>
            Архив{archived ? <span className="a-num text-[var(--a-muted)]">{archived}</span> : null}
          </button>
          <button type="button" className="a-btn a-btn-gold" onClick={onAdd}>
            + Добавить товар
          </button>
        </div>
      </div>

      {error ? (
        <p className="a-panel mb-4 px-4 py-3 text-sm text-[var(--a-rose)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
        <input className="a-input max-lg:col-span-2" type="search" placeholder="Название, бренд или оттенок" value={q} onChange={(e) => filter(() => setQ(e.target.value))} aria-label="Поиск товаров" />
        <select
          className="a-input"
          value={cat}
          onChange={(e) =>
            filter(() => {
              setCat(e.target.value as Category | "all");
              setBrand("");
            })
          }
          aria-label="Раздел"
        >
          <option value="all">Все разделы</option>
          {ALL_CATEGORIES.filter((c) => items.some((p) => p.category === c)).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_RU[c]}
            </option>
          ))}
        </select>
        <select className="a-input" value={brand} onChange={(e) => filter(() => setBrand(e.target.value))} aria-label="Бренд">
          <option value="">Все бренды</option>
          {brands.map(([b, n]) => (
            <option key={b} value={b}>
              {b} ({n})
            </option>
          ))}
        </select>
        <select className="a-input" value={state} onChange={(e) => filter(() => setState(e.target.value as State))} aria-label="Показать">
          {STATES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select className="a-input" value={sort} onChange={(e) => filter(() => setSort(e.target.value as Sort))} aria-label="Порядок">
          {SORTS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm">
        <label className="flex cursor-pointer items-center gap-2.5 py-2">
          <input type="checkbox" className="a-check" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(list.map((p) => p.slug)))} disabled={!list.length} />
          {filtered ? `Выбрать найденные: ${list.length}` : `Выбрать все: ${list.length}`}
        </label>
        {filtered ? (
          <button
            type="button"
            className="a-btn a-btn-quiet"
            onClick={() =>
              filter(() => {
                setQ("");
                setCat("all");
                setBrand("");
                setState("all");
              })
            }
          >
            Сбросить фильтры
          </button>
        ) : null}
      </div>

      {shown.length ? (
        <>
          {/* телефон: карточки вместо широкой таблицы, кнопки под палец */}
          <ul className="a-panel divide-y divide-[var(--a-line)] md:hidden">
            {shown.map((p) => (
              <li key={p.slug} className="px-4 py-4">
                <div className="flex gap-3">
                  <label className="-m-2 grid cursor-pointer place-items-center self-start p-2 pt-5">{check(p)}</label>
                  {thumb(p, "size-16")}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-[var(--a-muted)]">
                      {p.brand} · {CATEGORY_RU[p.category].toLowerCase()}
                    </p>
                    <p className="font-medium leading-snug">{p.name}</p>
                    <p className="a-num mt-1 text-sm leading-snug">{price(p)}</p>
                    {options(p) ? <p className="mt-0.5 text-xs text-[var(--a-muted)]">{options(p)}</p> : null}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {stock(p, true)}
                  {marks(p)}
                </div>
                <div className="mt-2.5 flex items-center gap-0.5">{actions(p)}</div>
              </li>
            ))}
          </ul>
          <div className="a-panel relative hidden overflow-x-auto md:block">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead className="text-xs text-[var(--a-muted)]">
                <tr className="border-b border-[var(--a-line)]">
                  <th className="w-12 py-3 pl-4">
                    <span className="sr-only">Выбрать</span>
                  </th>
                  <th className="px-3 py-3 font-medium">Товар</th>
                  <th className="px-3 py-3 font-medium">Цена</th>
                  <th className="px-3 py-3 font-medium">Наличие</th>
                  <th className="px-3 py-3">
                    <span className="sr-only">Действия</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--a-line)]">
                {shown.map((p) => (
                  <tr key={p.slug} className={picked.has(p.slug) ? "bg-[var(--a-soft)]" : "hover:bg-[var(--a-raised)]/40"}>
                    <td className="py-2.5 pl-4">{check(p)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        {thumb(p, "size-12")}
                        <div className={`min-w-0 ${p.hidden ? "opacity-70" : ""}`}>
                          <span className="block text-xs text-[var(--a-muted)]">
                            {p.brand} · {CATEGORY_RU[p.category].toLowerCase()}
                            {options(p) ? ` · ${options(p)}` : ""}
                          </span>
                          <span className="block leading-snug">{p.name}</span>
                        </div>
                        <span className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5">{marks(p)}</span>
                      </div>
                    </td>
                    <td className="a-num px-3 py-2.5">{price(p)}</td>
                    <td className="px-3 py-2.5">{stock(p)}</td>
                    <td className="py-2.5 pl-3 pr-4">
                      <div className="flex items-center justify-end">{actions(p)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length > limit ? (
            <button type="button" className="a-btn a-btn-line mx-auto mt-5 flex" onClick={() => setLimit(limit + PAGE)}>
              Показать ещё {Math.min(PAGE, list.length - limit)} из {list.length - limit}
            </button>
          ) : null}
        </>
      ) : (
        <p className="a-panel px-5 py-10 text-center text-sm text-[var(--a-muted)]">{loading ? "Загружаем…" : "Ничего не нашлось. Попробуйте другое слово или сбросьте фильтры."}</p>
      )}
      {/* место под полосу действий, чтобы она не закрывала последний товар */}
      {picked.size ? <div aria-hidden className="h-40 md:h-24" /> : null}

      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-col items-center gap-2 lg:bottom-5 lg:left-[16.5rem] lg:right-6">
        <AnimatePresence>
          {done ? (
            <motion.div
              key="done"
              role="status"
              className="a-float pointer-events-auto flex max-w-full items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            >
              <span className="min-w-0 py-1">{done.text}</span>
              <button type="button" className="a-btn a-btn-gold shrink-0" onClick={done.undo}>
                Вернуть
              </button>
            </motion.div>
          ) : null}
          {picked.size ? (
            <motion.div
              key="bulk"
              className="a-float pointer-events-auto max-w-full rounded-3xl"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            >
              <Bulk
                n={chosen.length}
                busy={busy}
                brands={[...new Set(items.map((p) => p.brand))].sort((a, b) => a.localeCompare(b))}
                onStock={(out) => void stockOf(chosen, out)}
                onShow={(on) => void showOf(chosen, on)}
                onDiscount={(pct) => void run(chosen, (p) => (pct ? discountPatch(p, pct) : noDiscountPatch(p)), (n) => (pct ? `Скидка ${pct}%: ${goodsN(n)}.` : `Скидка убрана: ${goodsN(n)}.`))}
                onCategory={(c) => void run(chosen, (p) => (p.category === c ? null : { category: c }), (n) => `${goodsN(n)} теперь в разделе «${CATEGORY_RU[c]}».`)}
                onBrand={(b) => void run(chosen, (p) => (p.brand === b ? null : { brand: b }), (n) => `${goodsN(n)}: бренд «${b}».`)}
                onRemove={() => void remove(chosen)}
                onClear={() => setPicked(new Set())}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}

/** Полоса действий над выбранными товарами */
function Bulk({
  n,
  busy,
  brands,
  onStock,
  onShow,
  onDiscount,
  onCategory,
  onBrand,
  onRemove,
  onClear,
}: {
  n: number;
  busy: boolean;
  brands: string[];
  onStock: (out: boolean) => void;
  onShow: (on: boolean) => void;
  /** 0 — убрать скидку */
  onDiscount: (percent: number) => void;
  onCategory: (c: Category) => void;
  onBrand: (b: string) => void;
  onRemove: () => void;
  onClear: () => void;
}) {
  const [panel, setPanel] = useState<"" | "stock" | "show" | "sale" | "cat" | "brand">("");
  const [pct, setPct] = useState("10");
  const [cat, setCat] = useState<Category>("makeup");
  const [brand, setBrand] = useState("");
  const p = Number(pct);
  const okPct = Number.isInteger(p) && p >= 1 && p <= 90;
  const tab = (id: typeof panel, label: string) => (
    <button type="button" aria-expanded={panel === id} aria-pressed={panel === id} onClick={() => setPanel(panel === id ? "" : id)} className="a-tab min-h-10 whitespace-nowrap rounded-full px-3 text-sm font-medium">
      {label}
    </button>
  );
  return (
    <div className="p-2">
      {panel ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--a-line)] px-2 pb-2.5 pt-1.5 text-sm">
          {panel === "stock" ? (
            <>
              <button type="button" className="a-btn a-btn-gold" disabled={busy} onClick={() => onStock(false)}>
                Есть в наличии
              </button>
              <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => onStock(true)}>
                Нет в наличии
              </button>
            </>
          ) : panel === "show" ? (
            <>
              <button type="button" className="a-btn a-btn-gold" disabled={busy} onClick={() => onShow(true)}>
                Показать на сайте
              </button>
              <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => onShow(false)}>
                Скрыть с сайта
              </button>
            </>
          ) : panel === "sale" ? (
            <>
              <label className="flex items-center gap-2">
                Скидка, %
                <input className="a-input a-num !w-20" inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, "").slice(0, 2))} aria-invalid={!okPct} />
              </label>
              <button type="button" className="a-btn a-btn-gold" disabled={busy || !okPct} onClick={() => onDiscount(p)}>
                Поставить
              </button>
              <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => onDiscount(0)}>
                Убрать скидку
              </button>
            </>
          ) : panel === "cat" ? (
            <>
              <select className="a-input !w-auto" value={cat} onChange={(e) => setCat(e.target.value as Category)} aria-label="Новый раздел">
                {ALL_CATEGORIES.filter((c) => c !== "fragrance").map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_RU[c]}
                  </option>
                ))}
              </select>
              <button type="button" className="a-btn a-btn-gold" disabled={busy} onClick={() => onCategory(cat)}>
                Перенести
              </button>
            </>
          ) : (
            <>
              <input className="a-input !w-52" list="bulk-brands" placeholder="Название бренда" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Новый бренд" maxLength={60} />
              <datalist id="bulk-brands">
                {brands.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              <button type="button" className="a-btn a-btn-gold" disabled={busy || !brand.trim()} onClick={() => onBrand(brand.trim())}>
                Сменить
              </button>
            </>
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-0.5 gap-y-1 max-md:justify-center">
        <span className="a-num whitespace-nowrap px-3 text-sm font-semibold">Выбрано: {n}</span>
        {tab("stock", "Наличие")}
        {tab("show", "Видимость")}
        {tab("sale", "Скидка")}
        {tab("cat", "Раздел")}
        {tab("brand", "Бренд")}
        <button type="button" className="min-h-10 rounded-full px-3 text-sm font-medium text-[var(--a-rose)] hover:bg-[var(--a-raised)]" disabled={busy} onClick={onRemove}>
          В архив
        </button>
        <button type="button" className="min-h-10 rounded-full px-3 text-sm font-medium text-[var(--a-muted)] hover:bg-[var(--a-raised)]" onClick={onClear}>
          Снять выбор
        </button>
      </div>
    </div>
  );
}
