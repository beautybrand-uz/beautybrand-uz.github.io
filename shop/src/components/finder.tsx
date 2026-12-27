"use client";

import { useState } from "react";
import { TelegramIcon } from "./cart-drawer";
import { ProductCard } from "./catalog";
import { products } from "@/data/products";
import { useExtraProducts } from "@/lib/extra-products";
import { GOALS, goalsOf, type Goal } from "@/lib/goals";
import type { Locale } from "@/lib/i18n";
import { telegramLink } from "@/lib/site";
import { useSite } from "@/lib/site-data";
import { Lines } from "./lines";

const T = {
  ru: {
    title: "Поможем выбрать",
    lead: "Выберите, для чего ищете. Покажем подходящее из наличия.",
    goal: "Для чего",
    goals: { glow: "Сияние и румянец", eyes: "Глаза", lips: "Губы", hair: "Волосы", skin: "Уход", gift: "Подарок" },
    none: "Здесь на сайте пока пусто. Спросите менеджера, он подскажет.",
    ask: "Спросить менеджера",
    askText: (g: string) => `Здравствуйте! Помогите выбрать. Ищу: ${g}.`,
  },
  uz: {
    title: "Tanlashga yordam beramiz",
    lead: "Nima uchun qidirayotganingizni tanlang. Mavjudlaridan mosini ko‘rsatamiz.",
    goal: "Nima uchun",
    goals: { glow: "Jilo va qizillik", eyes: "Ko‘zlar", lips: "Lablar", hair: "Sochlar", skin: "Parvarish", gift: "Sovg‘a" },
    none: "Bu bo‘limda saytda hozircha yo‘q. Menejerdan so‘rang, u yordam beradi.",
    ask: "Menejerdan so‘rash",
    askText: (g: string) => `Assalomu alaykum! Tanlashga yordam bering. Qidiryapman: ${g}.`,
  },
} as const;

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Что стоит на полке: вырезанное фото (brand/finder) — его размер и высота, % от высоты ниши */
const THING: Record<Goal, { w: number; h: number; tall: number }> = {
  glow: { w: 279, h: 420, tall: 66 },
  eyes: { w: 278, h: 420, tall: 64 },
  lips: { w: 123, h: 420, tall: 69 },
  hair: { w: 159, h: 420, tall: 80 },
  skin: { w: 438, h: 420, tall: 54 },
  gift: { w: 422, h: 420, tall: 60 },
};

/** «Поможем выбрать»: освещённые полки с настоящими вещами — повод; справа сразу подходящие товары, той же высоты */
export function Finder({ lang }: { lang: Locale }) {
  const t = T[lang];
  const { manager } = useSite();
  const [goal, setGoal] = useState<Goal>("glow");
  const extra = useExtraProducts();
  const items = [...products, ...extra].filter((p) => p.images[0] && goalsOf(p).includes(goal)).slice(0, 4);

  return (
    <section aria-labelledby="finder-title" className="shell pt-20">
      <h2 id="finder-title" className="font-display text-3xl font-medium sm:text-4xl">
        {t.title}
      </h2>
      <p className="mt-2 max-w-[56ch] text-cocoa"><Lines text={t.lead} /></p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-8">
        <div className="shelf-case">
          <fieldset>
            <legend className="shelf-legend">{t.goal}</legend>
            <div className="shelf-rows">
              {GOALS.map((g) => (
                <label key={g} className="shelf-spot">
                  <input type="radio" name="goal" value={g} checked={goal === g} onChange={() => setGoal(g)} className="sr-only" />
                  <span className="shelf-niche">
                    {/* eslint-disable-next-line @next/next/no-img-element -- вырезанный предмет, высота — % от ниши */}
                    <img src={`${BASE}/brand/finder/${g}.webp`} alt="" width={THING[g].w} height={THING[g].h} loading="lazy" style={{ height: `${THING[g].tall}%` }} />
                  </span>
                  <span className="shelf-edge">
                    <span>{t.goals[g]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="p-4 sm:p-5">
            <a
              href={telegramLink(manager, t.askText(t.goals[goal]))}
              target="_blank"
              rel="noopener"
              className="btn w-full bg-rose-deep text-paper hover:bg-ink"
            >
              <TelegramIcon />
              {t.ask}
            </a>
          </div>
        </div>
        <div aria-live="polite">
          {items.length ? (
            <ul key={goal} className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-2 min-[87.5rem]:grid-cols-3">
              {items.map((p, i) => (
                <li key={p.slug} className="rise md:[&:nth-child(4)]:hidden lg:max-[87.5rem]:[&:nth-child(3)]:hidden" style={{ animationDelay: `${i * 60}ms` }}>
                  <ProductCard p={p} lang={lang} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-well p-6 text-cocoa"><Lines text={t.none} /></p>
          )}
        </div>
      </div>
    </section>
  );
}
