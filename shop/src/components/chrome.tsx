import Link from "next/link";
import { CartButton, FavoritesLink, LangSwitch } from "./header-client";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { SearchButton } from "./search";
import { SHOWCASE } from "./showcase-page";
import { MORE_CATEGORIES } from "@/data/products";
import { brandCounts, countOf, usedCategories } from "@/data/totals";
import { SocialLinks } from "./social";
import { getDict, type Locale } from "@/lib/i18n";
import { MARI, PHONE, STORES, TELEGRAM, telegramLink } from "@/lib/site";
import { Lines } from "./lines";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function Wordmark({ lang }: { lang: Locale }) {
  return (
    <Link href={`/${lang}`} className="group flex shrink-0 items-center gap-1.5 text-ink sm:gap-2" aria-label="BeautyBrand Uz">
      <span className="font-script text-[1.6rem] leading-none transition-colors group-hover:text-rose-deep sm:text-[2.4rem]">Beautybrand</span>
      {/* «uz» — в золотой таблетке спрессованных теней */}
      <span className="pan grid size-5 shrink-0 place-items-center text-[0.55rem] sm:size-7 sm:text-[0.62rem] rounded-full font-sans text-[0.62rem] font-bold uppercase tracking-wider text-[#4a3214]">
        uz
      </span>
    </Link>
  );
}

const PALETTE = ["#a87268", "#c9a468", "#8f5d41", "#c9828f", "#7a4560", "#d6a48a"];

export function Header({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  const navItems = [
    { href: `/${lang}/catalog`, label: t.nav.catalog, swatch: "gold" as const, match: "/catalog", menu: true },
    { href: `/${lang}/vitrina`, label: t.nav.shelf, swatch: "blush-pink" as const, match: "/vitrina" },
    { href: `/${lang}/accessories`, label: SHOWCASE[lang].more.tab, swatch: "gold" as const, match: "/accessories" },
    { href: `/${lang}#stores`, label: t.nav.stores, swatch: "peach" as const },
    { href: `/${lang}/faq`, label: lang === "ru" ? "Вопросы" : "Savollar", swatch: "rose" as const, match: "/faq", wide: true },
  ];
  // косметика — по разделам, сумки и техника — одной плиткой со своей витриной
  const sections = usedCategories.filter((c) => !MORE_CATEGORIES.includes(c)).map((c) => ({
    id: c as string,
    href: `/${lang}/c/${c}`,
    label: t.categories[c],
    count: t.catalog.found(countOf(c)),
  }));
  sections.push({ id: "bags", href: `/${lang}/accessories`, label: SHOWCASE[lang].more.tab, count: t.catalog.found(MORE_CATEGORIES.reduce((n, c) => n + countOf(c), 0)) });
  const brandLinks = brandCounts.slice(0, 28).map(([b]) => b).sort((a, b) => a.localeCompare(b)).map((b) => ({ href: `/${lang}/catalog?brand=${encodeURIComponent(b)}`, label: b }));
  return (
    <>
      {/* лента сверху — уезжает при прокрутке, шапка остаётся */}
      <div className="bg-ink text-[0.78rem] text-paper/80">
        <div className="shell flex flex-wrap items-center justify-between gap-x-4 md:grid md:h-11 md:grid-cols-[1fr_auto_1fr]">
          {/* бутик-партнёр с ароматами: на телефоне — своей строкой, дальше — посередине ленты */}
          <a
            href={lang === "uz" ? `${MARI.site}uz/` : MARI.site}
            target="_blank"
            rel="noopener"
            className="group -mx-(--gutter) flex h-11 w-[100vw] items-center justify-center gap-3 border-b border-paper/12 text-paper/85 transition-colors hover:text-paper md:order-2 md:mx-0 md:w-auto md:border-0"
          >
            <span>{lang === "ru" ? "Ароматы" : "Atirlar"}</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- логотип бутика, вектор */}
            <img src={`${BASE}/brand/maison-de-mari.svg`} alt="Maison De Mari" width={13025} height={1510} className="h-[1.35rem] w-auto" />
            <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" className="text-gold transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <ul className="flex h-9 min-w-0 items-center gap-x-4 overflow-hidden whitespace-nowrap md:order-1">
            {t.nav.ribbon.map((r, i) => (
              <li key={r} className={`items-center gap-4 ${["flex", "hidden sm:flex md:hidden lg:flex", "hidden sm:flex md:hidden xl:flex"][i]}`}>
                {i > 0 ? <span className="text-[0.55rem] text-gold" aria-hidden>✦</span> : null}
                {r}
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 items-center gap-3 md:order-3 md:justify-self-end">
            <a href={`tel:${PHONE.tel}`} className="font-semibold tracking-wide text-gold hover:text-paper">
              {PHONE.display}
            </a>
            {/* на телефоне вход в админку — здесь, в шапке ему не хватает места */}
            <a href={`${BASE}/admin/`} className="grid size-7 place-items-center rounded-full text-paper/70 hover:text-gold sm:hidden" aria-label={t.nav.admin}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </a>
          </div>
        </div>
      </div>
      <header className="sticky top-0 z-30 bg-paper/88 backdrop-blur-md">
        <div className="shell flex h-[4.25rem] items-center gap-2 sm:gap-4">
          <MobileMenu
            lang={lang}
            items={navItems}
            sections={sections}
            labels={{ menu: t.nav.menu, close: t.nav.close, sections: t.nav.sections, admin: t.nav.admin, call: t.nav.call }}
            phone={PHONE}
          />
          <Wordmark lang={lang} />
          <div className="ml-6">
            <NavLinks items={navItems} menu={{ sections, brands: brandLinks, labels: { sections: t.nav.sections, brands: t.home.brandsTitle } }} />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <SearchButton lang={lang} className="hidden md:grid" />
            <FavoritesLink lang={lang} className="hidden md:grid" />
            <div className="hidden sm:block">
              <LangSwitch lang={lang} />
            </div>
            <a
              href={`${BASE}/admin/`}
              className="hidden h-10 items-center gap-2 rounded-full border border-line bg-white/60 px-3 text-sm font-semibold text-ink transition-colors hover:border-ink sm:flex"
              title={t.nav.admin}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
              </svg>
              <span className="hidden 2xl:inline">{t.nav.admin}</span>
              <span className="sr-only 2xl:hidden">{t.nav.admin}</span>
            </a>
            <CartButton label={t.nav.cart} />
          </div>
        </div>
        {/* нижний край — полоса из цветов палетки */}
        <div className="flex h-[3px]" aria-hidden>
          {PALETTE.map((c) => (
            <span key={c} className="flex-1" style={{ background: c }} />
          ))}
        </div>
      </header>
    </>
  );
}

export function Footer({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  return (
    <footer className="relative isolate mt-24 overflow-hidden bg-ink pb-[calc(4rem+env(safe-area-inset-bottom))] text-paper md:pb-0">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_1.2fr_0.9fr]">
        <div>
          <p className="font-script text-4xl leading-none">Beautybrand</p>
          <p className="mt-3 max-w-xs text-sm text-paper/70"><Lines text={t.footer.original} /></p>
          <div className="mt-5">
            <SocialLinks tone="dark" />
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">{lang === "ru" ? "Покупателям" : "Xaridorlarga"}</p>
          <ul className="mt-3 space-y-2 text-sm text-paper/70">
            {[
              [`/${lang}/catalog`, t.nav.catalog],
              [`/${lang}/vitrina`, t.nav.shelf],
              [`/${lang}#brands`, t.catalog.allBrands],
              [`/${lang}/favorites`, lang === "ru" ? "Избранное" : "Sevimlilar"],
              [`/${lang}/faq`, lang === "ru" ? "Вопросы и ответы" : "Savol-javob"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-paper">
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <a href={lang === "uz" ? `${MARI.site}uz/` : MARI.site} target="_blank" rel="noopener" className="hover:text-paper">
                {lang === "ru" ? "Парфюм: Maison De Mari" : "Atirlar: Maison De Mari"}
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">{t.stores.title}</p>
          <ul className="mt-3 space-y-2 text-sm text-paper/70">
            {STORES.map((s) => (
              <li key={s.id}>
                <a href={s.map} target="_blank" rel="noopener" className="hover:text-paper">
                  {s.address[lang]}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm font-semibold">{t.contact.hours}</p>
          <ul className="mt-3 space-y-1 text-sm text-paper/70">
            {STORES.map((s) => (
              <li key={s.id}>
                {s.name[lang]}: {t.contact.everyDay} {t.contact.daily(...s.hours)}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">{t.footer.order}</p>
          <ul className="mt-3 space-y-2 text-sm text-paper/70">
            <li>
              <a href={`tel:${PHONE.tel}`} className="font-semibold text-paper hover:text-nude">
                {PHONE.display}
              </a>
            </li>
            {TELEGRAM.managers.map((m) => (
              <li key={m}>
                <a href={telegramLink(m)} target="_blank" rel="noopener" className="hover:text-paper">
                  @{m}
                </a>
              </li>
            ))}
            <li>
              <a href={telegramLink(TELEGRAM.channel)} target="_blank" rel="noopener" className="hover:text-paper">
                t.me/{TELEGRAM.channel}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-paper/10">
        <p className="shell py-5 text-xs text-paper/50">© BeautyBrand Uz · beautybrand.uz</p>
      </div>
    </footer>
  );
}
