import { Swatch } from "@/components/swatch";
import Link from "next/link";
import { brandCounts } from "@/data/totals";
import { getDict, type Locale } from "@/lib/i18n";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Логотипы брендов (SVG с Wikimedia Commons, см. public/brand/logos/SOURCES.md), имена — как в каталоге.
// У остальных брендов свободного файла логотипа нет — их название набрано шрифтом.
const LOGOS: Record<string, string> = {
  Chanel: "chanel.svg",
  Dior: "dior.svg",
  YSL: "ysl.svg",
  "Tom Ford": "tom-ford.svg",
  "Louis Vuitton": "louis-vuitton.svg",
  Burberry: "burberry.svg",
  Bvlgari: "bvlgari.svg",
  Versace: "versace.svg",
  "Armani Beauty": "armani.svg",
  "Charlotte Tilbury": "charlotte-tilbury.svg",
};
const PAINTS = ["peach", "blush-pink", "gold", "pink", "bronze", "rose"] as const;

/** Клеток в карте брендов: делится на 2, 3 и 6 колонок; последняя ведёт ко всем остальным */
const CELLS = 24;

/** Главные бренды — одна карта из тонких линий; клик открывает каталог с этим брендом */
export function BrandWall({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  // сначала с логотипом, затем остальные; внутри — у кого больше товаров
  const all = [...brandCounts].sort((a, b) => Number(!!LOGOS[b[0]]) - Number(!!LOGOS[a[0]]) || b[1] - a[1]);
  const brands = all.slice(0, all.length > CELLS ? CELLS - 1 : CELLS);
  return (
    <section id="brands" className="shell relative isolate pt-20" aria-labelledby="brands-title">
      <Swatch name="gloss-pink" className="-bottom-10 -right-8 h-auto w-24 max-w-none rotate-[20deg] sm:w-32" />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="brands-title" className="font-display text-3xl font-medium sm:text-4xl">
          {t.home.brandsTitle}
        </h2>
        <Link href={`/${lang}/catalog`} className="shrink-0 text-sm text-cocoa underline underline-offset-4 hover:text-ink">
          {t.home.brandsAll}
        </Link>
      </div>
      <div className="compact mt-6 overflow-hidden rounded-[1.75rem]">
        {/* лишние крайние линии уходят за край панели */}
        <ul className="-mb-px -mr-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {brands.map(([b, count], i) => (
            <li key={b} className="border-b border-r border-[rgba(201,164,104,0.3)]">
              <Link
                href={`/${lang}/catalog?brand=${encodeURIComponent(b)}`}
                className="brand-cell relative isolate flex h-28 flex-col items-center justify-center gap-2.5 px-3 text-center sm:h-32"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- декоративный мазок */}
                <img
                  src={`${BASE}/brand/swatches/${PAINTS[i % PAINTS.length]}.webp`}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  className="brand-paint pointer-events-none absolute inset-x-[6%] inset-y-[14%] -z-10 h-[72%] w-[88%] object-fill opacity-70"
                />
                <span className="grid h-9 place-items-center sm:h-10">
                  {LOGOS[b] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- SVG-логотип
                    <img src={`${BASE}/brand/logos/${LOGOS[b]}`} alt={b} loading="lazy" className="h-8 w-[8.5rem] object-contain opacity-85 brightness-0 sm:h-9" />
                  ) : (
                    <span className="text-[0.95rem] font-medium uppercase leading-tight tracking-[0.14em] text-ink/85 text-balance">{b}</span>
                  )}
                </span>
                <span className="text-xs text-cocoa">{t.catalog.found(count)}</span>
              </Link>
            </li>
          ))}
          {all.length > brands.length ? (
            <li className="border-b border-r border-[rgba(201,164,104,0.3)]">
              <Link
                href={`/${lang}/vitrina`}
                className="flex h-28 items-center justify-center px-3 text-center text-[0.95rem] font-medium text-rose-deep underline-offset-4 hover:underline sm:h-32"
              >
                {t.home.moreBrands(all.length - brands.length)}
              </Link>
            </li>
          ) : null}
        </ul>
      </div>
    </section>
  );
}

/** Как заказать — три шага по порядку */
export function HowToOrder({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  return (
    <section className="shell relative isolate pt-20">
      <Swatch name="bronze" className="-right-[4%] top-8 h-[26rem] w-auto max-w-none rotate-[18deg] opacity-80" />
      <h2 className="relative isolate inline-block font-display text-2xl font-medium tracking-[-0.01em] sm:text-3xl">
        <Swatch name="lipliner-burgundy" className="-bottom-4 -left-1 h-[0.6rem] w-[115%] max-w-none opacity-80" />
        {t.home.howTitle}
      </h2>
      <ol className="mt-6 grid gap-3 md:grid-cols-3 md:gap-4">
        {t.home.how.map(([title, text], i) => (
          <li key={title} className="rounded-2xl border border-line bg-white/60 p-6">
            <span className="tag">{i + 1}</span>
            <p className="mt-4 font-display text-xl font-medium">{title}</p>
            <p className="mt-1.5 leading-relaxed text-cocoa">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
