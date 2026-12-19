// Sahna qatlamlarini qayta chizish: sahna.html (kanvasda guash) → PNG qatlamlar → kesilgan WebP (../assets).
//   PLAYWRIGHT_BROWSERS_PATH=/opt/taklifnoma/browsers node templates/tutun/art/qatlamlar.mjs
// Oxirida chiqadigan qutilar (x, y, en, bo'y) o'zgarsa — ../scene.ts dagi ART ni ham yangilang.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(HERE, '..', 'assets');
const RAW = fs.mkdtempSync(path.join(os.tmpdir(), 'tutun-'));
const K = 1.5; // sahna.html dagi aniqlik
const OY = 440; // tepadagi qo'shimcha osmon
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
page.on('pageerror', (e) => {
  console.error(e.message);
  process.exit(1);
});
await page.exposeFunction('save', (name, url) => fs.writeFileSync(path.join(RAW, `${name}.png`), Buffer.from(url.split(',')[1], 'base64')));
await page.goto(`file://${path.join(HERE, 'sahna.html')}`);
await page.waitForFunction('window.done===true', null, { timeout: 540000 });
await browser.close();

/** Shu balandlikdan pasti boshqa qatlam ortida qoladi */
const CUT = { m1: 1420, m2: 1420, mid: 1760 };
for (const name of ['sky', 'm1', 'm2', 'mid', 'dark', 'lit', 'foxb', 'foxh', 'fg']) {
  const src = path.join(RAW, `${name}.png`);
  let box;
  if (name === 'sky') box = { left: 0, top: 0, width: 1620, height: (1300 + OY) * K };
  else if (name === 'lit') box = { left: 330 * K, top: (1150 + OY) * K, width: 640 * K, height: 600 * K };
  else {
    const { data, info } = await sharp(src).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    let [x0, y0, x1, y1] = [info.width, info.height, 0, 0];
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++)
        if (data[y * info.width + x] > 6) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    if (CUT[name]) y1 = Math.min(y1, (CUT[name] + OY) * K);
    x0 = Math.max(0, x0 - 3);
    y0 = Math.max(0, y0 - 3);
    x1 = Math.min(info.width - 1, x1 + 3);
    y1 = Math.min(info.height - 1, y1 + 3);
    box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  }
  for (const k of Object.keys(box)) box[k] = Math.round(box[k]);
  let img = sharp(src).extract(box);
  if (name === 'sky') img = img.flatten().resize(1080);
  await img.webp({ quality: name === 'sky' ? 84 : 86, alphaQuality: 90, effort: 5 }).toFile(path.join(OUT, `${name}.webp`));
  console.log(name, [box.left / K, box.top / K - OY, box.width / K, box.height / K].map((v) => +v.toFixed(2)));
}
fs.rmSync(RAW, { recursive: true, force: true });
