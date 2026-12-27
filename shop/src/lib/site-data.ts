"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Locale } from "./i18n";
import { onLocalChange, readLocal } from "./local-db";
import { PHONE, STORES, TELEGRAM, type Store } from "./site";
import { rest, supabaseEnabled } from "./supabase";

/**
 * То, что сотрудницы меняют в админке, кроме товаров: уведомления (колокольчик), истории на главной,
 * телефон, часы магазинов, лента сверху и «Новинки недели». Сайт статический, поэтому данные приходят
 * в браузере: сначала сохранённые с прошлого раза, потом свежие. Нет базы или таблицы — сайт как в коде.
 */
export type NewsRow = {
  id: string;
  created_at: string;
  tag: string;
  title: string;
  text: string;
  title_uz?: string | null;
  text_uz?: string | null;
  img: string | null;
  href: string | null;
  published: boolean;
  updated_by?: string | null;
};

/** Слайд истории: фото, видео или только текст (src пустой); poster — кадр видео */
export type StorySlide = { src?: string | null; kind?: "img" | "video"; poster?: string | null; text?: string | null; text_uz?: string | null };
/** История на 24/48 часов или «Актуальное» (kind = highlight): не исчезает, своя обложка и место в ряду */
export type StoryRow = {
  id: string;
  created_at: string;
  title: string;
  title_uz?: string | null;
  slides: StorySlide[];
  href: string | null;
  cta: string | null;
  cta_uz?: string | null;
  published: boolean;
  expires_at: string | null;
  kind?: "story" | "highlight";
  cover?: string | null;
  sort?: number;
  updated_by?: string | null;
  updated_at?: string | null;
};

/** Настройки сайта; пустое поле — как в коде (lib/site.ts, lib/i18n.ts) */
export type Settings = {
  phone?: string;
  manager?: string;
  ribbon?: Partial<Record<Locale, string[]>>;
  stores?: Record<string, { hours?: [string, string]; address?: Partial<Record<Locale, string>> }>;
  /** «Новинки недели» на главной: адреса товаров по порядку */
  arrivals?: string[];
  /** готовые кружки историй (lib/ready-stories), убранные с сайта */
  circlesOff?: string[];
  updated_by?: string | null;
  updated_at?: string | null;
};

type Data = { news: NewsRow[]; stories: StoryRow[]; settings: Settings };
const EMPTY: Data = { news: [], stories: [], settings: {} };
const CACHE = "bb-site-data-1";
/** При возвращении на вкладку данные моложе этого не перезапрашиваем */
const FRESH = 30_000;

let data: Data = EMPTY;
let started = false;
let fetchedAt = 0;
let turn = 0;
const subs = new Set<() => void>();

function put(next: Data) {
  if (JSON.stringify(next) === JSON.stringify(data)) return;
  data = next;
  subs.forEach((f) => f());
}

function refresh(force = false) {
  if (!supabaseEnabled) {
    const { news, stories, settings } = readLocal();
    return put({ news: news.filter((n) => n.published), stories: stories.filter((s) => s.published), settings });
  }
  if (!force && Date.now() - fetchedAt < FRESH) return;
  fetchedAt = Date.now();
  const my = ++turn;
  const was = data;
  // каждой таблицы может ещё не быть — остальное всё равно показываем
  Promise.all([
    rest<NewsRow[]>("news?select=*&published=eq.true&order=created_at.desc&limit=30").catch(() => was.news),
    rest<StoryRow[]>("stories?select=*&published=eq.true&order=created_at.desc&limit=60").catch(() => was.stories),
    rest<{ data: Settings }[]>("site_settings?select=data&id=eq.1")
      .then((r) => r[0]?.data ?? {})
      .catch(() => was.settings),
  ]).then(([news, stories, settings]) => {
    if (my !== turn) return;
    put({ news, stories, settings });
    try {
      localStorage.setItem(CACHE, JSON.stringify(data));
    } catch {
      /* без памяти */
    }
  });
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (supabaseEnabled)
    try {
      const raw = localStorage.getItem(CACHE);
      if (raw) data = { ...EMPTY, ...(JSON.parse(raw) as Data) };
    } catch {
      /* нет сохранённых — ждём свежие */
    }
  refresh();
  onLocalChange(() => refresh());
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && refresh());
}

/** После правки в админке: сайт в этой вкладке сразу видит новое */
export const refreshSiteData = () => refresh(true);

const subscribe = (f: () => void) => {
  subs.add(f);
  start();
  return () => subs.delete(f);
};
const useData = () => useSyncExternalStore(subscribe, () => data, () => EMPTY);

export const useNews = () => useData().news;

const alive = (x: StoryRow) => !!x.slides?.length && (!x.expires_at || Date.parse(x.expires_at) > Date.now());

/** Истории на сайте; срок проверяем и здесь — вкладка может быть открыта долго */
export function useStories(): StoryRow[] {
  const { stories } = useData();
  return useMemo(() => stories.filter(alive), [stories]);
}

export type Site = { phone: { display: string; tel: string }; manager: string; managers: string[]; stores: Store[]; ribbon?: Partial<Record<Locale, string[]>>; arrivals: string[]; circlesOff: string[] };

/** Контакты сайта: из админки, а чего там нет — из кода */
export function siteOf(s: Settings): Site {
  const manager = s.manager?.trim().replace(/^@/, "") || TELEGRAM.manager;
  const phone = s.phone?.trim();
  return {
    phone: phone ? { display: phone, tel: phone.replace(/[^\d+]/g, "") } : PHONE,
    manager,
    managers: [manager, ...TELEGRAM.managers.filter((m) => m !== TELEGRAM.manager && m !== manager)],
    stores: STORES.map((x) => {
      const e = s.stores?.[x.id];
      return e ? { ...x, hours: e.hours ?? x.hours, address: { ru: e.address?.ru || x.address.ru, uz: e.address?.uz || x.address.uz } } : x;
    }),
    ribbon: s.ribbon,
    arrivals: s.arrivals ?? [],
    circlesOff: s.circlesOff ?? [],
  };
}

export function useSite(): Site {
  const { settings } = useData();
  return useMemo(() => siteOf(settings), [settings]);
}
