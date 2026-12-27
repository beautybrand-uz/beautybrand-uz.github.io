import type { Metadata, Viewport } from "next";
import { Great_Vibes, Jost } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { CartProvider } from "@/components/cart";
import { CartDrawer } from "@/components/cart-drawer";
import { Footer, Header } from "@/components/chrome";
import { MobileTabbar } from "@/components/mobile-tabbar";
import { SearchDialog } from "@/components/search";
import { LOCALES, getDict, isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

// Один шрифт на весь сайт — Jost (кириллица и узбекская латиница); рукописный — только для логотипа
const jost = Jost({ variable: "--font-jost", subsets: ["latin", "latin-ext", "cyrillic"], weight: ["300", "400", "500", "600", "700"] });
const script = Great_Vibes({ variable: "--font-script", subsets: ["latin"], weight: "400" });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDict(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.meta.title, template: "%s — BeautyBrand Uz" },
    description: t.meta.description,
    alternates: { canonical: `/${lang}`, languages: { ru: "/ru", uz: "/uz" } },
    // обложка ссылки в Telegram и соцсетях — src/lib/og.tsx
    openGraph: {
      siteName: "BeautyBrand Uz",
      locale: lang === "ru" ? "ru_RU" : "uz_UZ",
      type: "website",
      images: [{ url: `${SITE_URL}/og/${lang}.jpg`, width: 1200, height: 630, alt: t.meta.title }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#f9f7f0" };

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html lang={lang} className={`${jost.variable} ${script.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <CartProvider>
          {/* обрезка по горизонтали здесь, а не на body: мазки за краем не расширяют страницу, липкая шапка работает */}
          <div className="flex min-h-dvh flex-col [overflow-x:clip]">
            <Header lang={lang} />
            <main className="flex-1">{children}</main>
            <Footer lang={lang} />
          </div>
          <MobileTabbar lang={lang} />
          <SearchDialog lang={lang} />
          <CartDrawer lang={lang} />
        </CartProvider>
      </body>
    </html>
  );
}
