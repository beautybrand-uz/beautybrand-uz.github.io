"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Lines } from "./lines";
import type { Locale } from "@/lib/i18n";
import { useNews } from "@/lib/site-data";
import { seenNews } from "@/lib/saved";
import { siteHref } from "@/lib/stories";

const T = {
  ru: { title: "Уведомления", unread: (n: number) => `Уведомления, новых: ${n}`, all: "Прочитать всё", fresh: "новое", empty: "Пока новостей нет.", close: "Закрыть" },
  uz: { title: "Bildirishnomalar", unread: (n: number) => `Bildirishnomalar, yangi: ${n}`, all: "Hammasini o‘qish", fresh: "yangi", empty: "Hozircha yangilik yo‘q.", close: "Yopish" },
} as const;

/** Колокольчик в шапке: акции и новости из админки, непрочитанные — числом. Пока новостей нет, его нет */
export function Bell({ lang }: { lang: Locale }) {
  const t = T[lang];
  const news = useNews();
  const seen = seenNews.useList();
  const unread = news.filter((x) => !seen.includes(x.id)).length;
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null); // адрес, на котором открыли: ушли со страницы — панель закрыта
  const shown = open === path;
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!shown) return;
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      button.current?.focus();
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", esc);
    };
  }, [shown]);

  if (!news.length) return null;
  return (
    <div ref={box} className="sm:relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(shown ? null : path)}
        aria-expanded={shown}
        aria-haspopup="dialog"
        aria-label={unread ? t.unread(unread) : t.title}
        title={t.title}
        className="icon-btn relative"
      >
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={unread ? "bell-ring" : ""}>
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
          <path d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {unread ? (
          <span aria-hidden className="absolute -right-1 -top-1 min-w-[1.15rem] rounded-full bg-rose px-1 text-center text-[0.66rem] font-bold leading-[1.15rem] text-white">{unread}</span>
        ) : null}
      </button>
      {shown ? (
        <div
          role="dialog"
          aria-labelledby={titleId}
          className="bell-panel absolute inset-x-3 top-[calc(100%+0.5rem)] z-40 overflow-hidden rounded-2xl border border-line bg-paper text-ink shadow-[0_30px_70px_-30px_rgba(42,26,21,0.55)] sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.75rem)] sm:w-96"
        >
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
            <h2 id={titleId} className="text-lg font-semibold">
              {t.title}
            </h2>
            <button type="button" disabled={!unread} onClick={() => news.forEach((x) => seenNews.push(x.id, 200))} className="min-h-9 text-sm text-rose-deep underline underline-offset-4 disabled:text-cocoa disabled:no-underline">
              {t.all}
            </button>
          </div>
          <ul className="max-h-[min(70vh,30rem)] overflow-y-auto overscroll-contain">
            {news.map((x) => {
              const fresh = !seen.includes(x.id);
              const title = (lang === "uz" && x.title_uz) || x.title;
              const text = (lang === "uz" && x.text_uz) || x.text;
              const inner = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[0.75rem] font-semibold text-rose-deep">
                      {fresh ? <span role="img" aria-label={t.fresh} className="size-1.5 rounded-full bg-rose" /> : null}
                      {x.tag}
                    </span>
                    <span className="mt-0.5 block font-medium leading-snug">{title}</span>
                    {text ? (
                      <span className="mt-1 block text-[0.85rem] leading-relaxed text-cocoa">
                        <Lines text={text} />
                      </span>
                    ) : null}
                  </span>
                  {x.img ? (
                    // eslint-disable-next-line @next/next/no-img-element -- фото уведомления из админки
                    <img src={x.img} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl bg-well object-cover" />
                  ) : null}
                </>
              );
              const cls = `flex items-center gap-4 border-b border-line px-5 py-4 ${fresh ? "bg-well/50" : ""}`;
              const mark = () => {
                seenNews.push(x.id, 200);
                setOpen(null);
              };
              const href = x.href ? siteHref(x.href, lang) : null;
              return (
                <li key={x.id} className="[&:last-child>*]:border-b-0">
                  {!href ? (
                    <div className={cls}>{inner}</div>
                  ) : href.startsWith("http") ? (
                    <a href={href} target="_blank" rel="noopener" onClick={mark} className={`${cls} transition-colors hover:bg-well`}>
                      {inner}
                    </a>
                  ) : (
                    <Link href={href} onClick={mark} className={`${cls} transition-colors hover:bg-well`}>
                      {inner}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
