"use client";

import { useContext } from "react";
import { GoodsContext } from "./goods";
import { CATEGORY_RU, productPath } from "./data";
import { ALL_CATEGORIES } from "@/data/products";

/** Страница сайта «/catalog» или полный адрес https://…; пусто — тоже можно */
export const okLink = (v: string) => !v || /^(https?:\/\/\S+|\/\S*)$/.test(v);

/** Ссылка для уведомления или истории: подсказывает страницы сайта и товары по названию */
export function LinkField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const goods = useContext(GoodsContext);
  const q = value.trim().toLowerCase();
  // товаров больше тысячи: подсказываем только подходящие к тому, что набрали
  const found = q.length > 1 && !q.startsWith("/") && !q.startsWith("http") ? goods.filter((p) => `${p.brand} ${p.name}`.toLowerCase().includes(q)).slice(0, 6) : [];
  const picked = value.startsWith("/") ? goods.find((p) => productPath(p.slug) === value.replace(/\/$/, "")) : undefined;
  return (
    <>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input id={id} list={`${id}-pages`} value={value} onChange={(e) => onChange(e.target.value)} className="a-input" placeholder="Название товара, /catalog или https://…" aria-describedby={`${id}-hint`} />
      <datalist id={`${id}-pages`}>
        <option value="/catalog">Весь каталог</option>
        <option value="/vitrina">Витрина</option>
        <option value="/accessories">Сумки и техника</option>
        {ALL_CATEGORIES.map((c) => (
          <option key={c} value={`/c/${c}`}>
            {CATEGORY_RU[c]}
          </option>
        ))}
      </datalist>
      {found.length ? (
        <ul className="a-panel mt-1.5 overflow-hidden !rounded-xl">
          {found.map((p) => (
            <li key={p.slug}>
              <button type="button" onClick={() => onChange(productPath(p.slug))} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--a-raised)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- маленькое превью */}
                <img src={p.images[0]} alt="" className="size-9 shrink-0 rounded-md object-cover" />
                <span className="min-w-0 truncate">
                  <span className="text-[var(--a-muted)]">{p.brand}</span> {p.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--a-muted)]">
        {picked ? `Откроется: ${picked.brand} ${picked.name}` : "Начните писать название товара и выберите его из списка."}
      </p>
    </>
  );
}
