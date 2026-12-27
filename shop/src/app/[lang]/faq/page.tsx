import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FaqHelp, FaqList, OrderPath } from "@/components/faq";
import { FAQ } from "@/data/faq";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { Lines } from "@/components/lines";

const T = {
  ru: { title: "Вопросы и ответы", lead: "Заказ, доставка по Ташкенту, самовывоз, обмен и возврат." },
  uz: { title: "Savol-javob", lead: "Buyurtma, Toshkent bo‘ylab yetkazib berish, olib ketish, almashtirish va qaytarish." },
} as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    metadataBase: new URL(SITE_URL),
    title: T[lang].title,
    description: T[lang].lead,
    alternates: { canonical: `/${lang}/faq`, languages: { ru: "/ru/faq", uz: "/uz/faq" } },
  };
}

export default async function FaqPage({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ[lang].map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
  return (
    <div className="shell pt-8 sm:pt-12">
      <h1 className="font-display text-3xl font-medium sm:text-4xl">{T[lang].title}</h1>
      <p className="mt-2 max-w-[56ch] text-cocoa"><Lines text={T[lang].lead} /></p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-9 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:gap-14">
        <FaqList lang={lang} />
        <div className="flex flex-col gap-4">
          <FaqHelp lang={lang} />
          <OrderPath lang={lang} />
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
