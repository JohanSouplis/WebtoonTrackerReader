import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";

const ASSETS = new URL("../src/assets/", import.meta.url);
const PNG_SIZES = [16, 32, 48, 128];
const FAVICON_SIZES = [16, 32, 48];
const HEADER_LENGTH = 6;
const ENTRY_LENGTH = 16;

const logo = await readFile(new URL("logo.svg", ASSETS), "base64");
const browser = await chromium.launch({
  executablePath: process.env["PW_CHROMIUM_PATH"] || undefined,
});
const page = await browser.newPage();
const pngs = new Map();
for (const size of PNG_SIZES) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0"><img style="display:block" width="${size}" height="${size}" src="data:image/svg+xml;base64,${logo}"></body>`,
  );
  await page.locator("img").evaluate((image) => image.decode());
  pngs.set(size, await page.screenshot({ omitBackground: true }));
}
await browser.close();

const header = Buffer.alloc(HEADER_LENGTH);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(FAVICON_SIZES.length, 4);
let offset = HEADER_LENGTH + ENTRY_LENGTH * FAVICON_SIZES.length;
const entries = FAVICON_SIZES.map((size) => {
  const entry = Buffer.alloc(ENTRY_LENGTH);
  entry.writeUInt8(size, 0);
  entry.writeUInt8(size, 1);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngs.get(size).length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += pngs.get(size).length;
  return entry;
});

await writeFile(
  new URL("favicon.ico", ASSETS),
  Buffer.concat([
    header,
    ...entries,
    ...FAVICON_SIZES.map((size) => pngs.get(size)),
  ]),
);
for (const [size, png] of pngs) {
  const name = size === 128 ? "icone.png" : `icone-${size}.png`;
  await writeFile(new URL(name, ASSETS), png);
}
