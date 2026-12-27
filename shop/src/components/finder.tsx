"use client";

import { useState } from "react";
import { TelegramIcon } from "./cart-drawer";
import { ProductCard } from "./catalog";
import { products } from "@/data/products";
import { useExtraProducts } from "@/lib/extra-products";
import { GOALS, PRICE_RANGES, goalsOf, inPrice, priceRangeLabel, type Goal, type PriceKey } from "@/lib/goals";
import type { Locale } from "@/lib/i18n";
import { TELEGRAM, telegramLink } from "@/lib/site";
import { Lines } from "./lines";

const T = {
  ru: {
    title: "Поможем выбрать",
    lead: "Выберите, для чего ищете, и бюджет. Покажем подходящее из наличия.",
    goal: "Для чего",
    budget: "Бюджет, сум",
    goals: { glow: "Сияние и румянец", eyes: "Глаза", lips: "Губы", hair: "Волосы", skin: "Уход", gift: "Подарок" },
    none: "В этом бюджете на сайте пока пусто. Попробуйте другой или спросите менеджера.",
    ask: "Спросить менеджера",
    askText: (g: string, b: string) => `Здравствуйте! Помогите выбрать. Ищу: ${g}. Бюджет: ${b}.`,
  },
  uz: {
    title: "Tanlashga yordam beramiz",
    lead: "Nima uchun qidirayotganingizni va byudjetni tanlang. Mavjudlaridan mosini ko‘rsatamiz.",
    goal: "Nima uchun",
    budget: "Byudjet, so‘m",
    goals: { glow: "Jilo va qizillik", eyes: "Ko‘zlar", lips: "Lablar", hair: "Sochlar", skin: "Parvarish", gift: "Sovg‘a" },
    none: "Bu byudjetda saytda hozircha yo‘q. Boshqasini tanlang yoki menejerdan so‘rang.",
    ask: "Menejerdan so‘rash",
    askText: (g: string, b: string) => `Assalomu alaykum! Tanlashga yordam bering. Qidiryapman: ${g}. Byudjet: ${b}.`,
  },
} as const;

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Что стоит на полке: вырезанное фото (brand/finder) — его размер и высота на полке в rem */
const THING: Record<Goal, { w: number; h: number; tall: number }> = {
  glow: { w: 279, h: 420, tall: 7.6 },
  eyes: { w: 278, h: 420, tall: 7.4 },
  lips: { w: 123, h: 420, tall: 8 },
  hair: { w: 159, h: 420, tall: 8.1 },
  skin: { w: 438, h: 420, tall: 5.3 },
  gift: { w: 422, h: 420, tall: 5.6 },
};

/** «Поможем выбрать»: освещённые полки с настоящими вещами — повод, под ними бюджет; справа сразу подходящие товары */
export function Finder({ lang }: { lang: Locale }) {
  const t = T[lang];
  const [goal, setGoal] = useState<Goal>("glow");
  const [budget, setBudget] = useState<PriceKey>("");
  const extra = useExtraProducts();
  const items = [...products, ...extra].filter((p) => p.images[0] && goalsOf(p).includes(goal) && inPrice(p, budget)).slice(0, 4);
  const keys: PriceKey[] = ["", ...PRICE_RANGES.map((r) => r.key)];

  return (
    <section aria-labelledby="finder-title" className="shell pt-20">
      <h2 id="finder-title" className="font-display text-3xl font-medium sm:text-4xl">
        {t.title}
      </h2>
      <p className="mt-2 max-w-[56ch] text-cocoa"><Lines text={t.lead} /></p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-8">
        <div className="shelf-case self-start">
          <fieldset>
            <legend className="shelf-legend">{t.goal}</legend>
            <div className="grid grid-cols-3">
              {GOALS.map((g) => (
                <label key={g} className="shelf-spot">
                  <input type="radio" name="goal" value={g} checked={goal === g} onChange={() => setGoal(g)} className="sr-only" />
                  <span className="shelf-niche">
                    {/* eslint-disable-next-line @next/next/no-img-element -- вырезанный предмет, размер задан в rem */}
                    <img src={`${BASE}/brand/finder/${g}.webp`} alt="" width={THING[g].w} height={THING[g].h} loading="lazy" style={{ height: `${THING[g].tall}rem` }} />
                  </span>
                  <span className="shelf-edge">
                    <span>{t.goals[g]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="px-5 pb-6 pt-6 sm:px-7 sm:pb-7">
          <fieldset>
            <legend className="text-sm font-semibold">{t.budget}</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {keys.map((k) => (
                <label
                  key={k || "any"}
                  className="cursor-pointer rounded-full border border-ink/20 px-3 py-2.5 text-center text-[0.82rem] tabular-nums transition-colors hover:border-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:font-semibold has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-rose-deep"
                >
                  <input type="radio" name="budget" value={k} checked={budget === k} onChange={() => setBudget(k)} className="sr-only" />
                  {priceRangeLabel(k, lang)}
                </label>
              ))}
            </div>
          </fieldset>
          <a
            href={telegramLink(TELEGRAM.manager, t.askText(t.goals[goal], priceRangeLabel(budget, lang)))}
            target="_blank"
            rel="noopener"
            className="btn mt-5 w-full bg-rose-deep text-paper hover:bg-ink"
          >
            <TelegramIcon />
            {t.ask}
          </a>
          </div>
        </div>
        <div aria-live="polite">
          {items.length ? (
            <ul key={`${goal}-${budget}`} className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3">
              {items.map((p, i) => (
                <li key={p.slug} className="rise md:[&:nth-child(4)]:hidden" style={{ animationDelay: `${i * 60}ms` }}>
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
