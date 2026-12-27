import type { Category, ProductWithImages } from "@/data/products";

/**
 * Большой каталог из Telegram-канала: public/catalog.json. Лежит отдельным файлом, чтобы не утяжелять
 * скрипты сайта. Описание собирается из вида товара и его свойств (словари t и f в самом файле).
 */
type Pair = [ru: string, uz: string];
type Row = {
  /** адрес, бренд, название, раздел */
  s: string;
  b: string;
  n: string;
  c: Category;
  /** вид товара (ключ словаря t) и номер поста */
  t: string;
  p: number;
  /** цена в сумах, варианты, флаконы под заказ в $; ничего нет — цена по запросу */
  r?: number;
  v?: [label: string, price: number][];
  u?: [label: string, usd: number][];
  /** свойства (ключи словаря f) и дополнение к описанию */
  f?: string[];
  x?: Pair;
  /** главный цвет фото — часть имени файла */
  i: string;
  /** 1 — чистого фото нет, вместо него карточка с названием */
  k?: 1;
};
export type ChannelFile = { t: Record<string, Pair>; f: Record<string, Pair>; p: Row[] };

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function readChannel(file: ChannelFile): ProductWithImages[] {
  return file.p.map((r) => {
    const parts = [file.t[r.t], ...(r.f ?? []).map((k) => file.f[k]), r.x].filter((x): x is Pair => !!x);
    const sums = r.v?.map(([, price]) => price) ?? [r.r ?? 0];
    const mixed = r.r !== undefined || r.v;
    return {
      slug: r.s,
      brand: r.b,
      name: r.n,
      category: r.c,
      kind: r.t,
      price: Math.min(...sums),
      variants: r.v?.map(([label, price]) => ({ label, price })),
      usd: r.u && !mixed ? r.u.map(([label, usd]) => ({ label, usd })) : undefined,
      bottle: r.u && mixed ? r.u.map(([label, usd]) => `${label}, ${usd} $`).join("; ") : undefined,
      description: { ru: parts.map((x) => x[0]).join("\n"), uz: parts.map((x) => x[1]).join("\n") },
      post: r.p,
      images: [`${BASE}/products/c/${r.s}-${r.i}.webp`],
      video: undefined,
      dynamic: true,
      noPhoto: r.k ? true : undefined,
    };
  });
}

let loading: Promise<ProductWithImages[]> | null = null;

/** Каталог канала в браузере: один запрос на страницу */
export function loadChannel() {
  return (loading ??= fetch(`${BASE}/catalog.json`)
    .then((r) => (r.ok ? (r.json() as Promise<ChannelFile>) : Promise.reject(new Error(String(r.status)))))
    .then(readChannel)
    .catch(() => {
      loading = null; // без сети попробуем ещё раз при следующем обращении
      return [];
    }));
}
