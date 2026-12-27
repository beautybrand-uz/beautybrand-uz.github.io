"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OrderReceipt } from "./order-receipt";
import { newReceiptCode, saveReceipt, type ReceiptData } from "@/lib/receipt";
import { lineProduct, useCart } from "./cart";
import { getDict, type Locale } from "@/lib/i18n";
import { formatPrice, telegramLink } from "@/lib/site";
import { readLocal, writeLocal } from "@/lib/local-db";
import { useSite } from "@/lib/site-data";
import { rest, supabaseEnabled } from "@/lib/supabase";
import { productHref } from "@/lib/extra-products";
import { Lines } from "./lines";

type Method = string; // id магазина или "delivery"

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const T = {
  ru: { delivery: "Доставка", city: "по Ташкенту", map: "На карте", addComment: "Добавить комментарий", comment: "Комментарий" },
  uz: { delivery: "Yetkazish", city: "Toshkent bo‘ylab", map: "Xaritada", addComment: "Izoh qo‘shish", comment: "Izoh" },
} as const;

export function CartDrawer({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  const x = T[lang];
  const { stores, manager } = useSite();
  const { lines, count, total, open, setOpen, setQty, clear } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [method, setMethod] = useState<Method>("c5");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  const [withComment, setWithComment] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  // чек последнего заказа: печатается принтером, QR — для обмена и возврата
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  // Escape закрывает, фокус уходит в панель, прокрутка страницы блокируется
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) setSent(false);
  }, [open]);

  function buildMessage(code?: string) {
    const rows = lines
      .map((l, i) => {
        const info = lineProduct(l);
        if (!info) return null;
        const { product, price } = info;
        const v = l.variant ? ` (${l.variant})` : "";
        return `${i + 1}. ${product.brand} — ${product.name}${v} × ${l.qty} = ${formatPrice(price * l.qty, t.currency)}`;
      })
      .filter(Boolean);
    const store = stores.find((s) => s.id === method);
    const how = store
      ? `${t.cart.msgPickup}: ${store.address[lang]}`
      : `${t.cart.msgDelivery}: ${address.trim()}`;
    return [
      t.cart.msgHello,
      code ? `${lang === "ru" ? "Номер чека" : "Chek raqami"}: ${code}` : null,
      "",
      ...rows,
      "",
      `${t.cart.msgTotal}: ${formatPrice(total, t.currency)}`,
      "",
      `${t.cart.msgName}: ${name.trim()}`,
      `${t.cart.msgPhone}: ${phone.trim()}`,
      how,
      comment.trim() ? `${t.cart.msgComment}: ${comment.trim()}` : null,
    ]
      .filter((r) => r !== null)
      .join("\n");
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = t.cart.errName;
    if (phone.replace(/\D/g, "").length < 9) e.phone = t.cart.errPhone;
    if (method === "delivery" && !address.trim()) e.address = t.cart.errAddress;
    setErrors(e);
    // кнопка закреплена внизу, поле может быть за краем: показываем первое незаполненное
    const first = Object.keys(e)[0];
    if (first) document.getElementById(`c-${first}`)?.focus();
    return !first;
  }

  /** Копия заказа в базу для админки. Telegram остаётся основным каналом, поэтому ошибка здесь не мешает заказу. */
  function saveOrder(code: string) {
    const items = lines
      .map((l) => {
        const info = lineProduct(l);
        return info
          ? { slug: l.slug, name: `${info.product.brand} ${info.product.name}`, variant: l.variant ?? null, qty: l.qty, price: info.price }
          : null;
      })
      .filter((x) => x !== null);
    const order = {
      name: name.trim(),
      phone: phone.trim(),
      method,
      address: method === "delivery" ? address.trim() : null,
      comment: comment.trim() || null,
      items,
      total,
      lang,
      code,
    };
    if (supabaseEnabled) rest("orders", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(order) }).catch(() => {});
    else
      // копия сайта без базы: заказ увидит админка в этом же браузере
      try {
        const now = new Date();
        writeLocal({ orders: [{ ...order, id: Math.floor(now.getTime() / 1000), created_at: now.toISOString(), status: "new" as const, note: null }, ...readLocal().orders] });
      } catch {
        /* нет места */
      }
  }

  function send() {
    if (!validate()) return;
    const code = newReceiptCode();
    window.open(telegramLink(manager, buildMessage(code)), "_blank", "noopener");
    saveOrder(code);
    const r: ReceiptData = {
      c: code,
      d: new Date().toISOString(),
      m: method,
      i: lines.flatMap((l) => {
        const info = lineProduct(l);
        return info ? [[l.slug, l.variant ?? null, l.qty, info.price] as [string, string | null, number, number]] : [];
      }),
      t: total,
      l: lang,
    };
    saveReceipt(r);
    setSent(true);
    setReceipt(r);
  }

  async function copy() {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* буфер недоступен */
    }
  }

  const store = stores.find((s) => s.id === method);

  return (
    <>
    {receipt ? <OrderReceipt receipt={receipt} lang={lang} onClose={() => setReceipt(null)} /> : null}
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`drawer-backdrop absolute inset-0 bg-ink/40 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.cart.title}
        tabIndex={-1}
        inert={!open}
        className={`drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-paper outline-none ${
          open ? "translate-x-0 shadow-2xl" : "translate-x-full"
        }`}
      >
        <div className="cart-head">
          <h2 className="font-display text-[1.7rem] leading-none">{t.cart.title}</h2>
          {count ? <p className="mb-px ml-3 mr-auto self-end text-sm text-ink/75">{t.catalog.found(count)}</p> : null}
          <button type="button" onClick={() => setOpen(false)} className="icon-btn ml-auto !border-transparent !bg-paper/80 hover:!bg-paper" aria-label={t.cart.close}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {lines.length === 0 ? (
          <>
            <CartScene file="ysl-blush" w={511} h={572} />
            <div className="flex flex-1 flex-col items-center gap-6 px-8 pt-8 text-center">
              <p className="text-lg"><Lines text={t.cart.empty} /></p>
              <Link href={`/${lang}/catalog`} onClick={() => setOpen(false)} className="btn btn-primary">
                {t.cart.emptyAction}
              </Link>
            </div>
          </>
        ) : sent ? (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-10">
            <span className="grid size-14 place-items-center rounded-full bg-rose-deep text-paper">
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
                <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <p className="font-display text-2xl">{t.cart.sentTitle}</p>
            <p className="text-cocoa"><Lines text={t.cart.sentText} /></p>
            <div className="mt-2 flex flex-col gap-2.5">
              <button type="button" onClick={copy} className="btn btn-ghost">
                {copied ? t.cart.copied : t.cart.copy}
              </button>
              <button
                type="button"
                onClick={() => {
                  clear();
                  setOpen(false);
                }}
                className="btn btn-primary"
              >
                {t.cart.clear}
              </button>
              <button type="button" onClick={() => setSent(false)} className="py-2 text-sm text-cocoa underline underline-offset-4">
                {t.cart.keep}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="cart-scroll">
              <div className="cart-wall">
                <ul className="cart-goods">
                  {lines.map((l) => {
                    const info = lineProduct(l);
                    if (!info) return null;
                    const { product, price } = info;
                    return (
                      <li key={`${l.slug}|${l.variant ?? ""}`} className="flex gap-4 p-3">
                        <Link
                          href={productHref(lang, product)}
                          onClick={() => setOpen(false)}
                          className="relative aspect-[4/5] w-[5.25rem] shrink-0 self-start overflow-hidden rounded-xl bg-well"
                        >
                          {product.images[0] ? <Image src={product.images[0]} alt="" fill sizes="96px" className="object-cover" /> : null}
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1 pt-1">
                              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa">{product.brand}</p>
                              <p className="mt-0.5 text-[0.95rem] font-medium leading-snug">
                                {product.name}
                                {l.variant ? <span className="text-cocoa">, {l.variant}</span> : null}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQty(l.slug, l.variant, 0)}
                              aria-label={`${t.cart.remove}: ${product.brand} ${product.name}`}
                              title={t.cart.remove}
                              className="-mr-1 grid size-9 shrink-0 place-items-center rounded-full text-cocoa transition-colors hover:bg-well hover:text-rose-deep"
                            >
                              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />
                              </svg>
                            </button>
                          </div>
                          <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
                            <div className="flex items-center rounded-full bg-well p-0.5">
                              <button type="button" className="cart-step" onClick={() => setQty(l.slug, l.variant, l.qty - 1)} aria-label={l.qty === 1 ? t.cart.remove : t.cart.less}>
                                −
                              </button>
                              <span className="w-7 text-center text-sm font-semibold tabular-nums">{l.qty}</span>
                              <button type="button" className="cart-step" onClick={() => setQty(l.slug, l.variant, l.qty + 1)} aria-label={t.cart.more}>
                                +
                              </button>
                            </div>
                            <p className="pr-1 text-right leading-tight tabular-nums">
                              {l.qty > 1 ? (
                                <span className="block text-xs text-cocoa">
                                  {l.qty} × {formatPrice(price, "").trim()}
                                </span>
                              ) : null}
                              <span className="font-semibold text-rose-deep">{formatPrice(price * l.qty, t.currency)}</span>
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <form
                id="cart-form"
                className="space-y-5 px-5 pb-6 pt-6"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <p className="font-display text-xl">{t.cart.form}</p>
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
                  <Field label={t.cart.name} error={errors.name} id="c-name">
                    <input id="c-name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
                  </Field>
                  <Field label={t.cart.phone} error={errors.phone} id="c-phone">
                    <input
                      id="c-phone"
                      className="field"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder={t.cart.phoneHint}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      aria-invalid={!!errors.phone}
                    />
                  </Field>
                </div>

                <fieldset>
                  <legend className="mb-2 text-sm font-medium">{t.cart.method}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ...stores.map((s) => ({ id: s.id, title: s.name[lang], sub: s.hours.join("–"), full: t.cart.pickupAt(s.address[lang]) })),
                      { id: "delivery", title: x.delivery, sub: x.city, full: t.cart.delivery },
                    ].map((o) => (
                      <label key={o.id} className="cart-way">
                        <input type="radio" name="method" value={o.id} checked={method === o.id} onChange={() => setMethod(o.id)} aria-label={o.full} className="sr-only" />
                        <span className="text-[1.05rem] font-medium leading-tight">{o.title}</span>
                        <span className="cart-way-sub">{o.sub}</span>
                      </label>
                    ))}
                  </div>
                  {store ? (
                    <p className="mt-3 flex items-start gap-2 text-sm leading-snug">
                      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7" className="mt-px shrink-0 text-rose-deep">
                        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" strokeLinejoin="round" />
                        <circle cx="12" cy="10" r="2.2" />
                      </svg>
                      <span className="flex-1">{t.cart.pickupAt(store.address[lang])}</span>
                      <a href={store.map} target="_blank" rel="noopener" className="shrink-0 text-cocoa underline underline-offset-4 hover:text-ink">
                        {x.map}
                      </a>
                    </p>
                  ) : (
                    <div className="mt-4">
                      <Field label={t.cart.address} error={errors.address} id="c-address">
                        <input
                          id="c-address"
                          className="field"
                          autoComplete="street-address"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          aria-invalid={!!errors.address}
                        />
                      </Field>
                    </div>
                  )}
                </fieldset>

                {withComment || comment ? (
                  <Field label={x.comment} id="c-comment">
                    <textarea id="c-comment" className="field min-h-20 resize-y" autoFocus={withComment} value={comment} onChange={(e) => setComment(e.target.value)} />
                  </Field>
                ) : (
                  <button type="button" onClick={() => setWithComment(true)} className="flex items-center gap-2 py-1 text-sm font-medium text-rose-deep hover:text-ink">
                    <span aria-hidden className="grid size-6 place-items-center rounded-full border border-current text-base leading-none">+</span>
                    {x.addComment}
                  </button>
                )}

                <div className="border-t border-line pt-4">
                  <p className="text-[0.82rem] leading-relaxed text-cocoa"><Lines text={t.cart.note} /></p>
                  <button type="button" onClick={copy} className="mt-2 py-1 text-sm text-cocoa underline underline-offset-4 hover:text-ink">
                    {copied ? t.cart.copied : t.cart.copy}
                  </button>
                </div>
              </form>
            </div>

            {/* сумма и кнопка всегда на виду */}
            <div className="cart-foot">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-cocoa">{t.cart.total}</span>
                <span className="text-[1.6rem] font-semibold leading-none tracking-[-0.02em] tabular-nums" aria-live="polite">
                  {formatPrice(total, t.currency)}
                </span>
              </p>
              <button type="submit" form="cart-form" className="btn mt-3.5 w-full bg-rose-deep text-paper hover:bg-ink">
                <TelegramIcon />
                {t.cart.send}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
    </>
  );
}

/** Товар на столике у розовой стены — как на первом экране */
function CartScene({ file, w, h }: { file: string; w: number; h: number }) {
  return (
    <div className="cart-scene">
      {/* eslint-disable-next-line @next/next/no-img-element -- вырезанный предмет, размер задаёт CSS */}
      <img src={`${BASE}/brand/vanity/${file}.webp`} alt="" width={w} height={h} loading="lazy" />
    </div>
  );
}

function Field({ label, error, id, children }: { label: string; error?: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs text-rose" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TelegramIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M21.4 4.2 2.9 11.3c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.5ZM9.7 14.3l-.4 4-1.5-4.8L18.4 7l-8.7 7.3Z" />
    </svg>
  );
}
