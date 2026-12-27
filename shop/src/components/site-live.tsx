"use client";

import { getDict, type Locale } from "@/lib/i18n";
import { useSite } from "@/lib/site-data";
import { telegramLink } from "@/lib/site";

/* Контакты в шапке и подвале: из «Настроек сайта» в админке, а пока их не меняли — из кода */

export function PhoneLink({ className, before }: { className?: string; before?: React.ReactNode }) {
  const { phone } = useSite();
  return (
    <a href={`tel:${phone.tel}`} className={className}>
      {before}
      {phone.display}
    </a>
  );
}

export function Ribbon({ lang }: { lang: Locale }) {
  const own = useSite().ribbon?.[lang]?.filter((x) => x.trim());
  const list = own?.length ? own : getDict(lang).nav.ribbon;
  return (
    <ul className="flex h-9 min-w-0 items-center gap-x-4 overflow-hidden whitespace-nowrap md:order-1">
      {list.slice(0, 3).map((r, i) => (
        <li key={r} className={`items-center gap-4 ${["flex", "hidden sm:flex md:hidden lg:flex", "hidden sm:flex md:hidden xl:flex"][i]}`}>
          {i > 0 ? (
            <span className="text-[0.55rem] text-gold" aria-hidden>
              ✦
            </span>
          ) : null}
          {r}
        </li>
      ))}
    </ul>
  );
}

export function FooterStores({ lang }: { lang: Locale }) {
  const { stores } = useSite();
  const t = getDict(lang);
  return (
    <>
      <ul className="mt-3 space-y-2 text-sm text-paper/70">
        {stores.map((s) => (
          <li key={s.id}>
            <a href={s.map} target="_blank" rel="noopener" className="hover:text-paper">
              {s.address[lang]}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm font-semibold">{t.contact.hours}</p>
      <ul className="mt-3 space-y-1 text-sm text-paper/70">
        {stores.map((s) => (
          <li key={s.id}>
            {s.name[lang]}: {t.contact.everyDay} {t.contact.daily(...s.hours)}
          </li>
        ))}
      </ul>
    </>
  );
}

export function ManagerLinks() {
  return useSite().managers.map((m) => (
    <li key={m}>
      <a href={telegramLink(m)} target="_blank" rel="noopener" className="hover:text-paper">
        @{m}
      </a>
    </li>
  ));
}
