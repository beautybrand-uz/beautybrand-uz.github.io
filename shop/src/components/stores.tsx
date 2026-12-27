"use client";

import { useSyncExternalStore } from "react";
import { getDict, type Dict, type Locale } from "@/lib/i18n";
import type { Store } from "@/lib/site";
import { useSite } from "@/lib/site-data";

/* ——— Магазины и часы работы: у каждого магазина своё расписание, время считаем по Ташкенту ——— */

const PIN = "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z";
// оттенки «палетки» по дням недели, с понедельника
const DAY_SHADES = ["#f6ebe3", "#f2e3d8", "#eedacd", "#e9d1c1", "#e4c7b5", "#dfbda9", "#e6c49a"];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/* часы страницы: один таймер на все блоки, обновление раз в 30 секунд */
const STEP = 30_000;
const subs = new Set<() => void>();
let timer = 0;
function subscribe(f: () => void) {
  subs.add(f);
  if (!timer) timer = window.setInterval(() => subs.forEach((s) => s()), STEP);
  return () => {
    subs.delete(f);
    if (!subs.size) {
      window.clearInterval(timer);
      timer = 0;
    }
  };
}
const tick = () => Math.floor(Date.now() / STEP);
const noTick = () => -1;

/** Который час (мс); null — до загрузки скриптов, тогда показываем просто расписание */
function useNow(): number | null {
  const n = useSyncExternalStore(subscribe, tick, noTick);
  return n < 0 ? null : n * STEP;
}

type Status = { open: boolean; day: number; text: string; count: string; part: number };

function statusAt(now: number, [from, to]: Store["hours"], t: Dict["contact"]): Status {
  const d = new Date(now + 5 * 3600_000); // UTC+5
  const day = d.getUTCDay();
  const min = d.getUTCHours() * 60 + d.getUTCMinutes();
  const o = toMin(from);
  const c = toMin(to);
  const left = (m: number) => t.duration(Math.floor(m / 60), m % 60);
  if (min >= o && min < c)
    return { open: true, day, text: `${t.open} · ${t.daily(from, to)}`, count: `${t.closesIn} ${left(c - min)}`, part: (min - o) / (c - o) };
  if (min < o) return { open: false, day, text: `${t.closed} · ${t.opensAt(from)}`, count: `${t.opensIn} ${left(o - min)}`, part: 0 };
  return { open: false, day, text: `${t.closed} · ${t.opensTomorrow(from)}`, count: `${t.opensIn} ${left(24 * 60 - min + o)}`, part: 0 };
}

export function StoreCompacts({ lang }: { lang: Locale }) {
  const t = getDict(lang).contact;
  const now = useNow();
  const { stores } = useSite();
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {stores.map((s) => (
        <li key={s.id} className="compact relative flex flex-col gap-4 overflow-hidden rounded-[1.75rem] p-5">
          <div className="flex items-start gap-4">
            {/* код магазина — в золотой таблетке теней */}
            <span className="pan grid size-16 shrink-0 place-items-center rounded-full font-display text-xl font-semibold text-[#4a3214]">
              {s.name[lang]}
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-[0.95rem] font-medium leading-snug">{s.address[lang]}</p>
              {now === null ? (
                <p className="mt-1.5 text-[0.8rem] text-cocoa">
                  {t.everyDay} {t.daily(...s.hours)}
                </p>
              ) : (
                <StatusLine st={statusAt(now, s.hours, t)} />
              )}
            </div>
          </div>
          <div className="mt-auto flex gap-2">
            <a
              href={s.map}
              target="_blank"
              rel="noopener"
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-line bg-white/70 text-sm font-semibold transition-colors hover:border-ink"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d={PIN} stroke="currentColor" strokeWidth="1.7" />
                <circle cx="12" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              {t.map}
            </a>
            <a
              href={s.route}
              target="_blank"
              rel="noopener"
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink text-sm font-semibold text-paper transition-colors hover:bg-rose-deep"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M5 19 19 5m0 0h-9m9 0v9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.route}
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Часы работы каждого магазина по дням; сегодняшний день обведён золотом */
export function StoreHours({ lang }: { lang: Locale }) {
  const t = getDict(lang).contact;
  const now = useNow();
  const { stores } = useSite();
  return (
    <div className="compact rounded-[1.75rem] p-5 sm:p-6">
      <h3 className="font-display text-xl font-medium">{t.hours}</h3>
      <div className="mt-5 grid gap-7 xl:grid-cols-2 xl:gap-10">
        {stores.map((s) => (
          <StoreWeek key={s.id} name={s.name[lang]} hours={s.hours} st={now === null ? null : statusAt(now, s.hours, t)} t={t} />
        ))}
      </div>
    </div>
  );
}

const CHIP = "inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-[0.8rem] font-medium text-ink";

function StoreWeek({ name, hours: [from, to], st, t }: { name: string; hours: Store["hours"]; st: Status | null; t: Dict["contact"] }) {
  return (
    <div className="min-w-0">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h4 className="font-display text-lg font-medium leading-none">{name}</h4>
        {st ? (
          <div className="flex flex-wrap gap-2">
            <span className={`${CHIP} ${st.open ? "bg-[#3d8450]/10" : "bg-rose/10"}`}>
              <Dot open={st.open} />
              {st.text}
            </span>
            <span className={`${CHIP} border border-line bg-white/70 tabular-nums`}>
              <Ring part={st.part} open={st.open} />
              {st.count}
            </span>
          </div>
        ) : null}
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {WEEK.map((d, i) => {
          const today = st?.day === d;
          return (
            <li
              key={d}
              aria-current={today ? "date" : undefined}
              style={{ background: DAY_SHADES[i] }}
              className={`rounded-2xl px-0.5 py-3 text-center transition-transform duration-500 ${
                today ? "-translate-y-1 shadow-[0_12px_26px_-14px_rgba(138,103,47,0.7)] ring-2 ring-gold" : ""
              }`}
            >
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em]">{t.days[d]}</p>
              <p className="mt-1.5 text-[0.7rem] leading-[1.35] tabular-nums text-ink/80 sm:text-[0.82rem]">
                {from}
                <br />
                {to}
              </p>
              {today ? (
                <p className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-rose-deep">
                  {/* на телефоне плитка узкая — вместо слова точка */}
                  <span aria-hidden className="mx-auto block size-1.5 rounded-full bg-rose-deep sm:hidden" />
                  <span className="sr-only sm:not-sr-only">{t.today}</span>
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StatusLine({ st }: { st: Status }) {
  return (
    <p className="mt-1.5 flex items-center gap-2 text-[0.8rem] font-medium text-ink/85">
      <Dot open={st.open} />
      {st.text}
    </p>
  );
}

function Dot({ open }: { open: boolean }) {
  return (
    <span aria-hidden className="relative flex size-2 shrink-0">
      {open ? <span className="absolute inset-0 rounded-full bg-[#3d8450] opacity-60 motion-safe:animate-ping" /> : null}
      <span className={`relative size-2 rounded-full ${open ? "bg-[#3d8450]" : "bg-rose"}`} />
    </span>
  );
}

/** Кольцо: сколько рабочего дня ещё осталось */
function Ring({ part, open }: { part: number; open: boolean }) {
  const c = 2 * Math.PI * 7;
  return (
    <svg aria-hidden viewBox="0 0 18 18" className="size-[18px] -rotate-90">
      <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2.2" />
      {open ? (
        <circle cx="9" cy="9" r="7" fill="none" stroke="var(--gold-deep)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * part} />
      ) : null}
    </svg>
  );
}
