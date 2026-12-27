"use client";

import { catalogBase, type Category, type ProductWithImages } from "@/data/products";
import { refreshProducts, rowToProduct, type ShopProductRow } from "@/lib/extra-products";
import { readLocal, writeLocal } from "@/lib/local-db";
import { formatPrice, STORES } from "@/lib/site";
import { refreshSiteData, type NewsRow, type Settings, type StoryRow } from "@/lib/site-data";
import { changePassword, currentSession, removeUploads, rest, restAll, upload } from "@/lib/supabase";
import { staffByName } from "./staff";

/**
 * Данные админки. Api — настоящая база (Supabase) или копия на своём компьютере без базы:
 * тогда заказы за 90 дней — примеры, а товары, уведомления, истории и настройки хранит этот браузер.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export type OrderStatus = "new" | "confirmed" | "ready" | "done" | "cancelled";
export type AfterSale = "exchange" | "refund";
export type OrderItem = { slug: string; name: string; variant: string | null; qty: number; price: number };
export type Order = {
  id: number;
  created_at: string;
  name: string;
  phone: string;
  /** id магазина или delivery */
  method: string;
  address: string | null;
  comment: string | null;
  items: OrderItem[];
  total: number;
  lang: "ru" | "uz";
  status: OrderStatus;
  note: string | null;
  /** когда и кто сохранил заметку (ставит база) */
  note_at?: string | null;
  note_by?: string | null;
  /** номер чека BB-… и обмен или возврат по нему */
  code?: string | null;
  after_sale?: AfterSale | null;
  after_sale_note?: string | null;
  after_sale_at?: string | null;
  after_sale_by?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
};
export type OrderPatch = Partial<Pick<Order, "status" | "note" | "after_sale" | "after_sale_note" | "after_sale_at">>;

export type ReviewStatus = "pending" | "approved" | "rejected";
export type Review = {
  id: string;
  created_at: string;
  product: string;
  name: string;
  rating: number;
  text: string;
  lang: "ru" | "uz";
  status: ReviewStatus;
  moderated_by?: string | null;
};
export type Event = { created_at: string; type: "view" | "add" | "fav" | "search"; product: string; lang: "ru" | "uz" };
export type PasswordRequest = { name: string; created_at: string };

export const ORDER_STATUS: Record<OrderStatus, { label: string; color: string }> = {
  new: { label: "Новый", color: "var(--a-accent)" },
  confirmed: { label: "Подтверждён", color: "var(--a-amber)" },
  ready: { label: "Собран", color: "var(--a-blue)" },
  done: { label: "Выдан", color: "var(--a-green)" },
  cancelled: { label: "Отменён", color: "var(--a-grey)" },
};
export const REVIEW_STATUS: Record<ReviewStatus, { label: string; color: string }> = {
  pending: { label: "На проверке", color: "var(--a-accent)" },
  approved: { label: "Опубликован", color: "var(--a-green)" },
  rejected: { label: "Отклонён", color: "var(--a-grey)" },
};
export const CATEGORY_RU: Record<Category, string> = {
  makeup: "Макияж",
  skin: "Уход за лицом",
  hair: "Волосы",
  fragrance: "Парфюм",
  body: "Тело",
  tools: "Кисти",
  sets: "Наборы",
  bags: "Косметички",
  tech: "Техника",
  accessories: "Аксессуары",
  home: "Для дома",
};

/* ——————————————— товары ——————————————— */

/** Товар в админке: каталог сайта, правка поверх него или новый товар */
export type Item = ProductWithImages & {
  /** есть в каталоге сайта (код или канал); иначе добавлен в админке */
  inCatalog: boolean;
  row?: ShopProductRow;
  hidden: boolean;
};
export type RowPatch = Partial<Omit<ShopProductRow, "slug">>;
/** base — полная строка, когда в базе этого товара ещё нет */
export type Change = { slug: string; patch: RowPatch; base?: ShopProductRow };

/** Все товары, кроме архива: сначала добавленные в админке, затем изменённые, затем остальной каталог */
export function buildItems(channel: ProductWithImages[], rows: ShopProductRow[]) {
  const own = new Map(rows.filter((r) => !r.boutique).map((r) => [r.slug, r]));
  const base = [...channel, ...catalogBase];
  const known = new Set(base.map((p) => p.slug));
  const items = base.map((p): Item => {
    const row = own.get(p.slug);
    if (!row) return { ...p, inCatalog: true, hidden: false };
    const e = rowToProduct(row);
    return { ...p, ...e, images: e.images.length ? e.images : p.images, dynamic: p.dynamic, post: p.post, inCatalog: true, row, hidden: !row.published };
  });
  const added = [...own.values()].filter((r) => !known.has(r.slug)).map((r): Item => ({ ...rowToProduct(r), inCatalog: false, row: r, hidden: !r.published }));
  const all = [...added, ...items.filter((p) => p.row), ...items.filter((p) => !p.row)];
  const live = all.filter((p) => !p.row?.deleted_at && !p.row?.gone);
  return { live, archive: all.filter((p) => p.row?.deleted_at && !p.row.gone), all };
}

function toRow(p: Item): ShopProductRow {
  return {
    slug: p.slug,
    brand: p.brand,
    name: p.name,
    category: p.category,
    price: p.usd ? 0 : p.price,
    old_price: p.oldPrice ?? null,
    variants: p.variants ?? null,
    usd: p.usd ?? null,
    bottle: p.bottle?.slice(0, 120) ?? null,
    description_ru: p.description.ru,
    description_uz: p.description.uz,
    images: p.images,
    boutique: false,
    published: !p.hidden,
  } as ShopProductRow;
}

export const change = (p: Item, patch: RowPatch): Change => ({
  slug: p.slug,
  patch: p.inCatalog ? { ...patch, catalog: true } : patch,
  base: p.row ? undefined : toRow(p),
});

/** Колонки из supabase/dashboard.sql: пока файл не выполнен, их в базе нет */
const NEW_COLS = ["catalog", "sold_out", "deleted_at", "gone"] as const;
const noColumn = (e: unknown) => /PGRST204|42703/.test(String(e));
/** Можно ли сохранить эту правку в старую базу, просто не посылая новых колонок */
const oldEnough = (p: RowPatch) => !p.sold_out && !p.deleted_at && !p.gone && !(p.catalog && p.published === false);
const withoutNew = (p: RowPatch): RowPatch => Object.fromEntries(Object.entries(p).filter(([k]) => !(NEW_COLS as readonly string[]).includes(k)));

/** Понятный текст ошибки: чего не хватает и что сделать */
export function errorText(e: unknown, what = "Изменение не сохранилось.") {
  const s = String(e);
  if (/schema|PGRST20[25]|42P01|42883/.test(s)) return `${what} В базе ещё нет новых таблиц: выполните в Supabase файл supabase/dashboard.sql.`;
  if (/session|401|JWT/.test(s)) return `${what} Вход закончился: нажмите «Выйти» и войдите снова.`;
  if (/quota/i.test(s)) return `${what} В памяти этого браузера кончилось место: без базы много фото и видео не поместится.`;
  if (/upload 413/.test(s)) return `${what} Файл слишком большой.`;
  return `${what} Проверьте интернет и попробуйте ещё раз.`;
}

/* ——————————————— Api ——————————————— */

export type Api = {
  demo: boolean;
  orders(sinceIso: string): Promise<Order[]>;
  updateOrder(id: number, patch: OrderPatch): Promise<void>;
  reviews(): Promise<Review[]>;
  moderate(id: string, status: ReviewStatus | "delete"): Promise<void>;
  events(sinceIso: string): Promise<Event[]>;
  products(): Promise<ShopProductRow[]>;
  saveProducts(list: Change[]): Promise<void>;
  /** стереть строку: новый товар исчезнет, у товара каталога пропадут правки */
  deleteProduct(slug: string): Promise<void>;
  news(): Promise<NewsRow[]>;
  saveNews(row: Partial<NewsRow>): Promise<void>;
  deleteNews(id: string): Promise<void>;
  stories(): Promise<StoryRow[]>;
  saveStory(row: Partial<StoryRow>): Promise<void>;
  /** вместе с фото и видео; keep — файлы, которые есть и в других историях */
  deleteStory(row: StoryRow, keep?: Set<string>): Promise<void>;
  settings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  upload(file: File, folder: string, onProgress?: (part: number) => void, name?: string): Promise<string>;
  removeFiles(urls: string[]): Promise<void>;
  /** администратор: видит просьбы «Забыли пароль?» и ставит новые пароли */
  isOwner(): Promise<boolean>;
  changePassword(current: string, next: string): Promise<void>;
  passwordRequests(): Promise<PasswordRequest[]>;
  setPassword(name: string, password: string): Promise<void>;
};

const minimal = { Prefer: "return=minimal" };
const chunks = <T>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

export function liveApi(email: string): Api {
  // вход живёт час: ключ берём перед каждым запросом, он обновляется сам
  const token = async () => {
    const s = await currentSession();
    if (!s) throw new Error("session");
    return s.access_token;
  };
  const r = async <T>(path: string, init: RequestInit = {}) => rest<T>(path, { ...init, token: await token() });
  const all = async <T>(path: string, max: number) => restAll<T>(path, max, await token());
  const send = (path: string, method: string, body?: unknown, prefer = "return=minimal") => r<void>(path, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { Prefer: prefer } });
  const save = (table: string, row: { id?: string }) => (row.id ? send(`${table}?id=eq.${row.id}`, "PATCH", row) : send(table, "POST", row)).then(refreshSiteData);

  async function saveProducts(list: Change[], old = false): Promise<void> {
    const cut = (p: RowPatch) => (old ? withoutNew(p) : p);
    const groups = new Map<string, string[]>();
    const fresh: object[] = [];
    for (const c of list) {
      if (c.base) fresh.push({ ...c.base, ...(old ? {} : { catalog: false, sold_out: false, deleted_at: null, gone: false }), ...cut(c.patch), slug: c.slug });
      else {
        const k = JSON.stringify(cut(c.patch));
        groups.set(k, [...(groups.get(k) ?? []), c.slug]);
      }
    }
    try {
      for (const [patch, slugs] of groups)
        if (patch !== "{}") for (const part of chunks(slugs, 60)) await r(`shop_products?slug=in.(${part.join(",")})`, { method: "PATCH", body: patch, headers: minimal });
      for (const part of chunks(fresh, 100)) await send("shop_products?on_conflict=slug", "POST", part, "resolution=merge-duplicates,return=minimal");
    } catch (e) {
      if (old || !noColumn(e)) throw e;
      if (!list.every((c) => oldEnough(c.patch))) throw new Error("schema", { cause: e });
      return saveProducts(list, true);
    }
  }

  return {
    demo: false,
    orders: (since) => all<Order>(`orders?select=*&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc,id.desc`, 10_000),
    updateOrder: (id, patch) => send(`orders?id=eq.${id}`, "PATCH", patch),
    reviews: () => all<Review>("reviews?select=*&order=created_at.desc,id", 2000),
    moderate: (id, status) => (status === "delete" ? send(`reviews?id=eq.${id}`, "DELETE") : send(`reviews?id=eq.${id}`, "PATCH", { status })),
    // таблиц аналитики, новостей и историй может ещё не быть — раздел тогда пустой
    events: (since) => all<Event>(`events?select=created_at,type,product,lang&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc,id.desc`, 40_000).catch(() => []),
    products: () => all<ShopProductRow>("shop_products?select=*&order=created_at.desc,slug", 10_000).catch(() => []),
    saveProducts: (list) => saveProducts(list).then(refreshProducts),
    deleteProduct: (slug) => send(`shop_products?slug=eq.${encodeURIComponent(slug)}`, "DELETE").then(refreshProducts),
    news: () => r<NewsRow[]>("news?select=*&order=created_at.desc").catch(() => []),
    saveNews: (row) => save("news", row),
    deleteNews: (id) => send(`news?id=eq.${id}`, "DELETE").then(refreshSiteData),
    stories: () => r<StoryRow[]>("stories?select=*&order=created_at.desc").catch(() => []),
    saveStory: (row) => save("stories", row),
    deleteStory: async (row, keep) => {
      await send(`stories?id=eq.${row.id}`, "DELETE");
      await removeUploads(storyFiles(row).filter((u) => !keep?.has(u)), await token());
      refreshSiteData();
    },
    settings: () => r<{ data: Settings; updated_by: string | null; updated_at: string | null }[]>("site_settings?select=*&id=eq.1").then(
      ([x]) => (x ? { ...x.data, updated_by: x.updated_by, updated_at: x.updated_at } : {}),
      () => ({}),
    ),
    // кто и когда менял, ставит база
    saveSettings: (s) => {
      const data = { ...s };
      delete data.updated_by;
      delete data.updated_at;
      return send("site_settings?on_conflict=id", "POST", { id: 1, data }, "resolution=merge-duplicates,return=minimal").then(refreshSiteData);
    },
    upload: async (file, folder, onProgress, name) => upload(file, await token(), folder, onProgress, name),
    removeFiles: async (urls) => removeUploads(urls, await token()),
    isOwner: () => r<boolean>("rpc/am_owner", { method: "POST", body: "{}" }).catch(() => false),
    changePassword: (current, next) => changePassword(email, current, next),
    passwordRequests: () => r<PasswordRequest[]>("password_requests?select=*&order=created_at.desc").catch(() => []),
    setPassword: (name, password) => send("rpc/set_staff_password", "POST", { p_name: name, p_password: password }),
  };
}

/* ——————————————— без базы: заказы-примеры за 90 дней, остальное хранит этот браузер ——————————————— */

const NAMES = ["Дилфуза", "Азиза", "Камила", "Шахзода", "Нигора", "Тимур", "Мадина", "Жасур", "Лола", "Рустам", "Севинч", "Бехруз"];
const STREETS = ["Чиланзар, 9 квартал", "Юнусабад, 4", "Мирзо-Улугбек, улица Буюк Ипак Йули", "Яккасарай, улица Шота Руставели", "Сергели, 7", "Шайхантахур, улица Навои"];
const STAFF_NAMES = ["Малика", "Дилноза", "Дилноза", "Севара"];

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const p2 = (n: number) => String(n).padStart(2, "0");
/** Номер как на сайте: BB-ГГММДД-XXXX (дата по Ташкенту) */
function codeFor(at: Date, n: number) {
  const d = new Date(at.getTime() + 5 * 3600_000);
  return `BB-${String(d.getUTCFullYear()).slice(2)}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}-${n}`;
}

function demoData(now: number) {
  const R = rnd(42);
  const goods = catalogBase.filter((p) => !p.usd && p.price > 0);
  const weight = goods.map((_, i) => 0.3 + ((i * 37) % 11) / 4);
  const totalW = weight.reduce((a, b) => a + b, 0);
  const pick = () => {
    let x = R() * totalW;
    for (let i = 0; i < goods.length; i++) if ((x -= weight[i]) <= 0) return goods[i];
    return goods[0];
  };
  const line = (qty = 1): OrderItem => {
    const p = pick();
    const v = p.variants?.[Math.floor(R() * p.variants.length)];
    return { slug: p.slug, name: `${p.brand} ${p.name}`, variant: v?.label ?? null, qty, price: v?.price ?? p.price };
  };
  // постоянные покупатели: часть телефонов повторяется
  const clients = Array.from({ length: 70 }, (_, k) => ({
    name: `Пример: ${NAMES[k % NAMES.length]}`,
    phone: `+998 9${Math.floor(R() * 10)} ${100 + Math.floor(R() * 900)} ${10 + Math.floor(R() * 90)} ${10 + Math.floor(R() * 90)}`,
    address: STREETS[Math.floor(R() * STREETS.length)],
  }));
  const orders: Order[] = [];
  const push = (at: Date, items: OrderItem[], status: OrderStatus) => {
    const c = clients[Math.floor(Math.pow(R(), 1.4) * clients.length)];
    const m = R();
    const method = m < 0.4 ? "c5" : m < 0.7 ? "c1" : "delivery";
    const by = status === "new" ? null : STAFF_NAMES[Math.floor(R() * STAFF_NAMES.length)];
    orders.push({
      id: 1000 + orders.length,
      created_at: at.toISOString(),
      code: codeFor(at, 1000 + Math.floor(R() * 9000)),
      name: c.name,
      phone: c.phone,
      method,
      address: method === "delivery" ? c.address : null,
      comment: R() < 0.2 ? "Позвоните за час" : null,
      items,
      total: items.reduce((s, i) => s + i.price * i.qty, 0),
      lang: R() < 0.68 ? "ru" : "uz",
      status,
      note: null,
      updated_by: by,
      updated_at: by ? new Date(at.getTime() + 2 * 3600_000).toISOString() : null,
    });
  };
  for (let d = 89; d >= 0; d--) {
    const day = Math.floor((now - d * 864e5) / 864e5) * 864e5;
    const wd = new Date(day).getUTCDay();
    const n = Math.round((wd === 0 || wd === 6 ? 3.4 : 2.2) * (0.6 + R() * 0.9) * (1 + (89 - d) / 140));
    for (let k = 0; k < n; k++) {
      const at = new Date(day + (10 + Math.floor(R() * 12) - 5) * 3600_000 + R() * 3600_000);
      if (at.getTime() > now) continue;
      const items = Array.from({ length: 1 + Math.floor(R() * 2.2) }, () => line(R() < 0.15 ? 2 : 1));
      const age = (now - at.getTime()) / 864e5;
      push(at, items, age < 0.5 ? (R() < 0.7 ? "new" : "confirmed") : age < 2 ? (R() < 0.5 ? "ready" : "confirmed") : R() < 0.94 ? "done" : "cancelled");
    }
  }
  for (const h of [0.4, 1.6]) push(new Date(now - h * 3600_000), [line(), line()], "new");
  orders.sort((x, y) => y.created_at.localeCompare(x.created_at));
  const done = orders.filter((o) => o.status === "done");
  if (done[3]) Object.assign(done[3], { after_sale: "exchange", after_sale_note: "Пример: поменяли оттенок", after_sale_at: new Date(now - 3 * 3600_000).toISOString(), after_sale_by: "Дилноза" });
  if (done[9]) Object.assign(done[9], { after_sale: "refund", after_sale_note: "Пример: вернули деньги", after_sale_at: new Date(now - 30 * 3600_000).toISOString(), after_sale_by: "Малика" });

  const events: Event[] = [];
  for (let k = 0; k < 3400; k++) {
    const x = R();
    const type = x < 0.72 ? "view" : x < 0.86 ? "add" : x < 0.95 ? "fav" : "search";
    events.push({
      created_at: new Date(now - Math.floor(R() * 90 * 864e5)).toISOString(),
      type,
      product: type === "search" ? ["dior", "помада", "керастаз", "блеск", "тушь", "medik8", "lab bo‘yoq"][Math.floor(R() * 7)] : (R() < 0.25 ? goods[Math.floor(R() * goods.length)] : pick()).slug,
      lang: R() < 0.68 ? "ru" : "uz",
    });
  }
  const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
  const reviews: Review[] = [
    { id: "d1", created_at: ago(2), product: "dior-glow-stick-012-rosewood", name: "Пример", rating: 5, text: "Пример отзыва: оттенок очень натуральный, держится весь день.", lang: "ru", status: "pending" },
    { id: "d2", created_at: ago(9), product: "bobbi-brown-extra-plump-lip-serum", name: "Пример", rating: 4, text: "Пример отзыва: губы мягкие, оттенок нежный.", lang: "ru", status: "pending" },
    { id: "d3", created_at: ago(40), product: "kerastase-genesis-cure", name: "Namuna", rating: 5, text: "Namuna sharh: sochim kamroq to‘kilyapti.", lang: "uz", status: "approved", moderated_by: "Севара" },
  ];
  return { orders, events, reviews };
}

const dataUrl = (file: File) =>
  new Promise<string>((res, rej) => {
    const f = new FileReader();
    f.onload = () => res(String(f.result));
    f.onerror = () => rej(new Error("file"));
    f.readAsDataURL(file);
  });

export function localApi(me: string): Api {
  const demo = demoData(Date.now());
  const by = me || null;
  const now = () => new Date().toISOString();
  const wait = <T>(v: T) => new Promise<T>((res) => setTimeout(() => res(structuredClone(v)), 80));
  const signed = (patch: OrderPatch) => ({
    ...patch,
    updated_by: by,
    updated_at: now(),
    ...("note" in patch ? { note_at: patch.note ? now() : null, note_by: patch.note ? by : null } : {}),
    ...("after_sale" in patch ? { after_sale_by: patch.after_sale ? by : null } : {}),
  });
  const id = () => `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const upsert = <T extends { id: string }>(list: T[], row: Partial<T>, blank: Omit<T, "id" | "created_at">): T[] =>
    row.id
      ? list.map((x) => (x.id === row.id ? { ...x, ...row, updated_by: by, updated_at: now() } : x))
      : [{ ...blank, ...row, id: id(), created_at: now(), updated_by: by, updated_at: now() } as unknown as T, ...list];
  return {
    demo: true,
    // заказы, оформленные на этой копии сайта, — вместе с примерами
    orders: (since) => wait([...readLocal().orders, ...demo.orders].filter((o) => o.created_at >= since).sort((a, b) => b.created_at.localeCompare(a.created_at))),
    updateOrder: async (oid, patch) => {
      const mine = readLocal().orders;
      const upd = (o: Order) => (o.id === oid ? { ...o, ...signed(patch) } : o);
      if (mine.some((o) => o.id === oid)) writeLocal({ orders: mine.map(upd) });
      else demo.orders = demo.orders.map(upd);
    },
    reviews: () => wait(demo.reviews),
    moderate: async (rid, status) => {
      demo.reviews = status === "delete" ? demo.reviews.filter((r) => r.id !== rid) : demo.reviews.map((r) => (r.id === rid ? { ...r, status, moderated_by: by } : r));
    },
    events: (since) => wait(demo.events.filter((e) => e.created_at >= since)),
    products: () => wait(readLocal().products),
    saveProducts: async (list) => {
      const rows = new Map(readLocal().products.map((r) => [r.slug, r]));
      for (const c of list) {
        const cur = rows.get(c.slug);
        const next = { ...(cur ?? { ...c.base!, created_at: now(), created_by: by }), ...c.patch, slug: c.slug, updated_by: by, updated_at: now() } as ShopProductRow;
        // как в базе: когда и кто убрал в архив, ставится само, срок не сдвигается
        next.deleted_by = !next.deleted_at ? null : cur?.deleted_at ? cur.deleted_by : by;
        if (next.deleted_at) next.deleted_at = cur?.deleted_at ?? now();
        rows.delete(c.slug);
        rows.set(c.slug, next);
      }
      writeLocal({ products: [...rows.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)) });
    },
    deleteProduct: async (slug) => writeLocal({ products: readLocal().products.filter((r) => r.slug !== slug) }),
    news: () => wait(readLocal().news),
    saveNews: async (row) => writeLocal({ news: upsert<NewsRow>(readLocal().news, row, { tag: "Новость", title: "", text: "", img: null, href: null, published: true }) }),
    deleteNews: async (nid) => writeLocal({ news: readLocal().news.filter((n) => n.id !== nid) }),
    stories: () => wait(readLocal().stories),
    saveStory: async (row) => writeLocal({ stories: upsert<StoryRow>(readLocal().stories, row, { title: "", slides: [], href: null, cta: null, published: true, expires_at: null }) }),
    deleteStory: async (row) => writeLocal({ stories: readLocal().stories.filter((x) => x.id !== row.id) }),
    settings: () => wait(readLocal().settings),
    saveSettings: async (s) => writeLocal({ settings: { ...s, updated_by: by, updated_at: now() } }),
    upload: async (file, _folder, onProgress) => {
      onProgress?.(1);
      // длинное видео в память браузера не поместится: оно видно, пока открыта эта вкладка
      return file.size > 2_500_000 ? URL.createObjectURL(file) : dataUrl(file);
    },
    removeFiles: async () => {},
    isOwner: async () => staffByName(me)?.role === "Администратор",
    changePassword: async () => {
      throw new Error("no_database");
    },
    passwordRequests: () => wait([]),
    setPassword: async () => {
      throw new Error("no_database");
    },
  };
}

/* ——————————————— мелочи ——————————————— */

const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ы: "y", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h" };
/** Адрес страницы из бренда и названия: «Dior Glow Stick» → dior-glow-stick */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split("")
    .map((c) => TR[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

export const storyFiles = (row: Pick<StoryRow, "slides">) => row.slides.flatMap((s) => [s.src, s.poster]).filter((u): u is string => !!u);
export const sum = (n: number) => formatPrice(n, "сум");
export const when = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const methodLabel = (m: string) => STORES.find((s) => s.id === m)?.name.ru ?? (m === "delivery" ? "Доставка" : m);
export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10;
  const b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}
const inCode = new Set(catalogBase.map((p) => p.slug));
/** Страница товара на сайте */
export const productUrl = (slug: string) => (inCode.has(slug) ? `${BASE}/ru/p/${slug}/` : `${BASE}/ru/item/?p=${slug}`);
/** Для ссылок в уведомлениях и историях: без языка, сайт подставит нужный */
export const productPath = (slug: string) => (inCode.has(slug) ? `/p/${slug}` : `/item/?p=${slug}`);
export type Names = Map<string, { brand: string; name: string; category: Category }>;
