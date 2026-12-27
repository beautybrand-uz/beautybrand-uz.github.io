import type { Category } from "@/data/products";

export const LOCALES = ["ru", "uz"] as const;
export type Locale = (typeof LOCALES)[number];

export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v);

type Dict = {
  langName: string;
  currency: string;
  meta: { title: string; description: string };
  nav: { catalog: string; shelf: string; stores: string; telegram: string; cart: string; admin: string; ribbon: string[]; menu: string; close: string; sections: string; call: string };
  hero: { title: string; lead: string; toCatalog: string; toChannel: string; facts: string[]; stats: (brands: number) => [string, string][] };
  catalog: {
    title: string;
    all: string;
    search: string;
    brand: string;
    allBrands: string;
    found: (n: number) => string;
    empty: string;
    reset: string;
    choose: string;
  };
  categories: Record<Category, string>;
  categoryLead: Record<Category, string>;
  promo: { title: string; cta: string; sale: string; allSection: string };
  home: {
    newTitle: string;
    newText: string;
    newCta: string;
    brandsTitle: string;
    brandsAll: string;
    moreBrands: (n: number) => string;
    brandsPrev: string;
    brandsNext: string;
    howTitle: string;
    how: [string, string][];
  };
  product: {
    back: string;
    variant: string;
    add: string;
    added: string;
    ask: string;
    askText: (name: string) => string;
    post: string;
    original: string;
    pickup: string;
    order: string;
    orderText: (name: string, price: string) => string;
    bottle: string;
  };
  cart: {
    title: string;
    close: string;
    empty: string;
    emptyAction: string;
    total: string;
    remove: string;
    less: string;
    more: string;
    form: string;
    name: string;
    phone: string;
    phoneHint: string;
    method: string;
    pickupAt: (store: string) => string;
    delivery: string;
    address: string;
    comment: string;
    send: string;
    copy: string;
    copied: string;
    note: string;
    errName: string;
    errPhone: string;
    errAddress: string;
    sentTitle: string;
    sentText: string;
    clear: string;
    keep: string;
    msgHello: string;
    msgTotal: string;
    msgName: string;
    msgPhone: string;
    msgPickup: string;
    msgDelivery: string;
    msgComment: string;
  };
  stores: { title: string; lead: string };
  contact: {
    hours: string;
    open: string;
    closed: string;
    opensAt: (t: string) => string;
    opensTomorrow: (t: string) => string;
    everyDay: string;
    closesIn: string;
    opensIn: string;
    duration: (h: number, m: number) => string;
    phone: string;
    call: string;
    days: string[];
    daily: (from: string, to: string) => string;
    map: string;
    route: string;
    today: string;
    week: string;
  };
  footer: { original: string; order: string };
  notFound: { title: string; action: string };
  reviews: {
    title: string;
    lead: string;
    product: string;
    empty: string;
    count: (n: number) => string;
    outOf: string;
    write: string;
    rating: string;
    ratingLabel: (n: number) => string;
    name: string;
    text: string;
    textHint: string;
    submit: string;
    sending: string;
    thanks: string;
    thanksTg: string;
    errRating: string;
    errName: string;
    errText: string;
    errSend: string;
    loadError: string;
  };
};

const ru: Dict = {
  langName: "Русский",
  currency: "сум",
  meta: {
    title: "BeautyBrand Uz — оригинальная косметика в Ташкенте",
    description:
      "Брендовая косметика со всего мира: Dior, Tom Ford, Charlotte Tilbury, Kérastase и другие. Только оригинал, всё в наличии. Заказ в Telegram.",
  },
  nav: { catalog: "Каталог", shelf: "Витрина", stores: "Магазины", telegram: "Telegram-канал", cart: "Корзина", admin: "Админка", menu: "Меню", close: "Закрыть меню", sections: "Разделы", call: "Позвонить", ribbon: ["Только оригинал", "Всё в наличии", "Ц5 и Ц1, Ташкент"] },
  hero: {
    title: "Оригинальная косметика со всего мира",
    lead: "Всё в наличии в двух магазинах в Ташкенте. Соберите корзину — заказ уйдёт менеджеру в Telegram.",
    toCatalog: "Смотреть каталог",
    toChannel: "Наш Telegram-канал",
    facts: ["Только оригинал", "Всё в наличии", "2 магазина в Ташкенте"],
    stats: (brands) => [
      ["с 2016", "года радуем Ташкент оригинальной косметикой"],
      ["6 300+", "подписчиков следят за новинками в Telegram"],
      [`${brands}`, "мировых брендов — от Dior до Charlotte Tilbury"],
    ],
  },
  catalog: {
    title: "Каталог",
    all: "Всё",
    search: "Поиск по названию или бренду",
    brand: "Бренд",
    allBrands: "Все бренды",
    found: (n) => `${n} ${plural(n, "товар", "товара", "товаров")}`,
    empty: "Ничего не нашлось. Попробуйте другой запрос или сбросьте фильтры.",
    reset: "Сбросить фильтры",
    choose: "Выбрать",
  },
  categoryLead: {
    makeup: "Палетки, румяна, хайлайтеры и всё для губ",
    skin: "Кремы и уход для сияющей кожи",
    hair: "Сыворотки, спреи и термозащита",
    fragrance: "Флаконы и распив — в бутике Maison De Mari",
    body: "Баттеры и уход за телом",
    tools: "Кисти для лица и глаз",
    sets: "Подарочные наборы и адвент-календари",
    bags: "Косметички, клатчи и кейсы Dior, Chanel, YSL и других домов",
    tech: "Стайлеры, фены и приборы для ухода за лицом",
    accessories: "Украшения, часы и очки",
    home: "Свечи и ароматы для дома",
  },
  promo: { title: "Что вы ищете?", cta: "Смотреть", sale: "Скидка", allSection: "Все разделы" },
  home: {
    newTitle: "Новинки недели",
    newText: "Короткий обзор свежего поступления. Новые позиции появляются в нашем Telegram-канале каждый день — подписывайтесь, чтобы не пропустить.",
    newCta: "Новинки в Telegram",
    brandsTitle: "Бренды в наличии",
    brandsAll: "Весь каталог",
    moreBrands: (n) => `и ещё ${n} ${plural(n, "бренд", "бренда", "брендов")}`,
    brandsPrev: "Предыдущие бренды",
    brandsNext: "Следующие бренды",
    howTitle: "Как заказать",
    how: [
      ["Выберите", "Добавьте товары в корзину на сайте."],
      ["Отправьте", "Заказ уйдёт менеджеру в Telegram — текст соберётся сам."],
      ["Получите", "Заберите в магазине Ц5 или Ц1 или закажите доставку по Ташкенту."],
    ],
  },
  categories: {
    makeup: "Макияж",
    skin: "Уход за лицом",
    hair: "Волосы",
    fragrance: "Парфюм",
    body: "Тело",
    tools: "Кисти",
    sets: "Наборы",
    bags: "Косметички",
    tech: "Техника",
    accessories: "Аксессуары",
    home: "Для дома",
  },
  product: {
    back: "Каталог",
    variant: "Вариант",
    add: "В корзину",
    added: "В корзине",
    ask: "Спросить в Telegram",
    askText: (name) => `Здравствуйте! Есть в наличии ${name}?`,
    post: "Пост в канале",
    original: "Только оригинал",
    pickup: "Самовывоз из двух магазинов в Ташкенте",
    order: "Заказать в Telegram",
    orderText: (name, price) => `Здравствуйте! Хочу заказать ${name} — ${price}.`,
    bottle: "Полный флакон под заказ",
   
  },
  cart: {
    title: "Корзина",
    close: "Закрыть",
    empty: "Корзина пуста.",
    emptyAction: "Перейти в каталог",
    total: "Итого",
    remove: "Убрать",
    less: "Меньше",
    more: "Больше",
    form: "Данные для заказа",
    name: "Имя",
    phone: "Телефон",
    phoneHint: "+998 90 123 45 67",
    method: "Как получить",
    pickupAt: (s) => `Самовывоз: ${s}`,
    delivery: "Доставка по Ташкенту",
    address: "Адрес доставки",
    comment: "Комментарий (необязательно)",
    send: "Отправить заказ в Telegram",
    copy: "Скопировать текст заказа",
    copied: "Текст скопирован",
    note: "Откроется чат с менеджером с готовым текстом заказа — нажмите «Отправить». Менеджер подтвердит наличие и стоимость доставки.",
    errName: "Введите имя",
    errPhone: "Введите номер телефона, например +998 90 123 45 67",
    errAddress: "Введите адрес доставки",
    sentTitle: "Чат с менеджером открыт",
    sentText: "Нажмите «Отправить» в Telegram. Если чат не открылся, скопируйте текст заказа и отправьте его @beautybrandcosmetics.",
    clear: "Очистить корзину",
    keep: "Вернуться к заказу",
    msgHello: "Здравствуйте! Хочу оформить заказ с сайта beautybrand.uz:",
    msgTotal: "Итого",
    msgName: "Имя",
    msgPhone: "Телефон",
    msgPickup: "Самовывоз",
    msgDelivery: "Доставка",
    msgComment: "Комментарий",
  },
  stores: {
    title: "Магазины в Ташкенте",
    lead: "Можно прийти, посмотреть и забрать заказ.",
  },
  footer: { original: "Брендовая косметика со всего мира. Только оригинал.", order: "Контакты" },
  contact: {
    hours: "Часы работы",
    open: "Открыто",
    closed: "Закрыто",
    opensAt: (t) => `откроется в ${t}`,
    opensTomorrow: (t) => `откроется завтра в ${t}`,
    everyDay: "ежедневно",
    closesIn: "До закрытия",
    opensIn: "До открытия",
    duration: (h, m) => [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(" "),
    phone: "Телефон",
    call: "Позвонить",
    days: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"],
    daily: (a, b) => `${a}–${b}`,
    map: "На карте",
    route: "Маршрут",
    today: "сегодня",
    week: "Неделя",
  },
  notFound: { title: "Такой страницы нет", action: "Вернуться в каталог" },
  reviews: {
    title: "Отзывы",
    lead: "Что говорят покупатели и наши подписчики об ароматах и косметике.",
    product: "Отзывы",
    empty: "Пока нет отзывов. Будьте первым — это поможет другим с выбором.",
    count: (n) => `${n} ${plural(n, "отзыв", "отзыва", "отзывов")}`,
    outOf: "из 5",
    write: "Оставить отзыв",
    rating: "Ваша оценка",
    ratingLabel: (n) => `${n} из 5`,
    name: "Имя",
    text: "Отзыв",
    textHint: "Как вам товар? Стойкость, аромат, текстура…",
    submit: "Отправить отзыв",
    sending: "Отправляем…",
    thanks: "Спасибо! Отзыв появится на сайте после проверки.",
    thanksTg: "Откроется Telegram с текстом отзыва — нажмите «Отправить». Менеджер опубликует его после проверки.",
    errRating: "Поставьте оценку от 1 до 5 звёзд",
    errName: "Введите имя",
    errText: "Напишите хотя бы пару слов",
    errSend: "Не получилось отправить отзыв. Проверьте интернет и попробуйте ещё раз.",
    loadError: "Не удалось загрузить отзывы.",
  },
};

const uz: Dict = {
  langName: "O‘zbekcha",
  currency: "so‘m",
  meta: {
    title: "BeautyBrand Uz — Toshkentda original kosmetika",
    description:
      "Butun dunyodan brend kosmetika: Dior, Tom Ford, Charlotte Tilbury, Kérastase va boshqalar. Faqat original, hammasi mavjud. Buyurtma Telegramda.",
  },
  nav: { catalog: "Katalog", shelf: "Vitrina", stores: "Do‘konlar", telegram: "Telegram-kanal", cart: "Savat", admin: "Admin", menu: "Menyu", close: "Menyuni yopish", sections: "Bo‘limlar", call: "Qo‘ng‘iroq qilish", ribbon: ["Faqat original", "Hammasi mavjud", "Ts5 va Ts1, Toshkent"] },
  hero: {
    title: "Butun dunyodan original kosmetika",
    lead: "Hammasi Toshkentdagi ikki do‘konimizda mavjud. Savatni to‘ldiring — buyurtma Telegramda menejerga yuboriladi.",
    toCatalog: "Katalogni ko‘rish",
    toChannel: "Telegram-kanalimiz",
    facts: ["Faqat original", "Hammasi mavjud", "Toshkentda 2 ta do‘kon"],
    stats: (brands) => [
      ["2016 dan", "beri Toshkentni original kosmetika bilan quvontirmoqdamiz"],
      ["6 300+", "obunachi Telegramda yangiliklarni kuzatadi"],
      [`${brands}`, "jahon brendi — Dior dan Charlotte Tilbury gacha"],
    ],
  },
  catalog: {
    title: "Katalog",
    all: "Hammasi",
    search: "Nomi yoki brend bo‘yicha qidirish",
    brand: "Brend",
    allBrands: "Barcha brendlar",
    found: (n) => `${n} ta mahsulot`,
    empty: "Hech narsa topilmadi. Boshqa so‘rovni sinab ko‘ring yoki filtrlarni tozalang.",
    reset: "Filtrlarni tozalash",
    choose: "Tanlash",
  },
  categoryLead: {
    makeup: "Paletkalar, qizartirgichlar, haylayterlar va lab uchun hammasi",
    skin: "Yorqin teri uchun kremlar va parvarish",
    hair: "Zardoblar, spreylar va termohimoya",
    fragrance: "Flakon va quyma atirlar — Maison De Mari butigida",
    body: "Tana uchun batterlar va parvarish",
    tools: "Yuz va ko‘z uchun cho‘tkalar",
    sets: "Sovg‘a to‘plamlari va advent-kalendarlar",
    bags: "Dior, Chanel, YSL va boshqa brendlarning kosmetichka, klatch va keyslari",
    tech: "Staylerlar, fenlar va yuz parvarishi qurilmalari",
    accessories: "Taqinchoqlar, soatlar va ko‘zoynaklar",
    home: "Uy uchun shamlar va xushbo‘ylar",
  },
  promo: { title: "Nima qidiryapsiz?", cta: "Ko‘rish", sale: "Chegirma", allSection: "Barcha bo‘limlar" },
  home: {
    newTitle: "Hafta yangiliklari",
    newText: "Yangi kelgan mahsulotlarning qisqa sharhi. Yangi mahsulotlar har kuni Telegram-kanalimizda paydo bo‘ladi — o‘tkazib yubormaslik uchun obuna bo‘ling.",
    newCta: "Yangiliklar Telegramda",
    brandsTitle: "Mavjud brendlar",
    brandsAll: "Butun katalog",
    moreBrands: (n) => `yana ${n} ta brend`,
    brandsPrev: "Oldingi brendlar",
    brandsNext: "Keyingi brendlar",
    howTitle: "Qanday buyurtma berish",
    how: [
      ["Tanlang", "Mahsulotlarni saytdagi savatga qo‘shing."],
      ["Yuboring", "Buyurtma Telegramda menejerga yuboriladi — matn o‘zi tayyorlanadi."],
      ["Oling", "Ts5 yoki Ts1 do‘konidan olib keting yoki Toshkent bo‘ylab yetkazib berishni buyurtma qiling."],
    ],
  },
  categories: {
    makeup: "Makiyaj",
    skin: "Yuz parvarishi",
    hair: "Soch",
    fragrance: "Atirlar",
    body: "Tana",
    tools: "Cho‘tkalar",
    sets: "To‘plamlar",
    bags: "Kosmetichkalar",
    tech: "Texnika",
    accessories: "Aksessuarlar",
    home: "Uy uchun",
  },
  product: {
    back: "Katalog",
    variant: "Variant",
    add: "Savatga",
    added: "Savatda",
    ask: "Telegramda so‘rash",
    askText: (name) => `Assalomu alaykum! ${name} mavjudmi?`,
    post: "Kanaldagi post",
    original: "Faqat original",
    pickup: "Toshkentdagi ikki do‘kondan olib ketish",
    order: "Telegramda buyurtma berish",
    orderText: (name, price) => `Assalomu alaykum! ${name} buyurtma bermoqchiman — ${price}.`,
    bottle: "To‘liq flakon buyurtma asosida",
   
  },
  cart: {
    title: "Savat",
    close: "Yopish",
    empty: "Savat bo‘sh.",
    emptyAction: "Katalogga o‘tish",
    total: "Jami",
    remove: "O‘chirish",
    less: "Kamroq",
    more: "Ko‘proq",
    form: "Buyurtma ma’lumotlari",
    name: "Ism",
    phone: "Telefon",
    phoneHint: "+998 90 123 45 67",
    method: "Qanday olasiz",
    pickupAt: (s) => `Olib ketish: ${s}`,
    delivery: "Toshkent bo‘ylab yetkazib berish",
    address: "Yetkazib berish manzili",
    comment: "Izoh (ixtiyoriy)",
    send: "Buyurtmani Telegramga yuborish",
    copy: "Buyurtma matnini nusxalash",
    copied: "Matn nusxalandi",
    note: "Menejer bilan chat tayyor buyurtma matni bilan ochiladi — «Yuborish»ni bosing. Menejer mavjudlik va yetkazib berish narxini tasdiqlaydi.",
    errName: "Ismingizni kiriting",
    errPhone: "Telefon raqamini kiriting, masalan +998 90 123 45 67",
    errAddress: "Yetkazib berish manzilini kiriting",
    sentTitle: "Menejer bilan chat ochildi",
    sentText: "Telegramda «Yuborish»ni bosing. Chat ochilmagan bo‘lsa, buyurtma matnini nusxalab @beautybrandcosmetics ga yuboring.",
    clear: "Savatni tozalash",
    keep: "Buyurtmaga qaytish",
    msgHello: "Assalomu alaykum! beautybrand.uz saytidan buyurtma bermoqchiman:",
    msgTotal: "Jami",
    msgName: "Ism",
    msgPhone: "Telefon",
    msgPickup: "Olib ketish",
    msgDelivery: "Yetkazib berish",
    msgComment: "Izoh",
  },
  stores: {
    title: "Toshkentdagi do‘konlar",
    lead: "Kelib ko‘rishingiz va buyurtmani olib ketishingiz mumkin.",
  },
  footer: { original: "Butun dunyodan brend kosmetika. Faqat original.", order: "Aloqa" },
  contact: {
    hours: "Ish vaqti",
    open: "Ochiq",
    closed: "Yopiq",
    opensAt: (t) => `${t} da ochiladi`,
    opensTomorrow: (t) => `ertaga ${t} da ochiladi`,
    everyDay: "har kuni",
    closesIn: "Yopilishiga",
    opensIn: "Ochilishiga",
    duration: (h, m) => [h && `${h} soat`, m && `${m} daq`].filter(Boolean).join(" "),
    phone: "Telefon",
    call: "Qo‘ng‘iroq qilish",
    days: ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"],
    daily: (a, b) => `${a}–${b}`,
    map: "Xaritada",
    route: "Yo‘nalish",
    today: "bugun",
    week: "Hafta",
  },
  notFound: { title: "Bunday sahifa yo‘q", action: "Katalogga qaytish" },
  reviews: {
    title: "Sharhlar",
    lead: "Xaridorlar va obunachilarimiz atirlar va kosmetika haqida nima deyishadi.",
    product: "Sharhlar",
    empty: "Hozircha sharhlar yo‘q. Birinchi bo‘ling — bu boshqalarga tanlashda yordam beradi.",
    count: (n) => `${n} ta sharh`,
    outOf: "5 dan",
    write: "Sharh qoldirish",
    rating: "Sizning bahoingiz",
    ratingLabel: (n) => `5 dan ${n}`,
    name: "Ism",
    text: "Sharh",
    textHint: "Mahsulot qanday? Bardoshliligi, hidi, teksturasi…",
    submit: "Sharhni yuborish",
    sending: "Yuborilmoqda…",
    thanks: "Rahmat! Sharh tekshiruvdan so‘ng saytda paydo bo‘ladi.",
    thanksTg: "Sharh matni bilan Telegram ochiladi — «Yuborish»ni bosing. Menejer uni tekshirib, e’lon qiladi.",
    errRating: "1 dan 5 gacha yulduz qo‘ying",
    errName: "Ismingizni kiriting",
    errText: "Kamida bir necha so‘z yozing",
    errSend: "Sharhni yuborib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.",
    loadError: "Sharhlarni yuklab bo‘lmadi.",
  },
};

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const dicts: Record<Locale, Dict> = { ru, uz };

export const getDict = (l: Locale) => dicts[l];
export type { Dict };
