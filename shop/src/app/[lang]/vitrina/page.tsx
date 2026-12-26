import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SHOWCASE, ShowcasePage } from "@/components/showcase-page";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/vitrina">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    metadataBase: new URL(SITE_URL),
    title: SHOWCASE[lang].beauty.title,
    description: SHOWCASE[lang].beauty.lead,
    alternates: { canonical: `/${lang}/vitrina`, languages: { ru: "/ru/vitrina", uz: "/uz/vitrina" } },
  };
}

export default async function Page({ params }: PageProps<"/[lang]/vitrina">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <ShowcasePage lang={lang} zone="beauty" />;
}
