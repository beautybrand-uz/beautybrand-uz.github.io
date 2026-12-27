import type { ProductWithImages } from "@/data/products";
import { getDict, type Locale } from "./i18n";
import { priceLabel } from "./price";
import { formatPrice } from "./site";
import type { Site } from "./site-data";
import type { Slide, Story } from "./stories";

/**
 * Готовые кружки: стоят на главной всегда, даже пока сотрудницы не выложили ни одной истории.
 * Только то, что магазин уже говорит на сайте: новинки и скидки берутся из каталога, адреса и часы — из настроек.
 * В админке любой можно убрать или заменить своим: «Актуальное» с таким же названием встаёт на его место.
 */
export type ReadyId = "fresh" | "sale" | "order" | "delivery" | "stores" | "original" | "exchange";
type Both = Record<Locale, string>;
export type ReadyText = { id: ReadyId; title: Both; /** о чём кружок — для админки */ about: string; slides: { text: Both; href?: string }[]; href?: string; cta?: Both; icon?: string; tone?: string };

const hours = (h: [string, string]) => h.join("\u2060–\u2060"); // не рвётся на две строки

/** Кружки с текстом; у «Новинок» и «Акций» слайды — товары, их добавляет readyStories */
export const readyTexts = (stores: Site["stores"]): ReadyText[] => [
  { id: "fresh", title: { ru: "Новинки", uz: "Yangiliklar" }, about: "Последние товары с ценой и ссылкой, меняются сами", slides: [] },
  { id: "sale", title: { ru: "Акции", uz: "Aksiyalar" }, about: "Товары со скидкой. Появляется сам, когда вы поставите скидку в «Товарах»", slides: [] },
  {
    id: "order",
    title: { ru: "Заказ", uz: "Buyurtma" },
    about: "Как заказать на сайте",
    slides: [
      { text: { ru: "Соберите корзину.\nНужны только имя и телефон.", uz: "Savatni to‘ldiring.\nFaqat ism va telefon kerak." } },
      { text: { ru: "Отправьте заказ в Telegram.\nТекст уже готов.", uz: "Buyurtmani Telegramga yuboring.\nMatn tayyor." } },
      { text: { ru: "Менеджер подтвердит наличие, оплату и время.", uz: "Menejer mahsulot borligini, to‘lov va vaqtni tasdiqlaydi." } },
    ],
    href: "/catalog",
    cta: { ru: "Выбрать товар", uz: "Mahsulot tanlash" },
    tone: "#a87268",
    icon: "M6 8h12l1 12.5H5L6 8ZM9 10.5V7a3 3 0 0 1 6 0v3.5",
  },
  {
    id: "delivery",
    title: { ru: "Доставка", uz: "Yetkazish" },
    about: "Доставка по Ташкенту и самовывоз",
    slides: [
      { text: { ru: "Доставляем по Ташкенту.\nСтоимость и время менеджер назовёт, когда подтвердит заказ.", uz: "Toshkent bo‘ylab yetkazamiz.\nNarxi va vaqtini menejer buyurtmani tasdiqlaganda aytadi." } },
      { text: { ru: "Или заберите заказ сами.\nМагазин выбираете в корзине.", uz: "Yoki buyurtmani o‘zingiz oling.\nDo‘konni savatda tanlaysiz." } },
    ],
    href: "/catalog",
    cta: { ru: "Перейти в каталог", uz: "Katalogga o‘tish" },
    tone: "#c99d55",
    icon: "M2.5 6.5h11.5v10h-11.5zM14 10h4l3.5 3.5v3H14zM7 19a1.9 1.9 0 1 0 0-3.8A1.9 1.9 0 0 0 7 19ZM17.5 19a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Z",
  },
  {
    id: "stores",
    title: { ru: "Магазины", uz: "Do‘konlar" },
    about: "Адреса и часы, берутся из «Настроек сайта»",
    slides: stores.map((s) => ({
      text: { ru: `${s.address.ru}\nКаждый день ${hours(s.hours)}`, uz: `${s.address.uz}\nHar kuni ${hours(s.hours)}` },
      href: s.route,
    })),
    cta: { ru: "Построить маршрут", uz: "Yo‘nalishni ochish" },
    tone: "#8f5d41",
    icon: "M12 21.5s-7-6-7-11.3a7 7 0 0 1 14 0C19 15.5 12 21.5 12 21.5ZM12 12.8a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z",
  },
  {
    id: "original",
    title: { ru: "Оригинал", uz: "Original" },
    about: "Только оригинальная косметика",
    slides: [
      { text: { ru: "Только оригинальная косметика.", uz: "Faqat original kosmetika." } },
      { text: { ru: "Приходите в магазин и посмотрите товар перед покупкой.", uz: "Do‘konga keling va mahsulotni xariddan oldin ko‘ring." } },
    ],
    href: "/#stores",
    cta: { ru: "Наши магазины", uz: "Do‘konlarimiz" },
    tone: "#7e2f44",
    icon: "M12 2.8l2.7 2 3.4 0 1 3.2 2.7 2-1 3.2 1 3.2-2.7 2-1 3.2-3.4 0-2.7 2-2.7-2-3.4 0-1-3.2-2.7-2 1-3.2-1-3.2 2.7-2 1-3.2 3.4 0ZM8.5 13.2l2.5 2.5 4.7-5",
  },
  {
    id: "exchange",
    title: { ru: "Обмен", uz: "Almashtirish" },
    about: "Чек с QR-кодом для обмена и возврата",
    slides: [{ text: { ru: "После заказа вы получите чек с QR-кодом.\nПо нему менеджер найдёт заказ и подскажет условия обмена и возврата.", uz: "Buyurtmadan keyin QR-kodli chek olasiz.\nMenejer buyurtmani u orqali topadi va almashtirish hamda qaytarish shartlarini aytadi." } }],
    href: "/faq",
    cta: { ru: "Все вопросы", uz: "Barcha savollar" },
    tone: "#c9828f",
    icon: "M4 9.5h14.5L14.8 5.8M20 15H5.5l3.7 3.7",
  },
];

/** Готовые кружки на языке покупателя; hidden — убранные в админке, own — названия своих «Актуальных» (по-русски) */
export function readyStories(lang: Locale, d: { stores: Site["stores"]; fresh: ProductWithImages[]; sale: ProductWithImages[]; hidden?: string[]; own?: string[] }): Story[] {
  const own = new Set((d.own ?? []).map((x) => x.trim().toLowerCase()));
  const link = (h: string) => (h.startsWith("/") ? `/${lang}${h}` : h);
  const cost = (p: ProductWithImages) => {
    const now = priceLabel(p, lang);
    // старую цену пишем, когда она одна на все варианты
    const prices = new Set(p.variants?.map((v) => v.price));
    const olds = new Set(p.variants?.map((v) => v.old));
    const was = p.oldPrice ?? (olds.size === 1 ? [...olds][0] : undefined);
    if (!was || was <= p.price || prices.size > 1) return now;
    const old = formatPrice(was, getDict(lang).currency);
    return lang === "ru" ? `${now} вместо ${old}` : `${old} o‘rniga ${now}`;
  };
  const goods = (list: ProductWithImages[]): Slide[] =>
    list.map((p) => ({
      kind: "img",
      src: p.images[0],
      text: `${p.brand} ${p.name}\n${cost(p)}`,
      href: p.dynamic ? `/${lang}/item/?p=${encodeURIComponent(p.slug)}` : `/${lang}/p/${p.slug}`,
      cta: lang === "ru" ? "Смотреть товар" : "Mahsulotni ko‘rish",
    }));
  return readyTexts(d.stores)
    .filter((r) => !d.hidden?.includes(r.id) && !own.has(r.title.ru.toLowerCase()))
    .map((r): Story => {
      const slides = r.id === "fresh" ? goods(d.fresh) : r.id === "sale" ? goods(d.sale) : r.slides.map((s): Slide => ({ kind: "text", text: s.text[lang], href: link(s.href ?? r.href ?? "/"), cta: r.cta?.[lang] }));
      return { id: `ready-${r.id}`, title: r.title[lang], highlight: true, cover: r.icon ? undefined : slides[0]?.src, icon: r.icon, tone: r.tone, slides };
    })
    .filter((s) => s.slides.length);
}
