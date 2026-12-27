"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReceiptPaper } from "@/components/receipt-view";
import { decodeReceipt, receiptUrl, type ReceiptData } from "@/lib/receipt";
import { Big } from "./analytics";
import { methodLabel, sum, type Order, type OrderPatch } from "./data";
import { StaffBadge } from "./staff";

const when = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

const AFTER = {
  exchange: { label: "Обмен", color: "var(--a-blue)" },
  refund: { label: "Возврат", color: "var(--a-rose)" },
} as const;

type Filter = "all" | "exchange" | "refund" | "none";

/** Чек из заказа в базе — тот же, что получил покупатель (номер, товары, QR) */
function toReceipt(o: Order): ReceiptData | null {
  if (!o.code) return null;
  return { c: o.code, d: o.created_at, m: o.method, i: o.items.map((i) => [i.slug, i.variant, i.qty, i.price]), t: o.total, l: o.lang };
}

/** Из поиска: ссылка из QR (…/receipt#…) — раскодировать; номер BB-251211-4821 — найти; иначе искать по телефону и имени */
function parseQuery(q: string): { receipt: ReceiptData | null; code?: string; text: string } {
  const s = q.trim();
  const hash = s.includes("#") ? s.slice(s.indexOf("#")) : "";
  const receipt = hash ? decodeReceipt(hash) : null;
  const code = receipt?.c.toUpperCase() ?? s.toUpperCase().match(/BB-\d{6}-\d{3,5}/)?.[0];
  return { receipt, code, text: code || hash ? "" : s.toLowerCase().replace(/\s+/g, "") };
}

/**
 * Раздел «Чеки»: все чеки заказов с сайта, поиск по номеру/телефону/ссылке из QR,
 * сканер QR камерой (в QR чека покупателя — ссылка /receipt#…), бумажный чек, обмен и возврат с подписью сотрудницы.
 */
export function Receipts({ orders, onPatch }: { orders: Order[]; onPatch: (id: number, patch: OrderPatch) => void }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState<number | null>(null);
  const [scan, setScan] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  // пока экран уже 1280 px, карточка чека стоит над списком — после выбора поднимаемся к ней, «К списку» возвращает на ту же строку
  const pick = (id: number) => {
    setSel(id);
    if (matchMedia("(min-width: 1280px)").matches) return;
    requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: "start", behavior: "instant" }));
  };
  const toList = (id: number) => [...document.querySelectorAll<HTMLElement>(`[data-check="${id}"]`)].find((x) => x.offsetParent)?.scrollIntoView({ block: "center", behavior: "instant" });

  const withCode = useMemo(() => orders.filter((o) => o.code), [orders]);
  const { receipt: scanned, code, text } = parseQuery(q);
  const codeOrder = code ? withCode.find((o) => o.code?.toUpperCase() === code) : undefined;

  const list = useMemo(
    () =>
      withCode.filter((o) => {
        if (filter === "none" ? o.after_sale : filter !== "all" && o.after_sale !== filter) return false;
        if (code) return o.code?.toUpperCase() === code;
        if (!text) return true;
        return `${o.code} ${o.phone} ${o.name}`.toLowerCase().replace(/\s+/g, "").includes(text);
      }),
    [withCode, filter, text, code],
  );

  const current = codeOrder ?? (sel != null ? withCode.find((o) => o.id === sel) : undefined) ?? (text && list.length === 1 ? list[0] : undefined);
  const paper = current ? toReceipt(current) : scanned;

  const stats = {
    count: withCode.length,
    total: withCode.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0),
    exchange: withCode.filter((o) => o.after_sale === "exchange").length,
    refund: withCode.filter((o) => o.after_sale === "refund").length,
  };

  return (
    // на компьютере чек стоит справа с самого верха страницы: он и кнопки под ним видны без прокрутки
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start xl:gap-x-5">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 xl:col-start-1">
        <h1 className="font-display text-3xl font-medium sm:text-4xl">Чеки</h1>
        <button type="button" className="a-btn a-btn-gold" onClick={() => setScan(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" />
          </svg>
          Сканировать QR
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:col-start-1 xl:grid-cols-2 2xl:grid-cols-4">
        {[
          ["Чеков", String(stats.count)],
          ["На сумму", sum(stats.total)],
          ["Обменов", String(stats.exchange)],
          ["Возвратов", String(stats.refund)],
        ].map(([l, v]) => (
          <div key={l} className="a-panel min-w-0 px-4 py-4 sm:px-5">
            <p className="text-xs text-[var(--a-muted)]">{l}</p>
            <Big value={v} className="mt-1" />
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center xl:col-start-1 xl:flex-col xl:items-stretch 2xl:flex-row 2xl:items-center">
        <input
          className="a-input sm:max-w-md"
          type="search"
          placeholder="Номер чека, телефон или ссылка из QR"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(null);
          }}
          aria-label="Найти чек"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Обращения">
          {(
            [
              ["all", "Все"],
              ["exchange", "Обмены"],
              ["refund", "Возвраты"],
              ["none", "Без обращений"],
            ] as [Filter, string][]
          ).map(([f, l]) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className="a-tab rounded-full border border-[var(--a-line)] px-3 py-1.5 text-sm text-[var(--a-muted)] hover:text-[var(--a-text)]">
              {l}
            </button>
          ))}
        </div>
      </div>

      <aside ref={cardRef} className={`scroll-mt-24 xl:sticky xl:top-6 xl:col-start-2 xl:row-span-4 xl:row-start-1 xl:mb-0 ${paper || code ? "mb-4" : "max-xl:hidden"}`}>
        {paper ? (
          <ReceiptCard key={paper.c} paper={paper} order={current} onPatch={onPatch} onBack={sel != null && current?.id === sel ? () => toList(sel) : undefined} />
        ) : (
          <p className="a-panel px-5 py-8 text-center text-sm text-[var(--a-muted)]">
            {code ? `Чека ${code} нет в базе за последние 90 дней.` : "Выберите чек в списке, найдите по номеру или отсканируйте QR с чека покупателя."}
          </p>
        )}
      </aside>

      <div className="min-w-0 xl:col-start-1">
          {/* телефон: список карточками, без прокрутки вбок */}
          {list.length ? (
            <ul className="a-panel divide-y divide-[var(--a-line)] md:hidden">
              {list.map((o) => {
                const active = current?.id === o.id;
                return (
                  <li key={o.id} data-check={o.id}>
                    <button
                      type="button"
                      onClick={() => pick(o.id)}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left ${active ? "bg-[var(--a-raised)]/70" : "active:bg-[var(--a-raised)]/40"}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={`block font-mono text-[0.8rem] ${active ? "text-[var(--a-accent)]" : ""}`}>{o.code}</span>
                        <span className="mt-0.5 block truncate text-sm">{o.name}</span>
                        <span className="a-num block truncate text-xs text-[var(--a-muted)]">
                          {o.phone} · {when(o.created_at)}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="a-num whitespace-nowrap text-sm">{sum(o.total)}</span>
                        {o.after_sale ? (
                          <span className="a-chip" style={{ color: AFTER[o.after_sale].color, background: "color-mix(in srgb, currentColor 13%, transparent)" }}>
                            {AFTER[o.after_sale].label}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="a-panel px-4 py-8 text-center text-sm text-[var(--a-muted)] md:hidden">
              {withCode.length ? "Ничего не нашлось." : "Чеков пока нет: они появляются, когда покупатели оформляют заказ на сайте."}
            </p>
          )}
          <div className="a-panel relative hidden overflow-x-auto md:block">
            <table className="w-full min-w-[44rem] text-left text-sm xl:min-w-0">
              <thead className="text-xs text-[var(--a-muted)]">
                <tr className="border-b border-[var(--a-line)]">
                  <th className="px-4 py-3 font-medium">Чек</th>
                  <th className="px-4 py-3 font-medium">Покупатель</th>
                  {/* на ноутбуке рядом стоит чек, там получение уже написано */}
                  <th className="px-4 py-3 font-medium xl:max-[1500px]:hidden">Получение</th>
                  <th className="px-4 py-3 text-right font-medium">Сумма</th>
                  <th className="px-4 py-3 font-medium">Обращение</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--a-line)]">
                {list.map((o) => {
                  const active = current?.id === o.id;
                  return (
                    <tr key={o.id} data-check={o.id} onClick={() => pick(o.id)} className={`cursor-pointer hover:bg-[var(--a-raised)]/40 ${active ? "bg-[var(--a-raised)]/70" : ""}`}>
                      <td className="px-4 py-2.5">
                        <button type="button" className={`whitespace-nowrap font-mono text-[0.82rem] ${active ? "text-[var(--a-accent)]" : ""}`}>
                          {o.code}
                        </button>
                        <span className="block whitespace-nowrap text-xs text-[var(--a-muted)]">{when(o.created_at)}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="block whitespace-nowrap">{o.name}</span>
                        <span className="a-num block whitespace-nowrap text-xs text-[var(--a-muted)]">{o.phone}</span>
                      </td>
                      <td className="max-w-[12rem] truncate px-4 py-2.5 text-[var(--a-muted)] xl:max-[1500px]:hidden">{methodLabel(o.method)}{o.address ? `, ${o.address}` : ""}</td>
                      <td className="a-num whitespace-nowrap px-4 py-2.5 text-right">{sum(o.total)}</td>
                      <td className="px-4 py-2.5">
                        {o.after_sale ? (
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="a-chip" style={{ color: AFTER[o.after_sale].color, background: "color-mix(in srgb, currentColor 13%, transparent)" }}>
                              {AFTER[o.after_sale].label}
                            </span>
                            <StaffBadge name={o.after_sale_by} />
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--a-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {list.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--a-muted)]">
                {withCode.length ? "Ничего не нашлось." : "Чеков пока нет: они появляются, когда покупатели оформляют заказ на сайте."}
              </p>
            ) : null}
          </div>
      </div>

      {scan ? (
        <Scanner
          onClose={() => setScan(false)}
          onResult={(v) => {
            setScan(false);
            setQ(v);
            setSel(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** Мельче чек не делаем: на очень низком экране он прокручивается внутри своей рамки */
const MIN_SCALE = 0.62;

/** Бумажный чек, уменьшенный так, чтобы вместе с блоком под ним (below) помещался в высоту экрана */
function FitPaper({ below, children }: { below: React.RefObject<HTMLElement | null>; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; h: number; max?: number }>({ scale: 1, h: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current;
      const h = page.current?.offsetHeight ?? 0;
      if (!b || !h) return;
      if (!matchMedia("(min-width: 1280px)").matches) return setFit({ scale: 1, h });
      // верх колонки, пока страница не прокручена: и тогда кнопки не уходят за край
      const column = b.closest("aside")?.parentElement;
      const top = Math.min(160, Math.max(24, (column?.getBoundingClientRect().top ?? 0) + window.scrollY));
      const pad = b.offsetHeight - b.clientHeight + 24;
      const room = window.innerHeight - top - 24 - (below.current?.offsetHeight ?? 0) - 12 - pad;
      setFit({ h, scale: Math.min(1, Math.max(MIN_SCALE, room / h)), max: Math.max(180, room + pad) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (page.current) ro.observe(page.current);
    if (below.current) ro.observe(below.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [below]);

  return (
    <div ref={box} className="a-fit overflow-y-auto rounded-2xl bg-[#e9e4dc] p-3" style={{ maxHeight: fit.max }}>
      <div style={{ height: fit.h ? fit.h * fit.scale : undefined }}>
        <div ref={page} className="mx-auto w-full max-w-[21.5rem] origin-top" style={{ transform: fit.scale < 1 ? `scale(${fit.scale})` : undefined }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Чек + обмен/возврат */
function ReceiptCard({ paper, order, onPatch, onBack }: { paper: ReceiptData; order?: Order; onPatch: (id: number, patch: OrderPatch) => void; onBack?: () => void }) {
  const [note, setNote] = useState(order?.after_sale_note ?? "");
  const actions = useRef<HTMLDivElement>(null);
  const url = receiptUrl(paper);
  const mark = (after_sale: "exchange" | "refund" | null) => {
    if (!order) return;
    onPatch(order.id, after_sale ? { after_sale, after_sale_note: note.trim() || null, after_sale_at: new Date().toISOString() } : { after_sale: null, after_sale_note: null, after_sale_at: null });
  };
  return (
    <div className="grid items-start gap-3 md:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] xl:grid-cols-1">
      <FitPaper below={actions}>
        <ReceiptPaper r={paper} lang={paper.l} className="a-print !max-w-none text-[0.76rem]" />
      </FitPaper>
      <div ref={actions} className="a-panel space-y-3 p-4 text-sm">
        {order ? (
          <>
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {order.name} ·{" "}
                <a className="a-num underline underline-offset-4" href={`tel:${order.phone.replace(/[^\d+]/g, "")}`}>
                  {order.phone}
                </a>
              </span>
              {order.after_sale ? (
                <span className="a-chip" style={{ color: AFTER[order.after_sale].color, background: "color-mix(in srgb, currentColor 13%, transparent)" }}>
                  {AFTER[order.after_sale].label} · {when(order.after_sale_at ?? order.created_at)}
                </span>
              ) : null}
            </p>
            {order.after_sale_by ? (
              <p>
                <StaffBadge name={order.after_sale_by} action="оформила" />
              </p>
            ) : null}
            <label className="block">
              <span className="mb-1.5 block text-xs text-[var(--a-muted)]">Комментарий: что меняем или возвращаем, причина, сумма</span>
              <textarea rows={2} className="a-input min-h-16" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Например: поменяли оттенок 01 на 02" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="a-btn a-btn-gold" onClick={() => mark("exchange")}>
                Оформить обмен
              </button>
              <button type="button" className="a-btn a-btn-line" onClick={() => mark("refund")}>
                Оформить возврат
              </button>
              {order.after_sale ? (
                <button type="button" className="a-btn a-btn-quiet" onClick={() => mark(null)}>
                  Снять отметку
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-[var(--a-muted)]">Этого чека нет в базе: заказ мог быть оформлен до подключения базы. Данные выше взяты из самого QR-кода.</p>
        )}
        <div className="-ml-3 flex flex-wrap gap-1">
          {onBack ? (
            <button type="button" className="a-btn a-btn-quiet xl:hidden" onClick={onBack}>
              ↓ К списку
            </button>
          ) : null}
          <a className="a-btn a-btn-quiet" href={url} target="_blank" rel="noopener">
            Чек покупателя ↗
          </a>
          <button type="button" className="a-btn a-btn-quiet" onClick={() => window.print()}>
            Распечатать
          </button>
        </div>
      </div>
    </div>
  );
}

/** Сканер QR камерой (Chrome/Android, Safari 17+); иначе — подсказка ввести номер */
function Scanner({ onClose, onResult }: { onClose: () => void; onResult: (v: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  const done = useRef(onResult);
  useEffect(() => {
    done.current = onResult;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stop = false;
    type Detector = { detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!BD) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- браузер без сканера: сразу подсказка
      setErr("Этот браузер не умеет читать QR камерой. Откройте админку в Chrome на телефоне или отсканируйте QR обычной камерой и вставьте ссылку в поиск.");
      return;
    }
    const detector = new BD({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        stream = s;
        if (stop || !video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        const tick = async () => {
          if (stop || !video.current) return;
          try {
            const codes = await detector.detect(video.current);
            if (codes[0]?.rawValue) return done.current(codes[0].rawValue);
          } catch {
            /* кадр не готов */
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => setErr("Нет доступа к камере. Разрешите камеру в настройках браузера или вставьте ссылку из QR в поиск."));
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Сканер QR" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div className="a-panel w-full max-w-sm p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-lg">Наведите камеру на QR чека</p>
          <button type="button" className="a-btn a-btn-quiet" onClick={onClose}>
            Закрыть
          </button>
        </div>
        {err ? (
          <p className="text-sm text-[var(--a-muted)]">{err}</p>
        ) : (
          <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
            <video ref={video} className="size-full object-cover" muted playsInline />
            <span aria-hidden className="absolute inset-[18%] rounded-2xl border-2 border-[var(--a-accent)]" />
          </div>
        )}
      </div>
    </div>
  );
}
