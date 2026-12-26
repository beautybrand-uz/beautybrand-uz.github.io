import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SHOWCASE, ShowcasePage } from "@/components/showcase-page";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/accessories">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    metadataBase: new URL(SITE_URL),
    title: SHOWCASE[lang].more.title,
    description: SHOWCASE[lang].more.lead,
    alternates: { canonical: `/${lang}/accessories`, languages: { ru: "/ru/accessories", uz: "/uz/accessories" } },
  };
}

export default async function Page({ params }: PageProps<"/[lang]/accessories">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <ShowcasePage lang={lang} zone="more" />;
}
