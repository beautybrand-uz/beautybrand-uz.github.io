"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { change, errorText, type Api, type Item } from "./data";
import { StaffBadge } from "./staff";

/** сколько дней товар лежит в архиве (потом его убирает ночная очистка purge_product_archive) */
export const KEEP_DAYS = 30;
const DAY = 86400_000;

type Entry = { item: Item; by?: string | null; deletedAt: number; left: number };

const days = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "день" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "дня" : "дней");
const date = (t: number) => new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** что в архиве сейчас: убрано не раньше 30 дней назад */
export function archiveEntries(items: Item[], now = Date.now()): Entry[] {
  return items
    .map((item) => {
      const deletedAt = Date.parse(item.row!.deleted_at!);
      return { item, by: item.row!.deleted_by, deletedAt, left: Math.max(0, Math.ceil((deletedAt + KEEP_DAYS * DAY - now) / DAY)) };
    })
    .filter((e) => e.left > 0)
    .sort((x, y) => y.deletedAt - x.deletedAt);
}

/**
 * Архив товаров: удалённые кнопкой «Удалить» лежат 30 дней, потом исчезают навсегда.
 * «Вернуть» — снова на сайте, «Вернуть скрытым» — в списке товаров, но на сайте не виден, «Удалить навсегда» — сразу.
 */
export function Archive({ api, items, onChange, onBack }: { api: Api; items: Item[]; onChange: () => void; onBack: () => void }) {
  const list = useMemo(() => archiveEntries(items), [items]);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const reduce = useReducedMotion();

  const act = async (e: Entry, kind: "back" | "hidden" | "forever") => {
    const title = `«${e.item.brand} ${e.item.name}»`;
    if (kind === "forever" && !confirm(`Удалить ${title} навсегда?\n\nВернуть его будет уже нельзя.`)) return;
    setBusy(e.item.slug);
    setNote(null);
    try {
      if (kind === "forever") {
        // товар из админки стираем вместе с фото; товар каталога помечаем, чтобы сайт больше его не показывал
        if (e.item.inCatalog) await api.saveProducts([change(e.item, { gone: true })]);
        else {
          await api.deleteProduct(e.item.slug);
          void api.removeFiles(e.item.images);
        }
      } else await api.saveProducts([change(e.item, { deleted_at: null, published: kind === "back" })]);
      setNote({
        text:
          kind === "back"
            ? `${title} снова на сайте.`
            : kind === "hidden"
              ? `${title} вернулся в «Товары» скрытым. На сайте его нет, показать можно кнопкой «Показать».`
              : `${title} удалён навсегда.`,
      });
      onChange();
    } catch (err) {
      setNote({ text: errorText(err), bad: true });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <button type="button" onClick={onBack} className="a-btn a-btn-quiet -ml-3 mb-2">
            ← К товарам
          </button>
          <h1 className="font-display text-3xl font-medium sm:text-4xl">Архив</h1>
        </div>
      </div>
      <p className="a-panel mb-5 px-4 py-3 text-sm text-[var(--a-muted)]">
        Удалённые товары лежат здесь {KEEP_DAYS} дней, потом исчезают навсегда. «Вернуть»: товар снова на сайте. «Вернуть скрытым»: он появится в разделе «Товары», но на
        сайте его не будет, пока не нажмёте «Показать».
      </p>
      {note ? (
        <p className={`a-panel mb-4 px-4 py-3 text-sm ${note.bad ? "border-[var(--a-rose)]/40 text-[var(--a-rose)]" : "text-[var(--a-text)]"}`} role={note.bad ? "alert" : "status"}>
          {note.text}
        </p>
      ) : null}

      {list.length ? (
        <ul className="a-panel divide-y divide-[var(--a-line)] overflow-hidden">
          <AnimatePresence initial={false}>
            {list.map((e) => (
              <motion.li
                key={e.item.slug}
                layout={!reduce}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5"
              >
                <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
                  {e.item.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- маленькое превью
                    <img src={e.item.images[0]} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover opacity-60 grayscale" />
                  ) : (
                    <span className="size-12 shrink-0 rounded-lg bg-[var(--a-raised)]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs text-[var(--a-muted)]">{e.item.brand}</p>
                    <p className="truncate font-medium">{e.item.name}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--a-muted)]">
                      Удалён {date(e.deletedAt)}
                      <StaffBadge name={e.by} action="удалила" />
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-40">
                  <p className="a-num text-xs text-[var(--a-muted)]">
                    навсегда через <span className="font-semibold text-[var(--a-text)]">{e.left}</span> {days(e.left)}
                  </p>
                  {/* сколько ещё пролежит в архиве */}
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--a-line)]">
                    <span className="block h-full rounded-full bg-[var(--a-accent)]" style={{ width: `${(e.left / KEEP_DAYS) * 100}%` }} />
                  </span>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button type="button" className="a-btn a-btn-gold flex-1 sm:flex-none" onClick={() => void act(e, "back")} disabled={busy === e.item.slug}>
                    Вернуть
                  </button>
                  <button type="button" className="a-btn a-btn-line flex-1 sm:flex-none" onClick={() => void act(e, "hidden")} disabled={busy === e.item.slug}>
                    Вернуть скрытым
                  </button>
                  <button type="button" className="a-btn a-btn-quiet w-full hover:!text-[var(--a-rose)] sm:w-auto" onClick={() => void act(e, "forever")} disabled={busy === e.item.slug}>
                    Удалить навсегда
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="a-panel px-5 py-10 text-center text-sm text-[var(--a-muted)]">
          Архив пуст. Товары, удалённые кнопкой «Удалить», лежат здесь {KEEP_DAYS} дней, и их можно вернуть на сайт.
        </p>
      )}
    </>
  );
}
