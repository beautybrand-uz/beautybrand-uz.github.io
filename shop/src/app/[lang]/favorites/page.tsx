import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FavoritesView } from "@/components/favorites-view";
import { isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/favorites">): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "uz" ? "Sevimlilar" : "Избранное", robots: { index: false } };
}

export default async function FavoritesPage({ params }: PageProps<"/[lang]/favorites">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <FavoritesView lang={lang} />;
}
