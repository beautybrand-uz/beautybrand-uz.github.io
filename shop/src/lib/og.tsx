import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getDict, isLocale, type Locale } from "@/lib/i18n";

/** Обложка ссылки в Telegram, WhatsApp и соцсетях: /og/ru.jpg и /og/uz.jpg. Рисуется при сборке сайта. */
const W = 1200;
const H = 630;
const TABLE = 118; // высота столешницы
const SCALE = 1.36; // пикселей в миллиметре: товары стоят в настоящем соотношении размеров

/** Те же вырезанные фото, что на первом экране (brand/vanity): файл и высота в миллиметрах */
const ITEMS: [file: string, mm: number][] = [
  ["guerlain-abeille", 189],
  ["ct-kissing", 99],
  ["estee-double-wear", 118],
  ["oribe-color", 162],
  ["ysl-blush", 90],
  ["sultane-lotion", 172],
  ["gisou-honey", 66],
  ["bobbi-luxe", 96],
  ["kerastase-night", 172],
];

const TITLE: Record<Locale, [string, string]> = {
  ru: ["Оригинальная косметика", "со всего мира"],
  uz: ["Butun dunyodan", "original kosmetika"],
};

async function font(pkg: string, file: string) {
  const res = await fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${pkg}@5.2.5/files/${pkg}-${file}-normal.woff`);
  if (!res.ok) throw new Error(`Шрифт ${pkg} ${file}: ${res.status}`);
  return res.arrayBuffer();
}

async function item([file, mm]: [string, number]) {
  const webp = await readFile(join(process.cwd(), "public/brand/vanity", `${file}.webp`));
  const { data, info } = await sharp(webp).png().toBuffer({ resolveWithObject: true });
  const height = Math.round(mm * SCALE);
  return { file, src: `data:image/png;base64,${data.toString("base64")}`, height, width: Math.round((height * info.width) / info.height) };
}

async function draw(lang: Locale) {
  const [latin, latinExt, cyrillic, script] = await Promise.all([
    font("jost", "latin-500"),
    font("jost", "latin-ext-500"),
    font("jost", "cyrillic-500"),
    font("great-vibes", "latin-400"),
  ]);
  const items = await Promise.all(ITEMS.map(item));
  const png = await new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#f9f7f0", color: "#2a1a15", fontFamily: "Jost, JostExt, JostCyr" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H - TABLE, backgroundImage: "linear-gradient(250deg, #ecc7b8, #dba899 52%, #d39c8e)" }} />
        <div style={{ position: "absolute", left: 0, top: 260, width: W, height: H - TABLE - 260, backgroundImage: "linear-gradient(to top, rgba(126,47,68,0.2), rgba(126,47,68,0))" }} />
        <div style={{ position: "absolute", left: 56, right: 56, top: 34, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <span style={{ fontFamily: "Script", fontSize: 66, lineHeight: 1.1 }}>Beautybrand</span>
            <span style={{ marginLeft: 12, width: 42, height: 42, borderRadius: 21, background: "#cfae78", color: "#4a3214", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>UZ</span>
          </div>
          <span style={{ fontSize: 26 }}>{getDict(lang).hero.facts.join("  ·  ")}</span>
        </div>
        <div style={{ position: "absolute", left: 56, top: 128, display: "flex", flexDirection: "column", fontSize: 80, lineHeight: 1.06, letterSpacing: -2 }}>
          <span>{TITLE[lang][0]}</span>
          <span>{TITLE[lang][1]}</span>
        </div>
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 62, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          {items.map(({ file, src, width, height }) => (
            // eslint-disable-next-line @next/next/no-img-element -- рисуется в файл, а не на страницу
            <img key={file} src={src} alt="" width={width} height={height} />
          ))}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Jost", data: latin, weight: 500 },
        { name: "JostExt", data: latinExt, weight: 500 },
        { name: "JostCyr", data: cyrillic, weight: 500 },
        { name: "Script", data: script, weight: 400 },
      ],
    },
  ).arrayBuffer();
  // JPEG в несколько раз легче PNG: тяжёлые обложки WhatsApp не показывает
  return sharp(Buffer.from(png)).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const lang = (await params).file.replace(".jpg", "");
  if (!isLocale(lang)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await draw(lang)), { headers: { "Content-Type": "image/jpeg" } });
}
