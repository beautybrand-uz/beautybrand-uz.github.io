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

const COLOR: Record<Goal, string> = { glow: "#eab9a4", eyes: "#8f6248", lips: "#b8475c", hair: "#cfa562", skin: "#efdccb", gift: "#824a67" };
const ICON: Record<Goal, React.ReactNode> = {
  glow: <path d="M12 3.5c.7 4.6 3.4 7.6 8.5 8.5-5.1.9-7.8 3.9-8.5 8.5-.7-4.6-3.4-7.6-8.5-8.5 5.1-.9 7.8-3.9 8.5-8.5Z" />,
  eyes: (
    <>
      <path d="M3 13c2.4-3.7 5.4-5.5 9-5.5s6.6 1.8 9 5.5c-2.4 3-5.4 4.5-9 4.5S5.4 16 3 13Z" />
      <circle cx="12" cy="12.6" r="2.6" />
      <path d="M6.5 8.3 5.2 6.2M12 7.5V4.8M17.5 8.3l1.3-2.1" />
    </>
  ),
  lips: <path d="M3 12c2.8-2.9 5.3-4.8 7-4.8.9 0 1.5.5 2 1.1.5-.6 1.1-1.1 2-1.1 1.7 0 4.2 1.9 7 4.8-2.5 3.5-5.5 5.2-9 5.2S5.5 15.5 3 12Zm0 0c3.5.6 6.5.3 9-.4 2.5.7 5.5 1 9 .4" />,
  hair: <path d="M7 3.5c-3 4 3 6 0 10.5-1.2 1.9-1.2 4 0 6.5M12.2 3.5c-3 4 3 6 0 10.5-1.2 1.9-1.2 4 0 6.5M17.4 3.5c-3 4 3 6 0 10.5-1.2 1.9-1.2 4 0 6.5" />,
  skin: <path d="M12 3.5c3.6 4.3 5.8 7.3 5.8 10.5a5.8 5.8 0 0 1-11.6 0c0-3.2 2.2-6.2 5.8-10.5ZM9 14.5a3 3 0 0 0 2.5 2.7" />,
  gift: <path d="M4.5 11h15v9h-15zM3.5 7.5h17V11h-17zM12 7.5V20M12 7.5C9 7.5 7.5 6.5 7.5 5S10.5 3 12 7.5ZM12 7.5c3 0 4.5-1 4.5-2.5S13.5 3 12 7.5Z" />,
};

/** «Поможем выбрать»: круглые таблетки — повод, под ними бюджет; справа сразу подходящие товары */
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
        <div className="finder-case self-start rounded-[2rem] p-5 text-paper sm:p-7">
          <fieldset>
            <legend className="text-sm font-semibold text-paper/80">{t.goal}</legend>
            <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-4">
              {GOALS.map((g) => (
                <label key={g} className="group cursor-pointer text-center">
                  <input type="radio" name="goal" value={g} checked={goal === g} onChange={() => setGoal(g)} className="peer sr-only" />
                  <span className="godet" data-light={g === "glow" || g === "skin" || g === "hair" ? "" : undefined} style={{ ["--p" as string]: COLOR[g] }}>
                    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                      {ICON[g]}
                    </svg>
                  </span>
                  <span className="mt-2.5 block text-[0.8rem] leading-tight text-paper/75 transition-colors group-hover:text-paper peer-checked:font-semibold peer-checked:text-gold">
                    {t.goals[g]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-7">
            <legend className="text-sm font-semibold text-paper/80">{t.budget}</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {keys.map((k) => (
                <label
                  key={k || "any"}
                  className="cursor-pointer rounded-full border border-paper/20 px-3 py-2.5 text-center text-[0.82rem] tabular-nums transition-colors hover:border-gold has-[:checked]:border-gold has-[:checked]:bg-gold has-[:checked]:font-semibold has-[:checked]:text-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold"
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
            className="btn mt-6 w-full bg-paper text-ink hover:bg-gold"
          >
            <TelegramIcon />
            {t.ask}
          </a>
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
