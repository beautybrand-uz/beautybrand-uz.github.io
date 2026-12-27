"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { TelegramIcon } from "./cart-drawer";
import { ALL_CATEGORIES, products } from "@/data/products";
import { productHref, useExtraProducts } from "@/lib/extra-products";
import { getDict, type Locale } from "@/lib/i18n";
import { priceLabel } from "@/lib/price";
import { searchProducts } from "@/lib/search";
import { byBrands } from "@/lib/showcase";
import { setSearchOpen, useSearchOpen } from "@/lib/search-ui";
import { telegramLink } from "@/lib/site";
import { useSite } from "@/lib/site-data";
import { track } from "@/lib/track";
import { Lines } from "./lines";

const T = {
  ru: {
    open: "Поиск",
    label: "Поиск по магазину",
    hint: "Dior, помада, керастаз…",
    close: "Закрыть поиск",
    brands: "Бренды",
    sections: "Разделы",
    all: (n: number) => `Показать все: ${n}`,
    none: "Такого на сайте нет, но в магазинах товаров больше. Спросите менеджера, он проверит.",
    ask: "Спросить в Telegram",
    askText: (q: string) => `Здравствуйте! Ищу «${q}». Есть в наличии?`,
  },
  uz: {
    open: "Qidiruv",
    label: "Do‘kon bo‘yicha qidiruv",
    hint: "Dior, pomada, kerastase…",
    close: "Qidiruvni yopish",
    brands: "Brendlar",
    sections: "Bo‘limlar",
    all: (n: number) => `Hammasini ko‘rsatish: ${n}`,
    none: "Saytda bunday mahsulot yo‘q, lekin do‘konlarda mahsulot ko‘proq. Menejerdan so‘rang, u tekshirib beradi.",
    ask: "Telegramda so‘rash",
    askText: (q: string) => `Assalomu alaykum! «${q}» qidiryapman. Mavjudmi?`,
  },
} as const;

export function SearchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function SearchButton({ lang, className = "" }: { lang: Locale; className?: string }) {
  return (
    <button type="button" onClick={() => setSearchOpen(true)} aria-label={T[lang].open} title={T[lang].open} className={`icon-btn ${className}`}>
      <SearchIcon />
    </button>
  );
}

const SHOWN = 6;

/** Окно поиска поверх страницы: товары — по мере набора, пустой запрос — бренды и разделы. Открывается и клавишей «/» */
export function SearchDialog({ lang }: { lang: Locale }) {
  const t = T[lang];
  const d = getDict(lang);
  const open = useSearchOpen();
  const { manager } = useSite();
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const extra = useExtraProducts();
  const found = useMemo(() => (q.trim() ? searchProducts([...extra, ...products], q) : []), [q, extra]);

  // что ищут — в аналитику: когда перестали печатать на секунду с лишним, один раз за окно
  const asked = useRef("");
  useEffect(() => {
    const text = q.trim().toLowerCase().slice(0, 60);
    if (!open || text.length < 3 || text === asked.current) return;
    const id = setTimeout(() => {
      asked.current = text;
      track("search", text);
    }, 1200);
    return () => clearTimeout(id);
  }, [q, open]);

  // самые большие бренды, по алфавиту
  const brands = useMemo(
    () => [...byBrands([...extra, ...products])].slice(0, 36).map(([b]) => b).sort((a, b) => a.localeCompare(b)),
    [extra],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.body.style.overflow = "hidden";
    }
    if (!open && el.open) el.close();
    if (!open) document.body.style.overflow = "";
  }, [open]);

  // переход по ссылке закрывает окно
  useEffect(() => setSearchOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const close = () => setSearchOpen(false);
  const chip = "rounded-full border border-line bg-white/70 px-3.5 py-2 text-sm transition-colors hover:border-ink";

  return (
    <dialog
      ref={ref}
      aria-label={t.label}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      className="search-sheet m-0 max-h-dvh w-full max-w-none bg-transparent p-0 text-ink"
    >
      <div className="max-h-dvh overflow-y-auto rounded-b-[2rem] bg-paper shadow-2xl">
        <div className="shell pb-8 pt-4 sm:pt-6">
          <form action={`/${lang}/catalog`} onSubmit={(e) => e.preventDefault()} role="search" className="flex items-center gap-2 border-b border-ink pb-2">
            <SearchIcon size={22} />
            <input
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.hint}
              aria-label={t.label}
              className="search-input h-12 min-w-0 flex-1 bg-transparent font-display text-xl outline-none placeholder:text-cocoa/60 sm:text-2xl"
            />
            <button type="button" onClick={close} aria-label={t.close} className="icon-btn border-transparent bg-transparent">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </form>

          {q.trim() ? (
            <div className="pt-5" aria-live="polite">
              {found.length ? (
                <>
                  <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                    {found.slice(0, SHOWN).map((p) => (
                      <li key={p.slug}>
                        <Link href={productHref(lang, p)} onClick={close} className="flex items-center gap-3.5 rounded-xl p-2 transition-colors hover:bg-well">
                          <span className="relative block h-[4.5rem] w-14 shrink-0 overflow-hidden rounded-lg bg-well">
                            {p.images[0] ? <Image src={p.images[0]} alt="" fill sizes="56px" className="object-cover" /> : null}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-cocoa">{p.brand}</span>
                            <span className="line-clamp-2 block text-[0.95rem] font-medium leading-snug">{p.name}</span>
                            <span className="mt-0.5 block text-sm text-rose-deep">{priceLabel(p, lang)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {found.length > SHOWN ? (
                    <Link href={`/${lang}/catalog?q=${encodeURIComponent(q.trim())}`} onClick={close} className="btn btn-primary mt-5">
                      {t.all(found.length)}
                    </Link>
                  ) : null}
                </>
              ) : (
                <div className="flex flex-col items-start gap-4">
                  <p className="max-w-[52ch] text-cocoa"><Lines text={t.none} /></p>
                  <a href={telegramLink(manager, t.askText(q.trim()))} target="_blank" rel="noopener" className="btn btn-primary">
                    <TelegramIcon />
                    {t.ask}
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-6 pt-6 lg:grid-cols-[1fr_1.6fr]">
              <div>
                <p className="text-sm font-semibold">{t.sections}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {ALL_CATEGORIES.filter((c) => c !== "fragrance").map((c) => (
                    <li key={c}>
                      <Link href={`/${lang}/c/${c}`} onClick={close} className={`block ${chip}`}>
                        {d.categories[c]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold">{t.brands}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {brands.map((b) => (
                    <li key={b}>
                      <button type="button" onClick={() => setQ(b)} className={chip}>
                        {b}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
