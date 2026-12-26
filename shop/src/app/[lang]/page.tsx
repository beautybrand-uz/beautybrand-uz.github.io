import { Swatch } from "@/components/swatch";
import { notFound } from "next/navigation";
import { CategoryPromos } from "@/components/category-promos";
import { CategorySwatches } from "@/components/home-hero";
import { HeroDeck } from "@/components/hero-deck";
import { FaqTeaser } from "@/components/faq";
import { Finder } from "@/components/finder";
import { NewArrivals } from "@/components/new-arrivals";
import { RecentlyViewed } from "@/components/product-rail";
import { BrandWall, HowToOrder } from "@/components/home-sections";
import { StoreCompacts, StoreHours } from "@/components/stores";
import { SocialLinks } from "@/components/social";
import { Reveal } from "@/components/reveal";
import { ReviewsFeed } from "@/components/reviews";
import { brandCounts, newest } from "@/data/totals";
import { getDict, isLocale } from "@/lib/i18n";
import { PHONE, SITE_URL, STORES, TELEGRAM, telegramLink } from "@/lib/site";
import { Lines } from "@/components/lines";

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Данные магазинов для Google и Яндекса: адрес, телефон, часы работы
const localBusiness = {
  "@context": "https://schema.org",
  "@graph": STORES.map((s) => ({
    "@type": "Store",
    "@id": `${SITE_URL}/#store-${s.id}`,
    name: `BeautyBrand Uz, ${s.name.ru}`,
    url: SITE_URL,
    telephone: PHONE.tel,
    image: `${SITE_URL}/brand/hero/stilllife.webp`,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.address.ru,
      addressLocality: "Tashkent",
      addressCountry: "UZ",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: DAY,
      opens: s.hours[0],
      closes: s.hours[1],
    },
    sameAs: [telegramLink(TELEGRAM.channel), "https://www.instagram.com/beautybranduz/", "https://www.tiktok.com/@beautybranduz"],
  })),
};

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);

  return (
    <>
      {/* Первый экран внутри контейнера: текст слева, панель с героиней справа — с теми же полями, что и блоки ниже */}
      <section className="shell grid gap-6 pt-4 lg:min-h-[min(calc(100svh-5rem),54rem)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12 lg:pt-6">
        <div className="order-2 flex min-w-0 flex-col justify-center pb-4 lg:order-1 lg:py-12">
          <h1 className="hero-title rise font-display font-medium leading-[1.02] text-balance">
            {t.hero.title}
          </h1>
          <p className="rise mt-6 max-w-[42ch] text-[1.05rem] leading-relaxed text-cocoa lg:text-lg" style={{ animationDelay: "90ms" }}>
            <Lines text={t.hero.lead} />
          </p>
          {/* о компании — три факта вместо кнопок */}
          <dl className="rise relative isolate mt-9 grid max-w-[40rem] grid-cols-3 gap-4 pt-8 sm:gap-6" style={{ animationDelay: "180ms" }}>
            <Swatch name="brow-brown" priority className="-left-1 top-0 h-[1.1rem] w-[min(100%,34rem)] max-w-none opacity-75" />
            {t.hero.stats(brandCounts.length).map(([value, label], i) => (
              <div key={label} className={`min-w-0 ${i ? "border-l border-line pl-4 sm:pl-6" : ""}`}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-[1.7rem] font-medium leading-none tracking-[-0.02em] whitespace-nowrap text-rose-deep sm:text-[2.3rem] lg:text-[1.7rem] xl:text-[2.3rem]">
                  {value}
                </dd>
                <dd className="mt-2 text-[0.8rem] leading-snug text-cocoa sm:text-sm">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
        {/* Колода хитов: смахнуть, листать стрелками, сама переворачивается */}
        <HeroDeck lang={lang} />
      </section>

      <CategorySwatches lang={lang} labels={t.categories} />
      <CategoryPromos lang={lang} />
      <Reveal>
        <NewArrivals lang={lang} list={newest(5)} />
      </Reveal>
      <Finder lang={lang} />
      <BrandWall lang={lang} />
      <ReviewsFeed lang={lang} />
      <Reveal>
        <HowToOrder lang={lang} />
      </Reveal>
      <FaqTeaser lang={lang} />
      <RecentlyViewed lang={lang} className="shell pt-6" />

      <section id="stores" className="shell pt-24">
        <h2 className="font-display text-2xl font-medium tracking-[-0.01em] sm:text-3xl">{t.stores.title}</h2>
        <p className="mt-2 text-cocoa"><Lines text={t.stores.lead} /></p>
        <div className="mt-6 space-y-3">
          <StoreCompacts lang={lang} />
          <StoreHours lang={lang} />
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a href={`tel:${PHONE.tel}`} className="btn btn-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
              {t.contact.call}: {PHONE.display}
            </a>
            <SocialLinks />
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }} />
    </>
  );
}
