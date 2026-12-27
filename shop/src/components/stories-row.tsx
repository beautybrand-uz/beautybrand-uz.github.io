"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { isSeen, useSeen, useSiteStories, type Story } from "@/lib/stories";

// окно просмотра нужно не всем — грузим по нажатию
const StoryViewer = dynamic(() => import("./story-viewer").then((m) => m.StoryViewer), { ssr: false });

const T = {
  ru: { nav: "Истории магазина", story: "История", fresh: "новая" },
  uz: { nav: "Do‘kon hikoyalari", story: "Hikoya", fresh: "yangi" },
} as const;

/** Истории из админки — ряд кружков под первым экраном. Ни одной не выложили — блока нет */
export function StoriesRow({ lang }: { lang: Locale }) {
  const t = T[lang];
  const stories = useSiteStories(lang);
  const seen = useSeen();
  // открытый просмотр держит свой список: пока смотрят, порядок кружков не меняется
  const [view, setView] = useState<{ list: Story[]; start: number } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  if (!stories.length) return null;

  const temp = stories.filter((s) => !s.highlight);
  const ordered = [...temp.filter((s) => !isSeen(s, seen)), ...temp.filter((s) => isSeen(s, seen)), ...stories.filter((s) => s.highlight)];

  return (
    <nav aria-label={t.nav} className="shell pt-8">
      <ul className="-mx-(--gutter) flex gap-3 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none] sm:gap-5">
        {ordered.map((s, i) => {
          const fresh = !isSeen(s, seen);
          return (
            <li key={s.id} className="first:ml-auto last:mr-auto">
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setView({ list: ordered, start: i });
                }}
                aria-label={`${t.story}: ${s.title}${fresh ? `, ${t.fresh}` : ""}`}
                className="group flex w-20 flex-col items-center gap-2"
              >
                <span className="relative grid size-[4.75rem] place-items-center rounded-full transition-transform duration-200 group-active:scale-95">
                  <span aria-hidden className={`absolute inset-0 rounded-full ${fresh ? "bg-[conic-gradient(from_200deg,#a87268,#c9a468,#f1d9a8,#c9828f,#8f5d41,#a87268)]" : "ring-1 ring-ink/20"}`} />
                  <span className="relative size-[4.35rem] rounded-full bg-paper p-[3px]">
                    <span className="grid size-full place-items-center overflow-hidden rounded-full bg-well">
                      {s.cover ? (
                        // eslint-disable-next-line @next/next/no-img-element -- обложка истории из админки
                        <img src={s.cover} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                      ) : (
                        <span className="text-2xl font-medium text-rose-deep">{s.title.slice(0, 1)}</span>
                      )}
                    </span>
                  </span>
                </span>
                <span className={`max-w-full truncate text-[0.8rem] leading-tight ${fresh ? "font-medium text-ink" : "text-cocoa"}`}>{s.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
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
