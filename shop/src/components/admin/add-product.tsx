"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ALL_CATEGORIES, type Category, type Variant } from "@/data/products";
import type { ShopProductRow } from "@/lib/extra-products";
import { dominantColor } from "@/lib/photo-color";
import { CATEGORY_RU, change, errorText, productUrl, slugify, sum, type Api, type Item } from "./data";
import { compressImage } from "./image";
import { StaffBadge } from "./staff";

const MAX_PHOTOS = 6;

/** Главный цвет товара: по нему сайт красит таблетку на витрине. Записываем в имя файла */
async function mainColor(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const N = 48;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; // у PNG без фона
  ctx.fillRect(0, 0, N, N);
  ctx.drawImage(bmp, 0, 0, N, N);
  return dominantColor(ctx.getImageData(0, 0, N, N).data, N, N);
}

type Photo = { file?: File; url: string };
/** Вариант в форме: числа строкой, пока их набирают */
type Row = { label: string; price: string; old: string; off: boolean };
type UsdRow = { label: string; price: string };

const num = (s: string) => Number(String(s).replace(/[^\d]/g, "")) || 0;
/** 715000 → «715 000»: длинные цены легче проверить глазами */
const spaced = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d ? Number(d).toLocaleString("ru-RU") : "";
};

function Step({ n, title, hint, children }: { n: number; title: string; hint: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="a-panel p-5 sm:p-6">
      <div className="flex gap-4 max-sm:block">
        <span className="a-num grid size-8 shrink-0 place-items-center rounded-full bg-[var(--a-soft)] text-sm font-semibold text-[var(--a-accent)] max-sm:mb-3">{n}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl">{title}</h2>
          <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-[var(--a-muted)]">{hint}</p>
          <div className="mt-5 space-y-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Field({ label, hint, error, children, id }: { label: string; hint?: React.ReactNode; error?: string; children: React.ReactNode; id: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs text-[var(--a-rose)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-[var(--a-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Форма товара. edit — правка (товар каталога или добавленный в админке), copy — новый товар по образцу:
 * всё, кроме фото, уже заполнено. Без них — пустая форма.
 */
export function AddProduct({ api, items, onSaved, edit, copy, onDone }: { api: Api; items: Item[]; onSaved: () => void; edit?: Item; copy?: Item; onDone?: () => void }) {
  const e0 = edit ?? copy;
  const [brand, setBrand] = useState(e0?.brand ?? "");
  const [name, setName] = useState(e0?.name ?? "");
  const [category, setCategory] = useState<Category>(e0?.category ?? "makeup");
  const [mode, setMode] = useState<"sum" | "usd">(e0?.usd?.length ? "usd" : "sum");
  const [price, setPrice] = useState(e0 && !e0.usd?.length && e0.price ? spaced(String(e0.price)) : "");
  const [oldPrice, setOldPrice] = useState(e0?.oldPrice ? spaced(String(e0.oldPrice)) : "");
  const [variants, setVariants] = useState<Row[]>(
    e0?.variants?.map((v) => ({ label: v.label, price: spaced(String(v.price)), old: v.old ? spaced(String(v.old)) : "", off: !!v.off })) ?? [],
  );
  const [usd, setUsd] = useState<UsdRow[]>(e0?.usd?.length ? e0.usd.map((u) => ({ label: u.label, price: String(u.usd) })) : [{ label: "Набор", price: "" }]);
  const [bottle, setBottle] = useState(e0?.bottle ?? "");
  const [soldOut, setSoldOut] = useState(!!edit?.soldOut);
  const [descRu, setDescRu] = useState(e0?.description.ru ?? "");
  const [descUz, setDescUz] = useState(e0 && e0.description.uz !== e0.description.ru ? e0.description.uz : "");
  const [photos, setPhotos] = useState<Photo[]>(edit?.images.map((url) => ({ url })) ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [part, setPart] = useState(0);
  const [saved, setSaved] = useState("");

  const slug = edit ? edit.slug : slugify(`${brand} ${name}`);
  const twin = edit ? undefined : items.find((p) => p.slug === slug);
  const brands = useMemo(() => [...new Set(items.map((p) => p.brand))].sort((a, b) => a.localeCompare(b)), [items]);
  // парфюм продаёт Maison De Mari: раздел оставляем только товару, который в нём уже лежит
  const categories = ALL_CATEGORIES.filter((c) => c !== "fragrance" || e0?.category === "fragrance");
  const mine = useMemo(() => items.filter((p) => !p.inCatalog && !p.row?.deleted_at && !p.row?.gone).slice(0, 8), [items]);

  // превью новых фото — ссылки на файлы в памяти; освобождаем их, когда форму закрыли
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const main = num(price);
  const rows = variants.filter((v) => v.label.trim());
  /** варианты для базы: пустая цена — как основная, старая цена — только если она больше новой */
  const ready: Variant[] = rows.map((v) => {
    const p = num(v.price) || main;
    const old = num(v.old) || (!num(v.price) || num(v.price) === main ? num(oldPrice) : 0);
    return { label: v.label.trim(), price: p, ...(old > p ? { old } : {}), ...(v.off ? { off: true } : {}) };
  });
  // цена на карточке — самый дешёвый вариант из тех, что есть
  const inStock = ready.some((v) => !v.off) ? ready.filter((v) => !v.off) : ready;
  const low = inStock.reduce<Variant | undefined>((a, b) => (a && a.price <= b.price ? a : b), undefined);
  const cardPrice = low?.price ?? main;
  const cardOld = low ? (low.old ?? 0) : num(oldPrice);
  const shownPrice = (() => {
    if (mode === "usd") {
      const list = usd.map((u) => num(u.price)).filter(Boolean);
      return list.length ? `${list.length > 1 ? "от " : ""}${Math.min(...list)} $` : "цена в $";
    }
    if (!cardPrice) return "Цена";
    return `${new Set(ready.map((v) => v.price)).size > 1 ? "от " : ""}${sum(cardPrice)}`;
  })();

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, MAX_PHOTOS - photos.length);
    const next = list.map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current.push(...next.map((p) => p.url));
    setPhotos((p) => [...p, ...next]);
  }
  const movePhoto = (i: number, d: -1 | 1) =>
    setPhotos((p) => {
      const n = [...p];
      const j = i + d;
      if (j < 0 || j >= n.length) return p;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  function validate() {
    const e: Record<string, string> = {};
    if (!brand.trim()) e.brand = "Укажите бренд, например «Dior».";
    if (!name.trim()) e.name = "Укажите название товара.";
    else if (!slug) e.name = "В названии нужна хотя бы одна буква или цифра.";
    if (twin) e.name = twin.row?.deleted_at ? "Такой товар лежит в архиве. Верните его оттуда или измените название." : "Такой товар уже есть. Добавьте в название оттенок или объём.";
    if (mode === "sum") {
      if (ready.length ? ready.some((v) => !v.price) : !main) e.price = ready.length ? "Укажите цену: она подставится вариантам без своей цены." : "Укажите цену в сумах.";
      if (num(oldPrice) && num(oldPrice) <= main) e.oldPrice = "Старая цена должна быть больше новой.";
      const labels = ready.map((v) => v.label.toLowerCase());
      if (new Set(labels).size !== labels.length) e.variants = "Два варианта называются одинаково. Дайте им разные названия.";
      if (variants.some((v) => !v.label.trim() && num(v.price))) e.variants = "У варианта есть цена, но нет названия.";
      if (rows.some((v) => num(v.old) && num(v.old) <= (num(v.price) || main))) e.variants = "Старая цена варианта должна быть больше новой.";
    } else if (!usd.some((u) => u.label.trim() && num(u.price))) e.usd = "Укажите хотя бы один вариант и цену в долларах.";
    if (!descRu.trim()) e.descRu = "Напишите описание хотя бы на русском.";
    if (!photos.length) e.photos = "Добавьте хотя бы одно фото.";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function save(publish = true) {
    setMessage("");
    setSaved("");
    if (!validate()) {
      setState("error");
      setMessage("Исправьте поля, отмеченные выше.");
      return;
    }
    setState("saving");
    setPart(0);
    const title = `«${brand.trim()} ${name.trim()}»`;
    try {
      const fresh = photos.filter((p) => p.file).length;
      const images: string[] = [];
      let sent = 0;
      for (const [i, p] of photos.entries()) {
        if (!p.file) {
          images.push(p.url);
          continue;
        }
        const [small, color] = await Promise.all([compressImage(p.file, 1400), mainColor(p.file)]);
        images.push(await api.upload(small, slug, (x) => setPart((sent + x) / fresh), `${Date.now()}-${i}-${color}`));
        sent += 1;
      }
      const patch = {
        brand: brand.trim(),
        name: name.trim(),
        category,
        price: mode === "usd" ? 0 : cardPrice,
        old_price: mode === "sum" && cardOld > cardPrice ? cardOld : null,
        variants: mode === "sum" && ready.length ? ready : null,
        usd: mode === "usd" ? usd.filter((u) => u.label.trim() && num(u.price)).map((u) => ({ label: u.label.trim(), usd: num(u.price) })) : null,
        bottle: mode === "sum" && bottle.trim() ? bottle.trim().slice(0, 120) : null,
        description_ru: descRu.trim(),
        description_uz: descUz.trim(),
        images,
        sold_out: soldOut,
      };
      if (edit) {
        await api.saveProducts([change(edit, patch)]);
        // убранные из товара фото больше нигде не нужны
        void api.removeFiles(edit.images.filter((u) => !images.includes(u)));
        setPhotos(images.map((url) => ({ url })));
        setMessage(`Изменения в ${title} сохранены${edit.hidden ? ". Товар скрыт, на сайте его пока нет." : " и уже видны на сайте."}`);
      } else {
        await api.saveProducts([{ slug, patch: {}, base: { slug, boutique: false, published: publish, ...patch } as ShopProductRow }]);
        setMessage(publish ? `Товар ${title} добавлен и уже виден на сайте.` : `Товар ${title} сохранён скрытым. Показать его можно в разделе «Товары».`);
        if (publish) setSaved(slug);
        setName("");
        setPrice("");
        setOldPrice("");
        setVariants([]);
        setBottle("");
        setDescRu("");
        setDescUz("");
        setPhotos([]);
        setSoldOut(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setErrors({});
      setState("saved");
      onSaved();
    } catch (e) {
      setState("error");
      setMessage(errorText(e, "Товар не сохранился."));
    }
  }

  async function reset() {
    if (!edit || !confirm(`Вернуть «${edit.brand} ${edit.name}» как в каталоге?\n\nВсе ваши правки этого товара пропадут.`)) return;
    setState("saving");
    try {
      await api.deleteProduct(edit.slug);
      onSaved();
      onDone?.();
    } catch (e) {
      setState("error");
      setMessage(errorText(e, "Не удалось вернуть исходный вид."));
    }
  }

  const setRow = (i: number, p: Partial<Row>) => setVariants(variants.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const note = message ? (
    <p
      className="rounded-xl px-4 py-3 text-sm"
      style={{ color: state === "saved" ? "var(--a-green)" : "var(--a-rose)", background: "color-mix(in srgb, currentColor 10%, transparent)" }}
      role="status"
    >
      {message}
      {saved ? (
        <a href={productUrl(saved)} target="_blank" rel="noopener" className="ml-2 font-semibold underline underline-offset-4">
          Открыть на сайте
        </a>
      ) : null}
    </p>
  ) : null;

  return (
    <>
      <div className="mb-6">
        {onDone ? (
          <button type="button" onClick={onDone} className="a-btn a-btn-quiet -ml-3 mb-2">
            ← К товарам
          </button>
        ) : null}
        <h1 className="font-display text-3xl font-medium sm:text-4xl">{edit ? "Редактировать товар" : copy ? "Новый товар по образцу" : "Добавить товар"}</h1>
        <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[var(--a-muted)]">
          {edit
            ? edit.inCatalog
              ? "Правки сразу появятся на сайте: на карточке, на странице товара и в корзине. Вернуть всё как было можно кнопкой внизу."
              : "Этот товар добавлен через админку. Измените что нужно и сохраните, сайт обновится сразу."
            : copy
              ? "Всё, кроме фото, уже заполнено. Поменяйте название, добавьте фото и опубликуйте."
              : "Заполните пять шагов. Рядом видно, как карточка будет выглядеть на сайте. После публикации товар сразу появится в каталоге, в своём разделе и в поиске."}
        </p>
      </div>
      {state === "saved" && !edit ? <div className="mb-4">{note}</div> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          className="min-w-0 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Step n={1} title="Основное" hint="Бренд и название пишите латиницей, как на упаковке. Если оттенок или объём один, добавьте его в название: «Glow Stick 012 Rosewood».">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ap-brand" label="Бренд" hint="Начните вводить, и появятся бренды, которые уже есть на сайте." error={errors.brand}>
                <input id="ap-brand" className="a-input" list="ap-brands" value={brand} maxLength={60} onChange={(e) => setBrand(e.target.value)} placeholder="Dior" aria-invalid={!!errors.brand} />
                <datalist id="ap-brands">
                  {brands.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>
              <Field id="ap-name" label="Название" error={errors.name} hint={edit ? "Адрес страницы при правке не меняется." : undefined}>
                <input id="ap-name" className="a-input" value={name} maxLength={140} onChange={(e) => setName(e.target.value)} placeholder="Glow Stick 012 Rosewood" aria-invalid={!!errors.name} />
              </Field>
              <Field id="ap-cat" label="Раздел" hint="В каком разделе каталога стоит товар.">
                <select id="ap-cat" className="a-input" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_RU[c]}
                    </option>
                  ))}
                </select>
              </Field>
              <div>
                <p className="mb-1.5 text-sm font-medium">Наличие</p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Наличие">
                  {[false, true].map((x) => (
                    <button key={String(x)} type="button" aria-pressed={soldOut === x} onClick={() => setSoldOut(x)} className="a-tab a-pill min-h-[2.9rem]">
                      {x ? "Нет в наличии" : "В наличии"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Step>

          <Step
            n={2}
            title="Цена и варианты"
            hint="Вариант — это то, что покупатель выбирает: оттенок помады, объём крема, размер кисти. Если цены разные, на карточке будет «от …». Дорогую технику и наборы под заказ можно продавать в долларах: такие заказы идут через Telegram."
          >
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Как продаётся">
              <button type="button" aria-pressed={mode === "sum"} onClick={() => setMode("sum")} className="a-tab a-pill">
                В магазине, в сумах
              </button>
              <button type="button" aria-pressed={mode === "usd"} onClick={() => setMode("usd")} className="a-tab a-pill">
                Под заказ, в долларах
              </button>
            </div>
            {mode === "sum" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="ap-price" label="Цена, сум" error={errors.price} hint={rows.length ? "Подставится вариантам, у которых цена не указана." : undefined}>
                    <input id="ap-price" className="a-input a-num" inputMode="numeric" value={price} onChange={(e) => setPrice(spaced(e.target.value))} placeholder="715 000" aria-invalid={!!errors.price} />
                  </Field>
                  <Field id="ap-old" label="Старая цена, сум (для скидки)" error={errors.oldPrice} hint="Пусто, если скидки нет. Процент посчитается сам.">
                    <input id="ap-old" className="a-input a-num" inputMode="numeric" value={oldPrice} onChange={(e) => setOldPrice(spaced(e.target.value))} aria-invalid={!!errors.oldPrice} />
                  </Field>
                </div>
                <div>
                  <p className="text-sm font-medium">Варианты (необязательно)</p>
                  <p className="mb-2 mt-1 text-xs text-[var(--a-muted)]">Например, оттенки «Bare Rose» и «Bare Peach» или объёмы «30 ml» и «50 ml». Закончился один оттенок? Снимите с него «Есть».</p>
                  {errors.variants ? (
                    <p className="mb-2 text-xs text-[var(--a-rose)]" role="alert">
                      {errors.variants}
                    </p>
                  ) : null}
                  <div className="space-y-2">
                    {variants.map((v, i) => (
                      <div key={i} className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--a-line)] p-2 md:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_auto_auto] md:border-0 md:p-0">
                        <input className="a-input max-md:col-span-2" placeholder="Оттенок или объём" value={v.label} maxLength={80} aria-label={`Вариант ${i + 1}: название`} onChange={(e) => setRow(i, { label: e.target.value })} />
                        <input className="a-input a-num" inputMode="numeric" placeholder="Цена" value={v.price} aria-label={`Вариант ${i + 1}: цена, сум`} onChange={(e) => setRow(i, { price: spaced(e.target.value) })} />
                        <input className="a-input a-num" inputMode="numeric" placeholder="Старая цена" value={v.old} aria-label={`Вариант ${i + 1}: старая цена, сум`} onChange={(e) => setRow(i, { old: spaced(e.target.value) })} />
                        <label className="flex min-h-[2.9rem] cursor-pointer items-center gap-2 px-2 text-sm">
                          <input type="checkbox" className="a-check" checked={!v.off} onChange={(e) => setRow(i, { off: !e.target.checked })} />
                          Есть
                        </label>
                        <button type="button" className="a-btn a-btn-quiet min-h-[2.9rem] md:px-3" onClick={() => setVariants(variants.filter((_, j) => j !== i))} aria-label={`Убрать вариант ${i + 1}`}>
                          <span aria-hidden>✕</span>
                          <span className="md:hidden">Убрать</span>
                        </button>
                      </div>
                    ))}
                    <button type="button" className="a-btn a-btn-line" onClick={() => setVariants([...variants, { label: "", price: "", old: "", off: false }])}>
                      + Добавить вариант
                    </button>
                  </div>
                </div>
                <Field id="ap-bottle" label="Что ещё можно заказать (необязательно)" hint="Строка под ценой. Например, большой объём, который привозите под заказ.">
                  <input id="ap-bottle" className="a-input" value={bottle} maxLength={120} onChange={(e) => setBottle(e.target.value)} placeholder="Объём 1000 ml, 90 $" />
                </Field>
              </>
            ) : (
              <div>
                {errors.usd ? (
                  <p className="mb-2 text-xs text-[var(--a-rose)]" role="alert">
                    {errors.usd}
                  </p>
                ) : null}
                <div className="space-y-2">
                  {usd.map((r, i) => (
                    <div key={i} className="flex gap-2">
                      <input className="a-input" placeholder="Набор, цвет или объём" value={r.label} maxLength={80} aria-label={`Вариант ${i + 1}: название`} onChange={(e) => setUsd(usd.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                      <input className="a-input a-num max-w-32" inputMode="numeric" placeholder="Цена, $" value={r.price} aria-label={`Вариант ${i + 1}: цена, $`} onChange={(e) => setUsd(usd.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                      <button type="button" className="a-btn a-btn-quiet shrink-0 px-3" onClick={() => setUsd(usd.filter((_, j) => j !== i))} aria-label={`Убрать вариант ${i + 1}`}>
                        ✕
                      </button>
                    </div>
                  ))}
                  <button type="button" className="a-btn a-btn-line" onClick={() => setUsd([...usd, { label: "", price: "" }])}>
                    + Добавить вариант
                  </button>
                </div>
              </div>
            )}
          </Step>

          <Step n={3} title="Описание" hint="Два-три предложения: что это, какой эффект, кому подходит. Каждое предложение сайт сам поставит на новую строку. Эмодзи и ссылки не нужны: кнопки заказа на странице уже есть.">
            <Field id="ap-ru" label="По-русски" error={errors.descRu}>
              <textarea
                id="ap-ru"
                className="a-input min-h-28 resize-y"
                maxLength={2000}
                value={descRu}
                onChange={(e) => setDescRu(e.target.value)}
                placeholder="Кремовые румяна-стик. Подстраиваются под pH кожи и дают естественный розово-древесный оттенок."
                aria-invalid={!!errors.descRu}
              />
            </Field>
            <Field id="ap-uz" label="По-узбекски (необязательно)" hint="Если оставить пустым, узбекская версия сайта покажет русское описание.">
              <textarea id="ap-uz" className="a-input min-h-28 resize-y" maxLength={2000} value={descUz} onChange={(e) => setDescUz(e.target.value)} />
            </Field>
          </Step>

          <Step n={4} title="Фото" hint={`До ${MAX_PHOTOS} фото. Первое — главное, оно стоит на карточке. Лучше всего вертикальное или квадратное фото на светлом фоне, без надписей и цен. Сожмутся фото сами.`}>
            {photos.length < MAX_PHOTOS ? (
              <label
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed p-6 text-center text-sm transition-colors hover:border-[var(--a-accent)] ${errors.photos ? "border-[var(--a-rose)]" : "border-[var(--a-line-strong)]"}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  addPhotos(e.dataTransfer.files);
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    addPhotos(e.target.files);
                    e.target.value = "";
                  }}
                />
                <span className="font-medium">Выбрать фото или перетащить сюда</span>
                <span className="text-xs text-[var(--a-muted)]">Можно несколько сразу, ещё {MAX_PHOTOS - photos.length}</span>
              </label>
            ) : null}
            {errors.photos ? (
              <p className="text-xs text-[var(--a-rose)]" role="alert">
                {errors.photos}
              </p>
            ) : null}
            {photos.length ? (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {photos.map((p, i) => (
                  <li key={p.url} className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-[var(--a-raised)]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- локальное превью */}
                    <img src={p.url} alt="" className="size-full object-cover" />
                    {i === 0 ? <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--a-accent)] px-2 py-0.5 text-[0.65rem] font-bold text-[var(--a-on-accent)]">Главное</span> : null}
                    <span className="absolute inset-x-1 bottom-1 flex justify-between gap-1 text-white">
                      <button type="button" className="grid size-7 place-items-center rounded-full bg-black/60 text-xs disabled:opacity-0" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label={`Фото ${i + 1}: левее`}>
                        ←
                      </button>
                      <button type="button" className="grid size-7 place-items-center rounded-full bg-black/60 text-xs" onClick={() => setPhotos((ph) => ph.filter((_, j) => j !== i))} aria-label={`Убрать фото ${i + 1}`}>
                        ✕
                      </button>
                      <button type="button" className="grid size-7 place-items-center rounded-full bg-black/60 text-xs disabled:opacity-0" onClick={() => movePhoto(i, 1)} disabled={i === photos.length - 1} aria-label={`Фото ${i + 1}: правее`}>
                        →
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Step>

          <Step n={5} title={edit ? "Проверка и сохранение" : "Проверка и публикация"} hint={edit ? "Проверьте карточку и сохраните. Изменения сразу появятся на сайте." : "Проверьте карточку: бренд, название, цену и главное фото. Если товар ещё не приехал, сохраните его скрытым."}>
            {state === "saved" && !edit ? null : note}
            {state === "saving" ? (
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--a-raised)]" role="progressbar" aria-label="Загрузка фото" aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span className="block h-full origin-left rounded-full bg-[var(--a-accent)] transition-transform duration-200" style={{ transform: `scaleX(${Math.max(0.05, part)})` }} />
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="a-btn a-btn-gold" disabled={state === "saving"}>
                {state === "saving" ? "Сохраняем…" : edit ? "Сохранить изменения" : "Опубликовать товар"}
              </button>
              {edit ? (
                <>
                  <button type="button" className="a-btn a-btn-line" onClick={onDone}>
                    {state === "saved" ? "Готово" : "Отмена"}
                  </button>
                  <a className="a-btn a-btn-quiet" href={productUrl(edit.slug)} target="_blank" rel="noopener">
                    Открыть на сайте
                  </a>
                  {edit.inCatalog && edit.row ? (
                    <button type="button" className="a-btn a-btn-quiet hover:!text-[var(--a-rose)]" onClick={reset} disabled={state === "saving"}>
                      Вернуть как в каталоге
                    </button>
                  ) : null}
                </>
              ) : (
                <button type="button" className="a-btn a-btn-line" onClick={() => void save(false)} disabled={state === "saving"}>
                  Сохранить скрытым
                </button>
              )}
            </div>
          </Step>
        </form>

        {/* превью карточки — как на сайте */}
        <aside className="max-w-80 xl:sticky xl:top-6">
          <p className="mb-2 text-sm text-[var(--a-muted)]">Так карточка будет выглядеть в каталоге</p>
          <div className="rounded-3xl border border-[#e2d7cb] bg-[#f9f7f0] p-4 text-[#2a1a15]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#f1ebe2]">
              {photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- превью
                <img src={photos[0].url} alt="" className={`size-full object-cover ${soldOut ? "opacity-60" : ""}`} />
              ) : (
                <span className="grid size-full place-items-center text-sm text-[#6e5045]">Главное фото</span>
              )}
              <span className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                {mode === "sum" && cardOld > cardPrice && cardPrice ? (
                  <span className="rounded-full bg-[#f9f7f0] px-2 py-0.5 text-xs font-semibold text-[#a3425a]">−{Math.round((1 - cardPrice / cardOld) * 100)}%</span>
                ) : null}
                {soldOut ? <span className="rounded-full bg-[#2a1a15] px-2 py-0.5 text-xs font-semibold text-[#f9f7f0]">Нет в наличии</span> : null}
              </span>
            </div>
            <p className="mt-3 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6e5045]">{brand || "Бренд"}</p>
            <p className="mt-1 font-semibold leading-snug tracking-[-0.015em]">{name || "Название товара"}</p>
            <p className="mt-3 flex flex-wrap items-center gap-2">
              <span className="tag">{shownPrice}</span>
              {mode === "sum" && cardOld > cardPrice ? <s className="text-xs text-[#6e5045]">{sum(cardOld)}</s> : null}
            </p>
            <p className="mt-3 text-xs text-[#6e5045]">
              {CATEGORY_RU[category]}
              {rows.length ? ` · вариантов: ${rows.length}` : ""}
            </p>
          </div>
        </aside>
      </div>

      {!edit && !copy && mine.length ? (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-xl">Последние добавленные</h2>
          <ul className="a-panel divide-y divide-[var(--a-line)]">
            {mine.map((p) => (
              <li key={p.slug} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element -- превью */}
                <img src={p.images[0]} alt="" className="size-11 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-[var(--a-muted)]">{p.brand}</span>
                  <span className="block truncate">{p.name}</span>
                </span>
                <StaffBadge name={p.row?.created_by} action="добавила" />
                {p.hidden ? <span className="a-chip text-[var(--a-muted)]">скрыт</span> : null}
                <a className="a-btn a-btn-quiet" href={productUrl(p.slug)} target="_blank" rel="noopener">
                  Открыть
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
