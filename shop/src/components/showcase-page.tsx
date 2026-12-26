import Link from "next/link";
import { Lines } from "@/components/lines";
import { Swatch } from "@/components/swatch";
import { Vitrina } from "@/components/vitrina";
import { everything } from "@/data/totals";
import type { Locale } from "@/lib/i18n";
import { showcaseStart, type Zone } from "@/lib/showcase";

export const SHOWCASE = {
  ru: {
    beauty: { tab: "Косметика и парфюм", title: "Витрина", lead: "Каждая таблетка — бренд. Нажмите на неё, и откроются все его товары." },
    more: { tab: "Сумки и техника", title: "Сумки и техника", lead: "Косметички, стайлеры, украшения и подарки для дома. Нажмите на фото и посмотрите в зеркало." },
  },
  uz: {
    beauty: { tab: "Kosmetika va atirlar", title: "Vitrina", lead: "Har bir tus — brend. Bosing va uning barcha mahsulotlari ochiladi." },
    more: { tab: "Sumkalar va texnika", title: "Sumkalar va texnika", lead: "Kosmetichkalar, staylerlar, taqinchoqlar va uy uchun sovg‘alar. Rasmni bosing va oynaga qarang." },
  },
} as const;

export const SHOWCASE_PATH: Record<Zone, string> = { beauty: "vitrina", more: "accessories" };

/** Страница витрины: переключатель между косметикой и остальным, под ним — палетка (components/vitrina) */
export function ShowcasePage({ lang, zone }: { lang: Locale; zone: Zone }) {
  const t = SHOWCASE[lang];
  return (
    <div className="pt-8">
      <div className="shell flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="relative isolate inline-block font-display text-3xl font-medium tracking-[-0.02em] sm:text-4xl">
            <Swatch name="blush-pink" className="-left-[0.4em] top-1/2 h-[2.2em] w-auto max-w-none -translate-y-1/2 opacity-80" />
            {t[zone].title}
          </h1>
          <p className="mt-2 max-w-[60ch] text-cocoa"><Lines text={t[zone].lead} /></p>
        </div>
        <nav aria-label={t.beauty.title} className="flex rounded-full border border-line bg-white/60 p-1">
          {(["beauty", "more"] as const).map((z) => (
            <Link
              key={z}
              href={`/${lang}/${SHOWCASE_PATH[z]}`}
              aria-current={z === zone ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${z === zone ? "bg-ink text-paper" : "text-cocoa hover:text-ink"}`}
            >
              {t[z].tab}
            </Link>
          ))}
        </nav>
      </div>
      <Vitrina lang={lang} zone={zone} start={showcaseStart(everything, zone)} />
    </div>
  );
}
