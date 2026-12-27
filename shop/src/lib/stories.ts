"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Locale } from "./i18n";
import { useStories, type StoryRow } from "./site-data";

/**
 * Истории на главной, как в Instagram: кружки, по нажатию — слайды на весь экран. Всё — из админки:
 * обычные истории живут 24 или 48 часов, «Актуальное» не исчезает. Просмотренные слайды помнит браузер.
 */
export type Slide = { kind: "img" | "video" | "text"; src?: string; poster?: string; text?: string; href?: string; cta?: string };
export type Story = { id: string; title: string; cover?: string; /** готовый кружок без фото: значок и цвет */ icon?: string; tone?: string; at?: string; highlight?: boolean; slides: Slide[] };

/** Ссылка из админки: «/catalog» — страница сайта на языке покупателя, https:// — чужой сайт */
export function siteHref(href: string, lang: Locale) {
  if (/^https?:\/\//.test(href)) return href;
  const path = href.trim().replace(/^\/?(ru|uz)(?=\/|$)/, "").replace(/^\/+/, "");
  return `/${lang}${path ? `/${path}` : ""}`;
}

const pick = (lang: Locale, ru?: string | null, uz?: string | null) => ((lang === "uz" && uz?.trim()) || ru?.trim() || undefined);

export function rowToStory(r: StoryRow, lang: Locale): Story {
  const href = r.href?.trim() ? siteHref(r.href, lang) : undefined;
  const slides: Slide[] = r.slides.map((x) => ({
    kind: x.src ? (x.kind === "video" ? "video" : "img") : "text",
    src: x.src || undefined,
    poster: x.poster || undefined,
    text: pick(lang, x.text, x.text_uz),
    href,
    cta: href ? (pick(lang, r.cta, r.cta_uz) ?? (lang === "ru" ? "Подробнее" : "Batafsil")) : undefined,
  }));
  const highlight = r.kind === "highlight";
  return { id: r.id, title: pick(lang, r.title, r.title_uz) ?? "", at: highlight ? undefined : r.created_at, highlight, cover: r.cover || coverOf(slides), slides };
}

export const coverOf = (slides: Slide[]) => slides.map((s) => (s.kind === "img" ? s.src : s.poster)).find(Boolean);

/** Сначала новые истории, за ними «Актуальное» в порядке из админки */
export function useSiteStories(lang: Locale): Story[] {
  const rows = useStories();
  return useMemo(() => {
    const order = [...rows].sort((a, b) => Number(a.kind === "highlight") - Number(b.kind === "highlight") || (a.kind === "highlight" ? (a.sort ?? 0) - (b.sort ?? 0) : b.created_at.localeCompare(a.created_at)));
    return order.map((r) => rowToStory(r, lang));
  }, [rows, lang]);
}

/* ——— просмотренные слайды (в этом браузере) ——— */
const SEEN_KEY = "bb-stories-seen";
const NONE = new Set<string>();
let seen: Set<string> | null = null;
const subs = new Set<() => void>();

function readSeen(): Set<string> {
  if (seen) return seen;
  try {
    seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    seen = new Set();
  }
  return seen;
}

/** Ключ слайда не зависит от языка и не хранит само фото, если оно записано внутри страницы (data:) */
export const slideKey = (s: Story, i: number) => `${s.id}:${s.slides[i]?.src?.startsWith("data:") ? i : (s.slides[i]?.src ?? i)}`;

export function markSeen(key: string) {
  const cur = readSeen();
  if (cur.has(key)) return;
  seen = new Set([...cur, key].slice(-400));
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    /* без памяти */
  }
  subs.forEach((f) => f());
}

export const useSeen = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    readSeen,
    () => NONE,
  );

export const isSeen = (s: Story, set: Set<string>) => s.slides.every((_, i) => set.has(slideKey(s, i)));
/** С какого слайда открывать: с первого непросмотренного (всё видели — с начала) */
export const firstUnseen = (s: Story, set: Set<string>) => Math.max(0, s.slides.findIndex((_, i) => !set.has(slideKey(s, i))));
export const seenNow = () => (typeof window === "undefined" ? NONE : readSeen());

/** «5 мин», «3 ч», «1 д» — сколько назад выложили */
export function ago(iso: string | undefined, lang: Locale): string {
  if (!iso) return "";
  const u = lang === "ru" ? ["только что", "мин", "ч", "д"] : ["hozirgina", "daq", "soat", "kun"];
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 1) return u[0];
  if (m < 60) return `${m} ${u[1]}`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} ${u[2]}` : `${Math.floor(h / 24)} ${u[3]}`;
}
