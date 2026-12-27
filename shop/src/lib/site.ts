import type { Locale } from "./i18n";

export const SITE_URL = "https://beautybrand.uz";

export const TELEGRAM = {
  channel: "beauty_branduz",
  /** Менеджер, которому уходит заказ */
  manager: "beautybrandcosmetics",
  managers: ["beautybrandcosmetics", "beautybranduzz"],
};

/** Парфюмерный бутик-партнёр: те же адреса, свой сайт и канал */
export const MARI = { site: "https://www.maisondemari.store/", channel: "https://t.me/Maisondemari" };

export const PHONE = { display: "+998 90 000 41 17", tel: "+998900004117" };

/** Магазины. hours — [открытие, закрытие] по Ташкенту (UTC+5), одинаковые каждый день */
export type Store = {
  id: string;
  name: Record<Locale, string>;
  address: Record<Locale, string>;
  hours: [open: string, close: string];
  map: string;
  route: string;
};

export const STORES: Store[] = [
  {
    id: "c5",
    name: { ru: "Ц5", uz: "Ts5" },
    address: { ru: "Ц5, проспект Шарафа Рашидова, 60", uz: "Ts5, Sharof Rashidov shoh ko‘chasi, 60" },
    hours: ["10:00", "20:00"],
    map: "https://yandex.uz/maps/?text=" + encodeURIComponent("Sharaf Rashidov Avenue 60, 100017, Tashkent"),
    route: "https://yandex.uz/maps/?rtext=~" + encodeURIComponent("Sharaf Rashidov Avenue 60, Tashkent"),
  },
  {
    id: "c1",
    name: { ru: "Ц1", uz: "Ts1" },
    address: { ru: "Ц1, улица Буюк Ипак Йули, 26", uz: "Ts1, Buyuk Ipak Yo‘li ko‘chasi, 26" },
    hours: ["10:00", "22:00"],
    map: "https://yandex.uz/maps/?text=" + encodeURIComponent("Ташкент, Ц-1, улица Буюк Ипак Йули, 26"),
    route: "https://yandex.uz/maps/?rtext=~" + encodeURIComponent("Ташкент, улица Буюк Ипак Йули, 26"),
  },
];

export function formatPrice(sum: number, currency: string) {
  // 1 279 000 сум — пробелы неразрывные
  return `${Math.round(sum).toLocaleString("ru-RU").replace(/\s/g, " ")} ${currency}`;
}

export function telegramLink(username: string, text?: string) {
  return `https://t.me/${username}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
