"use client";

import { usePathname } from "next/navigation";
import { Lines } from "./lines";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const T = {
  ru: { title: "Такой страницы нет", text: "Возможно, ссылка устарела или товар уже сняли с сайта. Загляните в каталог или вернитесь на главную.", catalog: "В каталог", home: "На главную" },
  uz: { title: "Bunday sahifa yo‘q", text: "Havola eskirgan yoki mahsulot saytdan olingan bo‘lishi mumkin. Katalogga kiring yoki bosh sahifaga qayting.", catalog: "Katalogga", home: "Bosh sahifaga" },
} as const;

/** 404: язык берём из адреса */
export function NotFoundView() {
  const lang = /\/uz(\/|$)/.test(usePathname() ?? "") ? "uz" : "ru";
  const t = T[lang];
  return (
    <div className="shell flex min-h-[70dvh] flex-col items-center justify-center py-16 text-center">
      <p aria-hidden className="relative isolate font-display text-[clamp(6rem,22vw,13rem)] font-medium leading-none tracking-[-0.04em]">
        {/* eslint-disable-next-line @next/next/no-img-element -- декоративный мазок */}
        <img src={`${BASE}/brand/swatches/pink.webp`} alt="" className="absolute -inset-x-[14%] inset-y-[8%] -z-10 h-[84%] w-[128%] max-w-none -rotate-3 object-fill opacity-85" />
        404
      </p>
      <h1 className="mt-6 font-display text-3xl font-medium">{t.title}</h1>
      <p className="mt-3 max-w-[46ch] leading-relaxed text-cocoa"><Lines text={t.text} /></p>
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <a href={`${BASE}/${lang}/catalog/`} className="btn btn-primary">
          {t.catalog}
        </a>
        <a href={`${BASE}/${lang}/`} className="btn btn-ghost">
          {t.home}
        </a>
      </div>
    </div>
  );
}
