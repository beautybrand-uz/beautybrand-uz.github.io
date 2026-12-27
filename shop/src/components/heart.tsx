"use client";

import { favorites, useFavorites } from "@/lib/saved";
import type { Locale } from "@/lib/i18n";
import { track } from "@/lib/track";

const T = {
  ru: { add: "В избранное", remove: "Убрать из избранного" },
  uz: { add: "Sevimlilarga", remove: "Sevimlilardan olib tashlash" },
} as const;

export function HeartIcon({ filled, size = 18 }: { filled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M12 20.2S3.8 15.4 3.8 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.2 2.8c0 6-8.2 10.8-8.2 10.8Z" />
    </svg>
  );
}

/** Сердце «в избранное»: список хранится в браузере, страница — /favorites */
export function Heart({ slug, name, lang, className = "" }: { slug: string; name: string; lang: Locale; className?: string }) {
  const on = useFavorites().includes(slug);
  const t = T[lang];
  return (
    <button
      type="button"
      onClick={() => {
        if (!on) track("fav", slug);
        favorites.toggle(slug);
      }}
      aria-pressed={on}
      aria-label={`${on ? t.remove : t.add}: ${name}`}
      title={on ? t.remove : t.add}
      className={`grid size-10 shrink-0 place-items-center rounded-full border transition-colors ${
        on ? "border-rose/30 bg-white text-rose" : "border-transparent bg-paper/85 text-ink/70 hover:text-rose"
      } ${className}`}
    >
      <span key={on ? "on" : "off"} className={on ? "heart-pop" : ""}>
        <HeartIcon filled={on} />
      </span>
    </button>
  );
}
