import Link from "next/link";
import { SITE_URL } from "@/lib/site";

/** «Хлебные крошки» и их разметка для поисковиков; последний пункт — текущая страница */
export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.label, ...(x.href ? { item: SITE_URL + x.href } : {}) })),
  };
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-x-2 overflow-hidden whitespace-nowrap text-sm text-cocoa">
        {items.map((x, i) => (
          <li key={x.label} className={`flex items-center gap-2 ${x.href ? "shrink-0" : "min-w-0"} ${i === 0 ? "hidden sm:flex" : ""}`}>
            {i > 0 ? <span aria-hidden className={`text-cocoa/50 ${i === 1 ? "hidden sm:inline" : ""}`}>/</span> : null}
            {x.href ? (
              <Link href={x.href} className="py-2 hover:text-ink">
                {x.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate py-2 text-ink">
                {x.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </nav>
  );
}
