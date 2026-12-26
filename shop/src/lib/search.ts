import type { ProductWithImages } from "@/data/products";
import { getDict } from "./i18n";

/** Как бренды набирают по-русски: «диор», «керастаз» находят Dior и Kérastase */
const ALIASES: Record<string, string> = {
  "Armani Beauty": "армани",
  "Bath & Body Works": "бас энд боди ворк бат",
  "Bobbi Brown": "бобби браун боби",
  Burberry: "барберри бербери",
  "Charlotte Tilbury": "шарлотта тилбери шарлот",
  "Color Wow": "колор вау",
  Dior: "диор",
  Keune: "кене кюне койне",
  Kérastase: "керастаз керастас",
  Lilac: "лилак",
  "Make Up For Ever": "мейкап форевер мэйк ап фор эвер",
  "Makeup by Mario": "марио мейкап бай",
  Medik8: "медик8 медикейт",
  "Patrick Ta": "патрик та",
  "Tom Ford": "том форд",
  "Too Faced": "ту фейсд фэйсд",
  "Vivienne Sabo": "вивьен сабо вивьенн",
  YSL: "ив сен лоран сан ysl yves saint laurent исл",
  Chanel: "шанель",
  "L’Oréal Professionnel": "лореаль професьонель профессионал loreal",
  "L’Oréal Paris": "лореаль париж loreal",
  Anua: "ануа",
  Medicube: "медикьюб медикуб",
  Rituals: "ритуалс",
  TIGI: "тиджи тиги",
  "Paula’s Choice": "паулас чойс пола чойз paulas",
  Lancôme: "ланком",
  Hourglass: "аурглас хаурглас",
  "Louis Vuitton": "луи виттон витон",
  Gisou: "гису гисоу",
  "Sol de Janeiro": "соль де жанейро",
  "Dr. Althea": "доктор алтея альтеа dr althea",
  Rejuran: "режуран реджуран",
  Rhode: "роуд род",
  "Jo Malone London": "джо малон",
  Valentino: "валентино",
  Guerlain: "герлен",
  "Sen Sulu": "сен сулу",
  "Parfums de Marly": "парфюм де марли",
  Kilian: "килиан",
  Prada: "прада",
  "VT Cosmetics": "вт косметикс",
  Initio: "инитио",
  Biodance: "биоданс",
  "Round Lab": "раунд лаб",
  "Dolce & Gabbana": "дольче габбана",
  Hermès: "эрмес гермес hermes",
  "Sephora Favorites": "сефора",
  Oribe: "орибе",
  Amouage: "амуаж",
  Byredo: "байредо",
  Gucci: "гуччи",
  "Comfort Zone": "комфорт зон",
  Caudalie: "кодали",
  "Huda Beauty": "худа бьюти",
  "Rare Beauty": "рэйр реар бьюти",
  Benefit: "бенефит",
  "Le Labo": "ле лабо",
  Dyson: "дайсон",
  Bioderma: "биодерма",
  Bioré: "биоре",
  Püsy: "пюси pusy",
  "Victoria’s Secret": "виктория сикрет victorias",
  "Maison Francis Kurkdjian": "мезон франсис куркджан mfk баккара",
  "Estée Lauder": "эсте лаудер",
  Shiseido: "шисейдо",
  "Kiehl’s": "килс кильс kiehls",
  "Beauty of Joseon": "бьюти оф чосон джосон",
  SKIN1004: "скин1004",
  "d’Alba": "дальба dalba",
  Laneige: "ланейж",
  NARS: "нарс",
  Sheglam: "шеглам",
  Erborian: "эрбориан",
  Olaplex: "олаплекс",
  Creed: "крид",
  Givenchy: "живанши",
  "Dr.Jart+": "доктор джарт",
  Tarte: "тарт",
  "Laura Mercier": "лаура мерсье",
  Chloé: "хлоя хлое",
  "Tiffany & Co.": "тиффани",
  "Ex Nihilo": "экс нихило",
  Clarins: "кларанс",
  Clinique: "клиник",
  "La Mer": "ла мер",
  CeraVe: "цераве серави",
  Elemis: "элемис",
  "Fenty Beauty": "фенти",
  Maybelline: "мейбелин",
  "Balmain Hair": "бальман",
  "La Roche-Posay": "ля рош позе",
  Nuxe: "нюкс",
  "The Ordinary": "ординари",
  Rabanne: "рабанн пако",
  "Bottega Veneta": "боттега венета",
  Diptyque: "диптик",
  Rowenta: "ровента",
  BaByliss: "бебилис бэбилис",
  Bvlgari: "булгари",
  "Gentle Monster": "джентл монстр",
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’ʻʼ'`]/g, "");

/** Есть ли слово в тексте; у длинных слов не смотрим на окончание: «помады» найдёт «помада» */
const hit = (text: string, word: string) => text.includes(word) || (word.length >= 5 && text.includes(word.slice(0, -1)));

/** Товары, где встречаются все слова запроса; сначала совпадения в бренде и названии, потом в описании */
export function searchProducts(list: ProductWithImages[], query: string): ProductWithImages[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list
    .map((p) => {
      const title = norm(`${p.brand} ${ALIASES[p.brand] ?? ""} ${p.name}`);
      const rest = norm(`${getDict("ru").categories[p.category]} ${getDict("uz").categories[p.category]} ${p.description.ru} ${p.description.uz}`);
      let score = 0;
      for (const w of words) {
        if (hit(title, w)) score += ` ${title}`.includes(` ${w}`) ? 3 : 2;
        else if (w.length > 2 && hit(rest, w)) score += 1;
        else return { p, score: 0 };
      }
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}
