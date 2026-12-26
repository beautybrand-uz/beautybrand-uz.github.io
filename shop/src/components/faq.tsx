import Link from "next/link";
import { TelegramIcon } from "./cart-drawer";
import { FAQ } from "@/data/faq";
import type { Locale } from "@/lib/i18n";
import { PHONE, TELEGRAM, telegramLink } from "@/lib/site";
import { Lines } from "./lines";

const T = {
  ru: { title: "Вопросы и ответы", all: "Все вопросы", more: "Не нашли ответа?", moreText: "Напишите менеджеру в Telegram или позвоните.", write: "Написать менеджеру" },
  uz: { title: "Savol-javob", all: "Barcha savollar", more: "Javob topmadingizmi?", moreText: "Telegramda menejerga yozing yoki qo‘ng‘iroq qiling.", write: "Menejerga yozish" },
} as const;

/** Вопросы раскрываются сами, без скриптов (details) */
export function FaqList({ lang, limit }: { lang: Locale; limit?: number }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {FAQ[lang].slice(0, limit).map((x) => (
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

export function FaqHelp({ lang }: { lang: Locale }) {
  const t = T[lang];
  return (
    <div className="finder-case self-start rounded-[2rem] p-7 text-paper sm:p-8">
      <p className="font-display text-2xl font-medium">{t.more}</p>
      <p className="mt-2 text-paper/75"><Lines text={t.moreText} /></p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <a href={telegramLink(TELEGRAM.manager)} target="_blank" rel="noopener" className="btn bg-paper text-ink hover:bg-gold">
          <TelegramIcon />
          {t.write}
        </a>
        <a href={`tel:${PHONE.tel}`} className="btn border border-paper/30 tabular-nums hover:border-gold hover:text-gold">
          {PHONE.display}
        </a>
      </div>
    </div>
  );
}

/** Короткий блок на главной: четыре первых вопроса */
export function FaqTeaser({ lang }: { lang: Locale }) {
  const t = T[lang];
  return (
    <section aria-labelledby="faq-title" className="shell pt-20">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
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
        <FaqHelp lang={lang} />
      </div>
    </section>
  );
}
