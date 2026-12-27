import type { Locale } from "@/lib/i18n";
import { STORES, TELEGRAM } from "@/lib/site";
import type { Site } from "@/lib/site-data";

/**
 * Частые вопросы. Только то, что магазин уже говорит на сайте и в канале: цену доставки, оплату
 * и условия обмена называет менеджер — здесь их не придумываем.
 */
const hours = (lang: Locale, stores: Site["stores"]) =>
  stores.map((s) => (lang === "ru" ? `${s.address.ru}, ежедневно ${s.hours.join("–")}` : `${s.address.uz}, har kuni ${s.hours.join("–")}`)).join("; ");

export const faqOf = ({ manager, stores }: Pick<Site, "manager" | "stores">): Record<Locale, { q: string; a: string }[]> => ({
  ru: [
    { q: "Это точно оригинал?", a: "Да, мы продаём только оригинальную косметику. Можно прийти в любой из двух магазинов и посмотреть товар перед покупкой." },
    { q: "Как оформить заказ?", a: `Добавьте товары в корзину и заполните имя и телефон. Откроется чат с менеджером @${manager} в Telegram с готовым текстом заказа, останется нажать «Отправить».` },
    { q: "Как работает доставка?", a: "Доставляем по Ташкенту. Выберите доставку в корзине и укажите адрес, а менеджер назовёт стоимость и время, когда подтвердит заказ." },
    { q: "Где забрать заказ самому?", a: `${hours("ru", stores)}. Магазин можно выбрать в корзине.` },
    { q: "Как оплатить?", a: "Способ оплаты менеджер подтвердит вместе с заказом в Telegram." },
    { q: "Можно ли обменять или вернуть товар?", a: "После заказа сайт выдаёт чек с QR-кодом. Сохраните его: по чеку менеджер найдёт заказ и подскажет условия обмена и возврата." },
    { q: "Не знаю, какой оттенок или средство выбрать", a: "Напишите менеджеру в Telegram, что ищете и на какой бюджет. Или приходите в магазин и посмотрите оттенки вживую." },
    { q: "Нужного товара нет на сайте", a: `На сайте не весь ассортимент. Спросите менеджера в Telegram и следите за каналом @${TELEGRAM.channel}: новинки появляются там раньше.` },
  ],
  uz: [
    { q: "Bu aniq originalmi?", a: "Ha, biz faqat original kosmetika sotamiz. Ikki do‘kondan istalganiga kelib, mahsulotni xariddan oldin ko‘rishingiz mumkin." },
    { q: "Qanday buyurtma beriladi?", a: `Mahsulotlarni savatga qo‘shing, ism va telefonni yozing. Telegramda menejer @${manager} bilan chat tayyor buyurtma matni bilan ochiladi, faqat «Yuborish»ni bosasiz.` },
    { q: "Yetkazib berish qanday ishlaydi?", a: "Toshkent bo‘ylab yetkazib beramiz. Savatda yetkazib berishni tanlab, manzilni yozing. Narxi va vaqtini menejer buyurtmani tasdiqlaganda aytadi." },
    { q: "Buyurtmani o‘zim qayerdan olib ketaman?", a: `${hours("uz", stores)}. Do‘konni savatda tanlash mumkin.` },
    { q: "Qanday to‘lanadi?", a: "To‘lov usulini menejer Telegramda buyurtma bilan birga tasdiqlaydi." },
    { q: "Mahsulotni almashtirish yoki qaytarish mumkinmi?", a: "Buyurtmadan keyin sayt QR-kodli chek beradi. Uni saqlab qo‘ying: chek bo‘yicha menejer buyurtmani topadi va almashtirish hamda qaytarish shartlarini aytadi." },
    { q: "Qaysi tus yoki vositani tanlashni bilmayman", a: "Telegramda menejerga nima qidirayotganingizni va byudjetni yozing. Yoki do‘konga kelib, tuslarni jonli ko‘ring." },
    { q: "Kerakli mahsulot saytda yo‘q", a: `Saytda butun assortiment emas. Telegramda menejerdan so‘rang va @${TELEGRAM.channel} kanalini kuzating: yangiliklar avval o‘sha yerda chiqadi.` },
  ],
});

/** Ответы с контактами из кода — для поисковиков */
export const FAQ = faqOf({ manager: TELEGRAM.manager, stores: STORES });
