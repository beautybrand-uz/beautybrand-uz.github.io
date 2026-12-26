"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./cart";
import { HeartIcon } from "./heart";
import { SearchIcon } from "./search";
import type { Locale } from "@/lib/i18n";
import { useFavorites } from "@/lib/saved";
import { setSearchOpen } from "@/lib/search-ui";

const T = {
  ru: { nav: "Быстрые разделы", home: "Главная", catalog: "Каталог", search: "Поиск", fav: "Избранное", cart: "Корзина" },
  uz: { nav: "Tezkor bo‘limlar", home: "Bosh sahifa", catalog: "Katalog", search: "Qidiruv", fav: "Sevimlilar", cart: "Savat" },
} as const;

const S = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/**
 * Телефон: нижняя панель, как в приложении. На странице товара её нет — там внизу кнопка «В корзину».
 */
export function MobileTabbar({ lang }: { lang: Locale }) {
  const t = T[lang];
  const path = (usePathname() ?? "").replace(/\/$/, "");
  const { count, setOpen } = useCart();
  const favs = useFavorites().length;
  if (/\/(p\/|item)/.test(path)) return null;

  const cell = (on: boolean) => `relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.68rem] leading-none transition-colors ${on ? "font-semibold text-rose-deep" : "text-ink/75"}`;
  const badge = (n: number) =>
    n ? (
      <span key={n} aria-hidden className="qty-pop absolute -right-2.5 -top-1.5 min-w-[1.05rem] place-items-center rounded-full bg-rose px-1 text-[0.62rem] font-bold leading-[1.05rem] text-white">
        {n}
      </span>
    ) : null;

  return (
    <nav aria-label={t.nav} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      <ul className="grid h-16 grid-cols-5">
        <li>
          <Link href={`/${lang}`} aria-current={path === `/${lang}` ? "page" : undefined} className={cell(path === `/${lang}`)}>
            <svg {...S} aria-hidden>
              <path d="M4 10.5 12 4l8 6.5M6 9v10.5h12V9M10 19.5v-5h4v5" />
            </svg>
            {t.home}
          </Link>
        </li>
        <li>
          <Link href={`/${lang}/catalog`} aria-current={path.endsWith("/catalog") ? "page" : undefined} className={cell(/\/(catalog|c\/)/.test(path))}>
            {/* палетка */}
            <svg {...S} aria-hidden>
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <circle cx="9" cy="9" r="1.9" />
              <circle cx="15" cy="9" r="1.9" />
              <circle cx="9" cy="15" r="1.9" />
              <circle cx="15" cy="15" r="1.9" />
            </svg>
            {t.catalog}
          </Link>
        </li>
        <li>
          <button type="button" onClick={() => setSearchOpen(true)} className={cell(false)}>
            <SearchIcon size={22} />
            {t.search}
          </button>
        </li>
        <li>
          <Link href={`/${lang}/favorites`} aria-label={favs ? `${t.fav}: ${favs}` : t.fav} aria-current={path.endsWith("/favorites") ? "page" : undefined} className={cell(path.endsWith("/favorites"))}>
            <span className="relative">
              <HeartIcon size={22} filled={favs > 0} />
              {badge(favs)}
            </span>
            {t.fav}
          </Link>
        </li>
        <li>
          <button type="button" onClick={() => setOpen(true)} aria-label={count ? `${t.cart}: ${count}` : t.cart} className={cell(false)}>
            <span className="relative">
              <svg {...S} aria-hidden>
                <path d="M5.5 8h13l-1 12.5h-11L5.5 8ZM9 10V6.5a3 3 0 0 1 6 0V10" />
              </svg>
              {badge(count)}
            </span>
            {t.cart}
          </button>
        </li>
      </ul>
    </nav>
  );
}
