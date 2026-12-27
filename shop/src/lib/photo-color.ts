/**
 * Главный цвет товара по фото — для таблетки на витрине. Фон узнаём по краям кадра и не считаем,
 * дальше берём самый заметный оттенок; если предмет почти серый — его средний цвет.
 */
export function dominantColor(px: Uint8ClampedArray, w: number, h: number): string {
  // фон: медиана пикселей по периметру
  const edge: number[][] = [[], [], []];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (x < 2 || y < 2 || x > w - 3 || y > h - 3) for (let c = 0; c < 3; c++) edge[c].push(px[(y * w + x) * 4 + c]);
  const bg = edge.map((e) => e.sort((a, b) => a - b)[e.length >> 1]);

  const bins = Array.from({ length: 18 }, () => [0, 0, 0, 0]); // вес, r, g, b
  const grey = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      if (Math.hypot(r - bg[0], g - bg[1], b - bg[2]) < 26) continue;
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const s = max ? d / max : 0;
      // предмет обычно в середине кадра
      const mid = Math.max(0.1, 1 - 1.3 * Math.hypot(x / w - 0.5, y / h - 0.5));
      add(grey, mid, r, g, b);
      if (d < 22 || max < 70) continue;
      const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      // насыщенные и светлые пиксели важнее: это сам оттенок, а не тень от него
      add(bins[Math.floor(hue * 3 + 0.5) % 18], mid * s ** 1.5 * (max / 255) ** 2, r, g, b);
    }
  }
  const top = bins.reduce((a, b) => (b[0] > a[0] ? b : a));
  const [n, r, g, b] = top[0] > w * h * 0.0012 ? top : grey[0] ? grey : [1, 200, 190, 182];
  const rgb = [r / n, g / n, b / n];
  // мутные от теней и сглаживания цвета делаем чуть чище и светлее — как прессованная пудра
  const avg = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const lift = top[0] > w * h * 0.0012 ? Math.min(1.35, Math.max(1, 190 / Math.max(...rgb))) : 1;
  return rgb
    .map((v) => Math.max(0, Math.min(255, Math.round((avg + (v - avg) * 1.25) * lift))).toString(16).padStart(2, "0"))
    .join("");
}

function add(to: number[], k: number, r: number, g: number, b: number) {
  to[0] += k;
  to[1] += r * k;
  to[2] += g * k;
  to[3] += b * k;
}

/** Цвет, который админка записала в имя файла при загрузке: «…-c14f60.webp» */
export const colorFromUrl = (url = "") => url.match(/-([0-9a-f]{6})\.(?:webp|jpg|png)$/)?.[1];
