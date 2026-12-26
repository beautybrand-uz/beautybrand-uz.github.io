import { products } from "@/data/products";
import { usedCategories } from "@/data/totals";
import { LOCALES } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

/** Карта сайта для Google и Яндекса: разделы и страница каждого товара на двух языках */
export function GET() {
  const paths = [
    "",
    "/catalog",
    "/vitrina",
    "/accessories",
    "/faq",
    ...usedCategories.map((c) => `/c/${c}`),
    ...products.map((p) => `/p/${p.slug}`),
  ];
  const urls = paths.flatMap((path) => {
    const alternates = LOCALES.map(
      (l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE_URL}/${l}${path}"/>`,
    ).join("");
    return LOCALES.map((l) => `<url><loc>${SITE_URL}/${l}${path}</loc>${alternates}</url>`);
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
