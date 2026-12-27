import { notFound } from "next/navigation";
import { CategoryPromos } from "@/components/category-promos";
import { CategorySwatches } from "@/components/home-hero";
import { Vanity } from "@/components/vanity";
import { FaqTeaser } from "@/components/faq";
import { Finder } from "@/components/finder";
import { NewArrivals } from "@/components/new-arrivals";
import { RecentlyViewed } from "@/components/product-rail";
import { BrandWall, HowToOrder } from "@/components/home-sections";
import { PhoneLink } from "@/components/site-live";
import { StoriesRow } from "@/components/stories-row";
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
      <Vanity lang={lang} brands={brandCounts.length}>
        {/* наборы сюда не берём: в них часто парфюм, для него отдельный сайт */}
        <StoriesRow lang={lang} fresh={newest(5, ["sets"])} />
      </Vanity>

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
            <PhoneLink
              className="btn btn-primary"
              before={
                <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
              {t.contact.call}:
                </>
              }
            />
            <SocialLinks />
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }} />
    </>
  );
}
