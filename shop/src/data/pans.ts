import { colorFromUrl } from "@/lib/photo-color";
import type { ProductWithImages } from "./products";

/** Таблетка палетки на витрине: цвет взят с фото товара; finish — матовая, с шиммером или металлик */
export type Pan = { color: string; finish: "matte" | "shimmer" | "metal" };

// порядок — как в палетке: ряды по 7 (на телефоне по 4), от светлых к тёмным
export const PANS: Record<string, Pan> = {
  // песочные и нюд
  "tom-ford-highlighter-01-capri": { color: "#f0cfae", finish: "shimmer" },
  "bath-body-works-shimmer-body-butter": { color: "#dcb983", finish: "metal" },
  "charlotte-tilbury-loose-setting-powder": { color: "#d69a7a", finish: "shimmer" },
  "makeup-by-mario-softsculpt-shaping-stick": { color: "#b98056", finish: "matte" },
  "makeup-by-mario-neutrals-palette": { color: "#c7a08c", finish: "matte" },
  "burberry-eye-quad": { color: "#a57b63", finish: "shimmer" },
  "patrick-ta-major-dimension": { color: "#7b4d40", finish: "matte" },
  // розовые
  "dior-backstage-glow-maximizer-007": { color: "#f3bfca", finish: "shimmer" },
  "kerastase-genesis-defense-thermique": { color: "#e9b1bc", finish: "matte" },
  "kerastase-genesis-cure": { color: "#d6a0b2", finish: "matte" },
  "bobbi-brown-extra-plump-lip-serum": { color: "#ef8aac", finish: "metal" },
  "tom-ford-soleil-sunlit-rose-lip-balm": { color: "#eaa9a0", finish: "shimmer" },
  "vivienne-sabo-volume-lip-pencil": { color: "#b7616d", finish: "matte" },
  "armani-blush-balm-05": { color: "#a85c70", finish: "matte" },
  // красные и медь
  "ysl-lash-clash-loveshine-set": { color: "#d57464", finish: "metal" },
  "dior-glow-stick-012-rosewood": { color: "#c14f60", finish: "metal" },
  "makeup-forever-hd-skin-face-essentials": { color: "#cc3d5b", finish: "matte" },
  "kerastase-genesis-anti-chute-serum": { color: "#c02a3c", finish: "metal" },
  "charlotte-tilbury-hollywood-beauty-wonderland": { color: "#96202c", finish: "shimmer" },
  "too-faced-lip-injection-plumpgasm": { color: "#b4604c", finish: "metal" },
  "medik8-skincare": { color: "#5c3329", finish: "matte" },
  // холодные и тёмные
  "lilac-brush-set": { color: "#cfaecd", finish: "matte" },
  "keune-derma-activate-thickening-spray": { color: "#c9c3dc", finish: "shimmer" },
  "keune-rush-hour": { color: "#bfc4ca", finish: "metal" },
  "dior-hydra-life-fresh-sorbet-creme": { color: "#9fd2c9", finish: "metal" },
  "makeup-by-mario-ethereal-eyes-nature": { color: "#857044", finish: "shimmer" },
  "color-wow-dream-coat-extra-strength": { color: "#5d5a58", finish: "metal" },
  "makeup-by-mario-brush-set": { color: "#332d2d", finish: "matte" },
};

const BY_CATEGORY: Record<ProductWithImages["category"], Pan> = {
  makeup: { color: "#c9828f", finish: "shimmer" },
  skin: { color: "#ecd2c0", finish: "matte" },
  hair: { color: "#c9a468", finish: "metal" },
  fragrance: { color: "#b8873f", finish: "metal" },
  body: { color: "#d9b596", finish: "matte" },
  tools: { color: "#8f5d41", finish: "matte" },
  sets: { color: "#7a4560", finish: "shimmer" },
  bags: { color: "#a3485c", finish: "matte" },
  tech: { color: "#6f6470", finish: "metal" },
  accessories: { color: "#c9a468", finish: "metal" },
  home: { color: "#b9a48f", finish: "matte" },
};

/** У товаров из админки цвет — с фото (админка пишет его в имя файла), у загруженных раньше — по разделу */
export function panOf(p: ProductWithImages): Pan {
  if (PANS[p.slug]) return PANS[p.slug];
  const color = colorFromUrl(p.images[0]);
  return color ? { color: `#${color}`, finish: BY_CATEGORY[p.category].finish } : BY_CATEGORY[p.category];
}
