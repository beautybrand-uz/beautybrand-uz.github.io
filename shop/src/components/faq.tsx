"use client";

import Link from "next/link";
import { TelegramIcon } from "./cart-drawer";
import { faqOf } from "@/data/faq";
import type { Locale } from "@/lib/i18n";
import { telegramLink } from "@/lib/site";
import { useSite } from "@/lib/site-data";
import { Lines } from "./lines";

const T = {
  ru: { title: "Вопросы и ответы", all: "Все вопросы", more: "Не нашли ответа?", moreText: "Напишите менеджеру в Telegram или позвоните.", write: "Написать менеджеру",
    ask: "Готовые вопросы",
    asks: ["Есть ли это в наличии?", "Помогите подобрать оттенок", "Сколько стоит доставка?", "Хочу обменять товар"],
    way: "Как проходит заказ",
    steps: [
      ["Соберите корзину", "Нужны только имя и телефон."],
      ["Отправьте заказ в Telegram", "Текст уже готов, остаётся нажать «Отправить»."],
      ["Менеджер подтвердит", "Назовёт наличие, оплату и время."],
      ["Получите покупку", "Самовывоз или доставка по Ташкенту."],
    ] },
  uz: { title: "Savol-javob", all: "Barcha savollar", more: "Javob topmadingizmi?", moreText: "Telegramda menejerga yozing yoki qo‘ng‘iroq qiling.", write: "Menejerga yozish",
    ask: "Tayyor savollar",
    asks: ["Bu mahsulot bormi?", "Tus tanlashga yordam bering", "Yetkazib berish qancha turadi?", "Mahsulotni almashtirmoqchiman"],
    way: "Buyurtma qanday o‘tadi",
    steps: [
      ["Savatni to‘ldiring", "Faqat ism va telefon kerak."],
      ["Buyurtmani Telegramga yuboring", "Matn tayyor, «Yuborish»ni bosish kifoya."],
      ["Menejer tasdiqlaydi", "Mahsulot borligi, to‘lov va vaqtni aytadi."],
      ["Xaridni oling", "O‘zingiz olib ketasiz yoki Toshkent bo‘ylab yetkazamiz."],
    ] },
} as const;

/** Вопросы раскрываются сами, без скриптов (details) */
export function FaqList({ lang, limit }: { lang: Locale; limit?: number }) {
  const site = useSite();
  return (
    <div className="divide-y divide-line border-y border-line">
      {faqOf(site)[lang].slice(0, limit).map((x) => (
        <details key={x.q} name="faq" className="faq group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.05rem] font-medium leading-snug transition-colors hover:text-rose-deep [&::-webkit-details-marker]:hidden">
            {x.q}
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-line transition-[transform,background-color,color] duration-300 group-open:rotate-45 group-open:bg-ink group-open:text-paper">
              <svg width="14" height="14" viewBox="0 0 24 24">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
          </summary>
          <p className="max-w-[62ch] pb-6 pr-12 leading-relaxed text-cocoa"><Lines text={x.a} /></p>
        </details>
      ))}
    </div>
  );
}

/** Тёмный блок помощи; ask — ещё и готовые вопросы: нажали, и в Telegram открылся чат с этим текстом */
export function FaqHelp({ lang, ask }: { lang: Locale; ask?: boolean }) {
  const t = T[lang];
  const { phone, manager } = useSite();
  return (
    <div className="finder-case flex flex-col rounded-[2rem] p-7 text-paper sm:p-8 lg:max-xl:p-6">
      <p className="font-display text-2xl font-medium">{t.more}</p>
      <p className="mt-2 text-paper/75"><Lines text={t.moreText} /></p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <a href={telegramLink(manager)} target="_blank" rel="noopener" className="btn bg-paper text-ink hover:bg-gold lg:max-xl:px-4">
          <TelegramIcon />
          {t.write}
        </a>
        <a href={`tel:${phone.tel}`} className="btn border border-paper/30 tabular-nums hover:border-gold hover:text-gold lg:max-xl:px-4">
          {phone.display}
        </a>
      </div>
      {ask ? (
        <div className="mt-auto pt-7 lg:max-xl:hidden">
          <p className="text-sm text-paper/60">{t.ask}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {t.asks.map((q) => (
              <li key={q}>
                <a
                  href={telegramLink(manager, q)}
                  target="_blank"
                  rel="noopener"
                  className="block rounded-[1.1rem] rounded-bl-[0.3rem] bg-paper/10 px-4 py-2.5 text-[0.92rem] leading-snug transition-colors hover:bg-paper hover:text-ink"
                >
                  {q}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const STEP_ICON = [
  "M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Zm4 2V6.5a3 3 0 0 1 6 0V10",
  "M20.5 4 3.5 10.8l5.6 2.1m11.4-8.9-3 15.5-8.4-6.6m11.4-8.9L9.1 12.9v6l2.9-3.7",
  "M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5v-7Zm4.8 3.7 2.3 2.3 4.3-4.5",
  "M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Zm0 0 8 4.5 8-4.5M12 13v7M8 6.25l8 4.5",
];

/** Путь заказа: четыре шага. Рядом с вопросами блок тянется до низа списка, шаги расходятся равномерно */
export function OrderPath({ lang }: { lang: Locale }) {
  const t = T[lang];
  return (
    <section aria-labelledby="path-title" className="compact flex flex-1 flex-col rounded-[2rem] px-7 py-6 sm:px-8 lg:max-xl:px-6 lg:max-xl:py-5">
      <h2 id="path-title" className="font-display text-xl font-medium">
        {t.way}
      </h2>
      <ol className="mt-4 flex flex-1 flex-col">
        {t.steps.map(([title, text], i) => (
          <li key={title} className="relative flex flex-1 gap-4 pb-3 last:flex-none last:pb-0">
            {/* нитка между шагами */}
            {i < t.steps.length - 1 ? <span aria-hidden className="absolute bottom-0 left-5 top-10 w-px bg-gold/60" /> : null}
            <span className="pan relative grid size-10 shrink-0 place-items-center rounded-full text-[#4a3214]">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d={STEP_ICON[i]} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
            </span>
            <span className="min-w-0 pt-0.5">
              <span className="block font-medium leading-snug">{title}</span>
              <span className="block text-[0.92rem] leading-snug text-cocoa">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Короткий блок на главной: четыре первых вопроса */
export function FaqTeaser({ lang }: { lang: Locale }) {
  const t = T[lang];
  return (
    <section aria-labelledby="faq-title" className="shell pt-20">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-9 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:gap-14">
        <div>
          <div className="flex items-end justify-between gap-4">
            <h2 id="faq-title" className="font-display text-2xl font-medium sm:text-3xl">
              {t.title}
            </h2>
            <Link href={`/${lang}/faq`} className="shrink-0 text-sm text-cocoa underline underline-offset-4 hover:text-ink">
              {t.all}
            </Link>
          </div>
          <div className="mt-5">
            <FaqList lang={lang} limit={4} />
          </div>
        </div>
        <FaqHelp lang={lang} ask />
      </div>
    </section>
  );
}
