import Link from "next/link";
import type { CSSProperties } from "react";
import { everything } from "@/data/totals";
import { getDict, type Locale } from "@/lib/i18n";
import { Lines } from "./lines";
import { LivePrice } from "./live-price";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Что стоит на столике, слева направо: адрес товара, вырезанное фото (brand/vanity), его размер в пикселях
 * и высота в миллиметрах — предметы стоят в настоящем соотношении размеров.
 * Парфюм сюда не ставим: для него отдельный сайт. Чтобы заменить товар, нужны фото без фона и строка здесь.
 */
const ITEMS: { slug: string; file: string; w: number; h: number; mm: number }[] = [
  { slug: "guerlain-abeille-royale-shampoo", file: "guerlain-abeille", w: 233, h: 640, mm: 190 },
  { slug: "charlotte-tilbury-k-i-s-s-i-n-g-lipstick", file: "ct-kissing", w: 280, h: 598, mm: 100 },
  { slug: "estee-lauder-double-wear-foundation", file: "estee-double-wear", w: 302, h: 637, mm: 118 },
  { slug: "oribe-shampoo-for-beautiful-color", file: "oribe-color", w: 526, h: 871, mm: 162 },
  { slug: "ysl-make-me-blush", file: "ysl-blush", w: 511, h: 572, mm: 90 },
  { slug: "la-sultane-de-saba-amber-vanilla-patchouli-body-lotion", file: "sultane-lotion", w: 375, h: 851, mm: 172 },
  { slug: "gisou-honey-gloss-ceramide-therapy-hair-mask-230-ml", file: "gisou-honey", w: 460, h: 377, mm: 70 },
  { slug: "bobbi-brown-luxe-lipstick", file: "bobbi-luxe", w: 334, h: 631, mm: 96 },
  { slug: "kerastase-nutritive-8h-magic-night-serum", file: "kerastase-night", w: 203, h: 639, mm: 172 },
];
/** Подпись этого товара видна, пока ни на что не навели */
const LEAD = "ysl-make-me-blush";

const T = { ru: "Товары на столике", uz: "Stolchadagi mahsulotlar" } as const;

/**
 * Первый экран — туалетный столик: стена, на светлой столешнице товары магазина без рамок и карточек.
 * Столешница того же цвета, что страница, поэтому сайт как бы продолжает стол.
 * На компьютере наводят на предмет — он приподнимается, под ним имя и цена; на телефоне ряд листается пальцем.
 */
export function Vanity({ lang, brands }: { lang: Locale; brands: number }) {
  const t = getDict(lang).hero;
  const list = ITEMS.map((i) => ({ ...i, p: everything.find((p) => p.slug === i.slug) })).filter((i) => i.p);

  return (
    <section>
      <div className="vanity">
        <div className="shell">
          <h1 className="vanity-title rise font-display text-balance">{t.title}</h1>
          <p className="rise mt-4 text-[1.05rem] leading-relaxed text-ink/85 lg:mt-5 lg:text-lg" style={{ animationDelay: "90ms" }}>
            <Lines text={t.lead} />
          </p>
        </div>
        <ul className="vanity-row" aria-label={T[lang]}>
          {list.map(({ slug, file, w, h, mm, p }, i) => (
            <li key={slug} data-lead={slug === LEAD || undefined} style={{ "--mm": mm, "--r": (w / h).toFixed(4), "--i": i } as CSSProperties}>
              <Link href={`/${lang}/item/?p=${slug}`} draggable={false}>
                <span className="vanity-thing">
                  {/* eslint-disable-next-line @next/next/no-img-element -- вырезанный предмет, размер считает CSS */}
                  <img src={`${BASE}/brand/vanity/${file}.webp`} alt="" width={w} height={h} fetchPriority={i < 4 ? "high" : "auto"} draggable={false} />
                  {/* отражение в столешнице */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- то же фото, уже загружено */}
                  <img src={`${BASE}/brand/vanity/${file}.webp`} alt="" aria-hidden width={w} height={h} className="vanity-mirror" draggable={false} />
                </span>
                <span className="vanity-tag">
                  <span className="block text-sm font-semibold">{p!.brand}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-cocoa">{p!.name}</span>
                  <span className="mt-1 block font-semibold text-rose-deep">
                    <LivePrice product={{ slug, price: p!.price, usd: p!.usd, variants: p!.variants }} lang={lang} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* о магазине — три факта на передней кромке стола */}
      <dl className="shell grid gap-x-10 gap-y-4 sm:grid-cols-3">
        {t.stats(brands).map(([value, label]) => (
          <div key={value} className="flex items-center gap-4 border-t border-line pt-4">
            <dt className="shrink-0 font-display text-[2rem] leading-none whitespace-nowrap text-rose-deep xl:text-[2.4rem]">{value}</dt>
            <dd className="max-w-[24ch] text-sm leading-snug text-cocoa">{label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
