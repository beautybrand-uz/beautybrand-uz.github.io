import type { Metadata } from "next";
import { Jost } from "next/font/google";
import "./globals.css";
import { NotFoundView } from "@/components/not-found-view";

const jost = Jost({ variable: "--font-jost", subsets: ["latin", "latin-ext", "cyrillic"], weight: ["400", "500", "600"] });

export const metadata: Metadata = { title: "404 — BeautyBrand Uz", robots: { index: false } };

/** Общая 404 (на GitHub Pages — 404.html): у сайта несколько корневых макетов, поэтому страница своя */
export default function GlobalNotFound() {
  return (
    <html lang="ru" className={`${jost.variable} antialiased`}>
      <body>
        <NotFoundView />
      </body>
    </html>
  );
}
