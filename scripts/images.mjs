/*
  Подготовка фотографий клиники.

  Исходники: raw/<имя>.jpg — снимки с Pexels (свободная лицензия).
  Результат: public/img/<имя>-<ширина>.webp + src/data/images.ts

  Для каждого снимка:
  1. кадрирует под нужную пропорцию по «интересной» области;
  2. режет на два размера и жмёт в WebP;
  3. считает размытую превьюшку шириной 20 px в base64 — она стоит
     в разметке фоном и видна мгновенно, пока грузится настоящее фото;
  4. пишет манифест со всеми размерами, srcset и alt.

  Запуск: npm run images
*/
import sharp from "sharp";
import { mkdir, writeFile, readdir, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const RAW = "raw";
const OUT = "public/img";
const DATA = "src/data/images.ts";
const QUALITY = 76;

const PHOTOS = [
  { name: "hero", ratio: 3 / 4, widths: [700, 1200], alt: "Врач показывает пациенту снимок зубов на экране" },
  { name: "explain", ratio: 4 / 5, widths: [560, 1000], alt: "Стоматолог объясняет план лечения на макете челюсти" },
  { name: "model", ratio: 1, widths: [520, 900], alt: "Макет челюсти в руках врача" },
  { name: "care", ratio: 4 / 3, widths: [560, 1000], alt: "Лечение зуба под увеличением" },
  { name: "child", ratio: 4 / 3, widths: [560, 1000], alt: "Ребёнок на приёме у стоматолога" },
  { name: "whitening", ratio: 4 / 3, widths: [560, 1000], alt: "Процедура отбеливания зубов" },
  { name: "hygiene", ratio: 4 / 3, widths: [560, 1000], alt: "Профессиональная гигиена полости рта" },
  { name: "doc-1", ratio: 4 / 5, widths: [420, 760], alt: "Врач-стоматолог клиники «Эмаль»" },
  { name: "doc-2", ratio: 4 / 5, widths: [420, 760], alt: "Врач-стоматолог клиники «Эмаль»" },
  { name: "doc-3", ratio: 4 / 5, widths: [420, 760], alt: "Врачи клиники «Эмаль» на приёме" },
  { name: "room", ratio: 16 / 9, widths: [800, 1440], alt: "Кабинет клиники «Эмаль»" },
];

/** Размытая превьюшка: 20 px по ширине, уходит в разметку строкой base64. */
async function lqip(input, ratio) {
  const w = 20;
  const buf = await sharp(input)
    .resize(w, Math.round(w / ratio), { fit: "cover", position: "attention" })
    .blur(1.2)
    .webp({ quality: 30 })
    .toBuffer();
  return `data:image/webp;base64,${buf.toString("base64")}`;
}

await mkdir(OUT, { recursive: true });
await mkdir(path.dirname(DATA), { recursive: true });

// Чистим прошлый прогон, чтобы переименованные файлы не оставались мусором.
if (existsSync(OUT)) {
  for (const f of await readdir(OUT)) {
    if (f.endsWith(".webp")) await unlink(path.join(OUT, f));
  }
}

const manifest = {};

for (const photo of PHOTOS) {
  const src = path.join(RAW, `${photo.name}.jpg`);
  if (!existsSync(src)) {
    console.log(`пропуск: нет ${src}`);
    continue;
  }

  const sources = [];
  for (const w of photo.widths) {
    const h = Math.round(w / photo.ratio);
    const file = `${photo.name}-${w}.webp`;
    await sharp(src)
      .resize(w, h, { fit: "cover", position: "attention" })
      .webp({ quality: QUALITY })
      .toFile(path.join(OUT, file));
    sources.push({ w, src: `/img/${file}` });
  }

  const largest = sources[sources.length - 1];
  manifest[photo.name] = {
    src: largest.src,
    width: largest.w,
    height: Math.round(largest.w / photo.ratio),
    srcset: sources.map((s) => `${s.src} ${s.w}w`).join(", "),
    blur: await lqip(src, photo.ratio),
    alt: photo.alt,
  };
  console.log(`${photo.name}: ${photo.widths.join(", ")}`);
}

const body = `// СГЕНЕРИРОВАН скриптом scripts/images.mjs — не править руками.
// Пересобрать: npm run images

export type Picture = {
  src: string;
  width: number;
  height: number;
  srcset: string;
  blur: string;
  alt: string;
};

export const images = ${JSON.stringify(manifest, null, 2)} satisfies Record<string, Picture>;

export type ImageKey = keyof typeof images;
`;

await writeFile(DATA, body, "utf8");
console.log(`\nманифест: ${DATA} (${Object.keys(manifest).length} снимков)`);
