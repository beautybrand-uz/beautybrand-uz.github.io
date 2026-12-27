"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { catalogBase, getProduct, products, type ProductWithImages } from "@/data/products";
import { useExtraState } from "@/lib/extra-products";
import type { Locale } from "@/lib/i18n";
import { readyStories } from "@/lib/ready-stories";
import { newestFirst, newestOf } from "@/lib/showcase";
import { useSite, useStories } from "@/lib/site-data";
import { StoryCover } from "./story-cover";
import { isSeen, useSeen, useSiteStories, type Story } from "@/lib/stories";

// окно просмотра нужно не всем — грузим по нажатию
const StoryViewer = dynamic(() => import("./story-viewer").then((m) => m.StoryViewer), { ssr: false });

const T = {
  ru: { nav: "Истории магазина", story: "История", fresh: "новая", left: "Кружки левее", right: "Кружки правее" },
  uz: { nav: "Do‘kon hikoyalari", story: "Hikoya", fresh: "yangi", left: "Chapga", right: "O‘ngga" },
} as const;

/**
 * Кружки историй на первом экране: на телефоне — самым верхом под шапкой, на компьютере — рядом с текстом под заголовком.
 * Сначала истории сотрудниц (новые — первыми), потом их «Актуальное», потом готовые кружки (lib/ready-stories) —
 * поэтому место никогда не пустует. fresh — последние товары, известные во время сборки.
 */
export function StoriesRow({ lang, fresh }: { lang: Locale; fresh: ProductWithImages[] }) {
  const t = T[lang];
  const own = useSiteStories(lang);
  const rows = useStories();
  const seen = useSeen();
  const { stores, arrivals, circlesOff } = useSite();
  const { done, list } = useExtraState();

  const ready = useMemo(() => {
    // правки из админки пришли: свежая цена, без скрытых и проданных товаров
    const live = (slugs: string[]) => slugs.map(getProduct).filter((p): p is ProductWithImages => !!p?.images[0] && !p.soldOut);
    const chosen = done ? live(arrivals) : [];
    const sale = done ? live([...list, ...catalogBase].map((p) => p.slug)).filter((p) => !!p.oldPrice || p.variants?.some((v) => v.old)) : [];
    return readyStories(lang, {
      stores,
      fresh: (chosen.length ? chosen : done ? newestOf(newestFirst([...list, ...products]), 5, ["sets"]) : fresh).slice(0, 10),
      sale: sale.slice(0, 10),
      hidden: circlesOff,
      own: rows.filter((r) => r.kind === "highlight").map((r) => r.title),
    });
  }, [lang, done, list, fresh, stores, arrivals, circlesOff, rows]);

  // открытый просмотр держит свой список: пока смотрят, порядок кружков не меняется
  const [view, setView] = useState<{ list: Story[]; start: number } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  // на компьютере ряд листают стрелками — они есть, только когда кружки не помещаются
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const temp = own.filter((s) => !s.highlight);
  const all = [...temp.filter((s) => !isSeen(s, seen)), ...temp.filter((s) => isSeen(s, seen)), ...own.filter((s) => s.highlight), ...ready];
  const count = all.length;
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const check = () => {
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    const ro = new ResizeObserver(check);
    ro.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [count]);
  if (!count) return null;

  const slide = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.7, behavior: "smooth" });

  return (
    <nav aria-label={t.nav} className="vanity-stories rise relative" style={{ animationDelay: "140ms" }}>
      <ul ref={row} className="flex gap-3 overflow-x-auto py-1 max-lg:-mx-(--gutter) max-lg:px-(--gutter) lg:gap-4 lg:px-1">
        {all.map((s, i) => {
          const isNew = !isSeen(s, seen);
          return (
            <li key={s.id} className="shrink-0 lg:first:ml-auto">
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setView({ list: all, start: i });
                }}
                aria-label={`${t.story}: ${s.title}${isNew ? `, ${t.fresh}` : ""}`}
                className="group flex w-[4.9rem] flex-col items-center gap-1.5 rounded-2xl lg:w-[5.6rem] lg:gap-2"
              >
                <span className="relative grid size-[4.6rem] place-items-center rounded-full transition-transform duration-200 ease-out group-active:scale-95 lg:size-[5.4rem] lg:group-hover:-translate-y-0.5">
                  <span aria-hidden className={`absolute inset-0 rounded-full ${isNew ? "bg-[conic-gradient(from_210deg,#7e2f44,#b5566a,#d9a45c,#f3dfb2,#c9828f,#7e2f44)] shadow-[0_6px_16px_-6px_rgb(74_32_26/0.55)]" : "bg-paper/70"}`} />
                  <span className="relative size-[calc(100%-6px)] rounded-full bg-paper p-[3px] lg:size-[calc(100%-7px)]">
                    <StoryCover story={s} />
                  </span>
                </span>
                <span className={`max-w-full truncate text-[0.82rem] leading-tight text-ink ${isNew ? "font-semibold" : "opacity-80"}`}>{s.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {more.left ? <Move side="left" label={t.left} onClick={() => slide(-1)} /> : null}
      {more.right ? <Move side="right" label={t.right} onClick={() => slide(1)} /> : null}
      {view ? (
        <StoryViewer
          lang={lang}
          stories={view.list}
          start={view.start}
          onClose={() => {
            setView(null);
            opener.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </nav>
  );
}

function Move({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`absolute top-[1.55rem] hidden size-9 place-items-center rounded-full bg-paper text-ink shadow-[0_6px_16px_-6px_rgb(74_32_26/0.6)] transition-transform hover:scale-105 active:scale-95 lg:grid ${side === "left" ? "-left-4" : "-right-4"}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={side === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}
