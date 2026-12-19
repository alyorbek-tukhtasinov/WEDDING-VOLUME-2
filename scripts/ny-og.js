// Yangi yil tabrigi uchun OG rasm (havola ulashilganda chiqadigan 1200×630 surat): shablon foni + ism.
// Serverda Chromium (playwright-core, video xizmati uchun o'rnatilgan) bilan chiziladi.
//   node scripts/ny-og.js <shablon> "<Ism>" <chiqish.jpg>
//   node scripts/ny-og.js --defaults        — public/images/og-<shablon>.jpg (ismsiz, umumiy)
// Fon: public/images/ny/<shablon>-bg.jpg (sahnaning o'zidan bir marta olingan skrinshot).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NY_TEMPLATES } from '../src/lib/newyear.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fileUrl = (p) => `file://${p}`;

function html({ template, name }) {
  const t = NY_TEMPLATES.find((x) => x.id === template) || NY_TEMPLATES[0];
  const bg = path.join(ROOT, 'public', 'images', 'ny', `${t.id}-bg.jpg`);
  const fonts = path.join(ROOT, 'templates', '_ny', 'fonts');
  const hasBg = fs.existsSync(bg);
  const big = name ? (name.length > 14 ? 92 : 120) : 96;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:K;src:url('${fileUrl(path.join(fonts, 'kalam-700.woff2'))}');unicode-range:U+0000-02BA,U+02BC-FFFF}
@font-face{font-family:K;src:url('${fileUrl(path.join(fonts, 'onest.woff2'))}');unicode-range:U+02BB}
@font-face{font-family:B;src:url('${fileUrl(path.join(fonts, 'bricolage.woff2'))}');font-weight:600 800;unicode-range:U+0000-02BA,U+02BD-FFFF}
@font-face{font-family:B;src:url('${fileUrl(path.join(fonts, 'onest.woff2'))}');unicode-range:U+02BB-02BC}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#070b1a}
.bg{position:absolute;inset:0;background:${hasBg ? `url('${fileUrl(bg)}') center/cover` : 'radial-gradient(120% 90% at 50% 20%,#1d2f63,#070b1a 70%)'}}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,8,20,.15) 0%,rgba(5,8,20,.05) 40%,rgba(5,8,20,.78) 100%)}
.txt{position:absolute;left:0;right:0;bottom:52px;text-align:center;color:#fff;padding:0 60px}
.name{font:700 ${big}px/1 K,sans-serif;color:#ffd27a;text-shadow:0 0 30px rgba(255,190,90,.65),0 4px 18px rgba(0,0,0,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{margin-top:14px;font:800 46px/1.1 B,sans-serif;letter-spacing:-.01em;text-shadow:0 3px 16px rgba(0,0,0,.7)}
.tag{position:absolute;top:34px;left:40px;padding:10px 18px;border-radius:999px;background:rgba(8,12,30,.6);color:#e8eeff;font:600 24px B,sans-serif}
</style></head><body><div class="bg"></div><div class="shade"></div>
<div class="tag">🎄 Yangi yil tabrigi</div>
<div class="txt">${name ? `<div class="name">${esc(name)}</div><div class="sub">Yangi yilingiz bilan! Tabrikni oching ✨</div>` : `<div class="name">Yangi yil tabrigi</div><div class="sub">Yaqiningiz uchun shaxsiy tabrik sayti</div>`}</div>
</body></html>`;
}

/** OG rasmni yasash. Xato bo'lsa — tashlaydi (chaqiruvchi o'zi hal qiladi). */
export async function renderNyOg({ template, name = '', out }) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    // Sahifa faqat lokal fayllarni o'qiydi — tarmoqqa chiqish yopiq
    await page.route(/^https?:/, (r) => r.abort());
    const tmp = path.join(path.dirname(out), `.og-${process.pid}.html`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(tmp, html({ template, name }));
    try {
      await page.goto(fileUrl(tmp), { waitUntil: 'load', timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  } finally {
    await browser.close();
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [a, b, c] = process.argv.slice(2);
  if (a === '--defaults') {
    for (const t of NY_TEMPLATES) {
      if (!fs.existsSync(path.join(ROOT, 'public', 'images', 'ny', `${t.id}-bg.jpg`))) continue;
      await renderNyOg({ template: t.id, out: path.join(ROOT, 'public', 'images', `og-${t.id}.jpg`) });
      console.log(`✔ og-${t.id}.jpg`);
    }
  } else if (a && c) {
    await renderNyOg({ template: a, name: b, out: path.resolve(c) });
    console.log(`✔ ${c}`);
  } else {
    console.error('foydalanish: node scripts/ny-og.js <shablon> "<Ism>" <chiqish.jpg> | --defaults');
    process.exit(2);
  }
}
