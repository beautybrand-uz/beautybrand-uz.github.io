"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart";
import { TelegramIcon } from "./cart-drawer";
import { Heart } from "./heart";
import type { ProductWithImages, Variant } from "@/data/products";
import { useLiveProduct } from "@/lib/extra-products";
import { recent } from "@/lib/saved";
import { track } from "@/lib/track";
import { getDict, type Locale } from "@/lib/i18n";
import { askPrice, soldOutLabel } from "@/lib/price";
import { formatPrice, telegramLink } from "@/lib/site";
import { useSite } from "@/lib/site-data";
import { Lines } from "./lines";

type Slide = { kind: "image"; src: string } | { kind: "video"; src: string; poster: string };

export function Gallery({ images: base, video, alt, slug }: { images: string[]; video?: string; alt: string; slug?: string }) {
  // фото из правки в админке, если она есть
  const live = useLiveProduct(slug ?? "");
  const images = slug && live ? live.images : base;
  const slides: Slide[] = [
    ...images.map((src) => ({ kind: "image" as const, src })),
    ...(video ? [{ kind: "video" as const, src: video, poster: images[0] ?? "" }] : []),
  ];
  const [active, setActive] = useState(0);
  const current = slides[active];
  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-well">
        {current?.kind === "image" ? (
          <Image src={current.src} alt={alt} fill priority sizes="(min-width: 1280px) 27rem, (min-width: 768px) 21rem, 90vw" className="object-cover" />
        ) : current?.kind === "video" ? (
          <video
            key={current.src}
            src={current.src}
            poster={current.poster}
            className="absolute inset-0 size-full bg-paper object-contain"
            controls
            autoPlay
            muted
            playsInline
          />
        ) : null}
      </div>
      {slides.length > 1 ? (
        <div className="mt-2.5 flex gap-2">
          {slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={s.kind === "video" ? `${alt}, видео` : `${alt}, ${i + 1}`}
              aria-current={i === active ? "true" : undefined}
              className={`relative size-12 overflow-hidden rounded-lg bg-well ring-offset-2 ring-offset-paper transition ${
                i === active ? "ring-2 ring-ink" : "opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={s.kind === "video" ? s.poster : s.src} alt="" fill sizes="64px" className="object-cover" />
              {s.kind === "video" ? (
                <span className="absolute inset-0 grid place-items-center bg-ink/35 text-paper">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                  </svg>
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const GONE = {
  ru: { title: "Этого товара сейчас нет в продаже", text: "Напишите менеджеру, он подберёт похожий." },
  uz: { title: "Bu mahsulot hozir sotuvda yo‘q", text: "Menejerga yozing, u o‘xshashini tanlab beradi." },
} as const;

export function BuyBox({ slug, lang }: { slug: string; lang: Locale }) {
  const p = useLiveProduct(slug);
  // товар скрыли в админке, а страница осталась в поиске или в закладках
  return p ? <BuyActions p={p} slug={slug} lang={lang} /> : <GoneNote lang={lang} />;
}

function GoneNote({ lang }: { lang: Locale }) {
  const { manager } = useSite();
  return (
    <div className="mt-7 rounded-2xl bg-well p-5">
      <p className="font-medium">{GONE[lang].title}</p>
      <p className="mt-1 text-sm text-cocoa">{GONE[lang].text}</p>
      <a href={telegramLink(manager)} target="_blank" rel="noopener" className="btn btn-primary mt-4">
        <TelegramIcon />
        {getDict(lang).product.ask}
      </a>
    </div>
  );
}

function BuyActions({ p, slug, lang }: { p: ProductWithImages; slug: string; lang: Locale }) {
  const t = getDict(lang);
  const { manager } = useSite();
  const { add, setOpen } = useCart();
  useEffect(() => {
    track("view", slug);
    recent.push(slug, 12);
  }, [slug]);
  // на телефоне, когда кнопка «В корзину» ушла за край экрана, цена и кнопка — внизу
  const actions = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const el = actions.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting), { rootMargin: "0px 0px -16px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // флаконы под заказ (цена в $) заказываются через Telegram, а не через корзину
  const isUsd = !!p.usd;
  const options: Variant[] | undefined = p.variants ?? p.usd?.map((u) => ({ label: u.label, price: u.usd }));
  const [picked, setVariant] = useState<string>();
  const [added, setAdded] = useState(false);
  // пока покупатель не выбрал сам — первый вариант, который есть в наличии
  const option = options?.find((v) => v.label === picked) ?? options?.find((v) => !v.off) ?? options?.[0];
  const variant = option?.label;
  const price = option?.price ?? p.price;
  const oldPrice = option ? (option.old ?? (options!.length === 1 ? p.oldPrice : undefined)) : p.oldPrice;
  const none = !!p.soldOut || !!option?.off;
  const priceText = isUsd ? `${price} $` : price ? formatPrice(price, t.currency) : askPrice[lang];
  // без цены заказать нельзя — можно спросить у менеджера
  const byOrder = isUsd || !price || none;
  const fullName = `${p.brand} ${p.name}${variant ? ` (${variant})` : ""}`;

  return (
    <div>
      {options ? (
        <fieldset className="mt-7">
          <legend className="mb-2.5 text-sm font-medium">{t.product.variant}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((v) => (
              <label
                key={v.label}
                className={`cursor-pointer rounded-full border px-4 py-2.5 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-rose ${
                  variant === v.label ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-cocoa"
                }`}
              >
                <input
                  type="radio"
                  name="variant"
                  className="sr-only"
                  checked={variant === v.label}
                  onChange={() => {
                    setVariant(v.label);
                    setAdded(false);
                  }}
                />
                <span className={v.off ? "line-through decoration-1 opacity-60" : ""}>{v.label}</span>
                {v.off ? <span className="sr-only">, {soldOutLabel[lang]}</span> : null}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="mt-7 flex items-end gap-3">
        <span className="tag tag-lg">{priceText}</span>
        {oldPrice && oldPrice > price ? <s className="pb-1 text-sm text-cocoa">{formatPrice(oldPrice, t.currency)}</s> : null}
        {none ? <span className="self-center rounded-full bg-ink px-3 py-1 text-sm font-medium text-paper">{soldOutLabel[lang]}</span> : null}
      </div>

      {p.bottle ? (
        <p className="mt-4 text-sm text-cocoa">
          {t.product.bottle}: {p.bottle}
        </p>
      ) : null}

      <div ref={actions} className="mt-7 flex flex-col gap-2.5 sm:flex-row">
        {byOrder ? (
          <a
            href={telegramLink(manager, isUsd && !none ? t.product.orderText(fullName, priceText) : t.product.askText(fullName))}
            target="_blank"
            rel="noopener"
            className="btn btn-primary flex-1"
          >
            <TelegramIcon />
            {isUsd && !none ? t.product.order : t.product.ask}
          </a>
        ) : added ? (
          <button type="button" className="btn btn-primary flex-1 bg-rose" onClick={() => setOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {t.product.added}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={() => {
              add(p.slug, variant);
              setAdded(true);
            }}
          >
            {t.product.add}
          </button>
        )}
        {byOrder ? null : (
        <a
          href={telegramLink(manager, t.product.askText(fullName))}
          target="_blank"
          rel="noopener"
          className="btn btn-ghost flex-1"
        >
          <TelegramIcon />
          {t.product.ask}
        </a>
        )}
      </div>

      <div inert={!bar} data-on={bar ? "" : undefined} className="buy-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <div className="shell flex h-[4.5rem] items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate text-xs text-cocoa">
              {p.name}
              {variant ? `, ${variant}` : ""}
            </span>
            <span className="block text-lg font-semibold leading-tight text-rose-deep">{priceText}</span>
          </span>
          {byOrder ? (
            <a href={telegramLink(manager, isUsd && !none ? t.product.orderText(fullName, priceText) : t.product.askText(fullName))} target="_blank" rel="noopener" className="btn btn-primary px-5">
              {isUsd && !none ? t.product.order : t.product.ask}
            </a>
          ) : (
            <button
              type="button"
              className={`btn btn-primary px-6 ${added ? "bg-rose" : ""}`}
              onClick={() => {
                if (added) return setOpen(true);
                add(p.slug, variant);
                setAdded(true);
              }}
            >
              {added ? t.product.added : t.product.add}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const SHARE = { ru: ["Поделиться", "Ссылка скопирована"], uz: ["Ulashish", "Havola nusxalandi"] } as const;

/** Сердце и «Поделиться»: на телефоне — системное окно, на компьютере — ссылка в буфер */
export function ProductActions({ slug, name, lang }: { slug: string; name: string; lang: Locale }) {
  const [copied, setCopied] = useState(false);
  const [label, done] = SHARE[lang];
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: name, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* окно закрыли или буфер недоступен */
    }
  }
  return (
    <div className="flex items-center gap-1.5">
      <span role="status" className={`text-xs text-cocoa transition-opacity ${copied ? "opacity-100" : "opacity-0"}`}>
        {copied ? done : ""}
      </span>
      <button type="button" onClick={share} aria-label={label} title={label} className="icon-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
        </svg>
      </button>
      <Heart slug={slug} name={name} lang={lang} className="!border-line" />
    </div>
  );
}

/** Название или описание товара с учётом правок из админки (до загрузки — текст из каталога) */
export function LiveText({ slug, field, lang, fallback }: { slug: string; field: "name" | "description"; lang: Locale; fallback: string }) {
  const p = useLiveProduct(slug);
  if (field === "name") return <>{p?.name ?? fallback}</>;
  return <Lines text={p?.description[lang] ?? fallback} />;
}
