import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Swatch } from "@/components/swatch";
import { Vitrina } from "@/components/vitrina";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { Lines } from "@/components/lines";

const T = {
  ru: { title: "Витрина", lead: "Каждая таблетка — настоящий товар магазина. Нажмите на оттенок и посмотрите в зеркало." },
  uz: { title: "Vitrina", lead: "Har bir tus — do‘kondagi haqiqiy mahsulot. Tusni bosing va oynaga qarang." },
} as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/vitrina">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    metadataBase: new URL(SITE_URL),
    title: T[lang].title,
    alternates: { canonical: `/${lang}/vitrina`, languages: { ru: "/ru/vitrina", uz: "/uz/vitrina" } },
  };
}

/** Витрина: раскрытая палетка, где каждая таблетка — товар (components/vitrina) */
export default async function VitrinaPage({ params }: PageProps<"/[lang]/vitrina">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = T[lang];
  return (
    <div className="pt-8">
      <div className="shell">
        <h1 className="relative isolate inline-block font-display text-3xl font-medium tracking-[-0.02em] sm:text-4xl">
          <Swatch name="blush-pink" className="-left-[0.4em] top-1/2 h-[2.2em] w-auto max-w-none -translate-y-1/2 opacity-80" />
          {t.title}
        </h1>
        <p className="mt-2 max-w-[60ch] text-cocoa"><Lines text={t.lead} /></p>
      </div>
      <Vitrina lang={lang} />
    </div>
  );
}
