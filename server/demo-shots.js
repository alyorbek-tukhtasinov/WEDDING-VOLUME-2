// Botdagi «👀 Namunalar» uchun rasmlar: har namunaning kirish ekrani va bosh sahifasi yonma-yon, bitta JPEG.
// Natija: server/demo-shots/<shablon>.jpg (repo'da saqlanadi; server/ papkasi saytlar yig'ilishiga ta'sir qilmaydi).
// Bosh sahifa ko'rinishi o'zgarsa yoki yangi shablon qo'shilsa — kompyuterda bir marta ishga tushiriladi:
//   node server/demo-shots.js            — hammasi
//   node server/demo-shots.js osmon tort — faqat shular
// Kerak: npm ci va Chromium (playwright-core; boshqa joyda bo'lsa — CHROMIUM_PATH=/yo'l/chrome).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEMOS, shotFile } from './demos.js';
import { launch, shootSite } from '../scripts/cover.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function shoot(browser, { id, slug }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `namuna-${id}-`));
  const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  try {
    const r = spawnSync(process.execPath, [vite, 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: { ...process.env, WEDDING: slug }, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${slug} yig'ilmadi: ${r.stderr}`);
    await shootSite(browser, { id, dir, out: shotFile(id) });
    console.log(`✔ ${id} (${Math.round(fs.statSync(shotFile(id)).size / 1024)} KB)`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const only = process.argv.slice(2);
const list = DEMOS.filter((d) => !only.length || only.includes(d.id));
fs.mkdirSync(path.dirname(shotFile('x')), { recursive: true });
const browser = await launch();
let failed = 0;
const next = async () => {
  for (let d = list.shift(); d; d = list.shift()) {
    await shoot(browser, d).catch((err) => {
      failed++;
      console.error(`✖ ${d.id}: ${err.message}`);
    });
  }
};
await Promise.all([next(), next(), next()]);
await browser.close();
process.exit(failed ? 1 : 0);
