// Yangi yil tabrigi uchun OG rasm (havola ulashilganda chiqadigan 1200×630 surat): shablon foni + ism.
// Serverda Chromium (playwright-core, video xizmati uchun o'rnatilgan) bilan chiziladi.
//   node scripts/ny-og.js <shablon> "<Ism>" <chiqish.jpg>
//   node scripts/ny-og.js --defaults        — public/images/og-<shablon>.jpg (ismsiz, umumiy)
// Fon: public/images/ny/<shablon>-bg.jpg (sahnaning o'zidan bir marta olingan skrinshot).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NY_TEMPLATES } from '../src/lib/newyear.js';
import { scriptSafe } from '../src/lib/i18n.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fileUrl = (p) => `file://${p}`;

function html({ template, name }) {
  const t = NY_TEMPLATES.find((x) => x.id === template) || NY_TEMPLATES[0];
  const bg = path.join(ROOT, 'public', 'images', 'ny', `${t.id}-bg.jpg`);
  const fonts = path.join(ROOT, 'templates', '_ny', 'fonts');
  const hasBg = fs.existsSync(bg);
  if (t.id === 'tutun' && hasBg) return htmlTutun({ bg, name });
  if (t.id === 'nyosmon' && hasBg) return htmlOsmon({ bg, name });
  if (UCH_OLCHAM[t.id] && hasBg) return htmlUchOlcham({ id: t.id, title: t.title, bg, name });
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

/** «Tutun yozgan ism»: ism sahnadagidek osmonda, tutun ustida turadi (fonda tutun bor, ism yo'q) */
function htmlTutun({ bg, name }) {
  const fonts = path.join(ROOT, 'templates', 'tutun', 'fonts');
  const f = (n) => fileUrl(path.join(fonts, n));
  const kiril = /[\u0400-\u04FF]/.test(name);
  const text = name.replace(/ʻ/g, '‘').replace(/ʼ/g, '’');
  const top = name ? (kiril ? 'Янги йилингиз муборак,' : 'Yangi yilingiz muborak,') : 'Osmonga yozilgan';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:I;src:url('${f('ism.woff2')}')}
@font-face{font-family:K;src:url('${f(/[\u0490-\u04FF]/.test(name) ? 'ism-kiril2.woff2' : 'ism-kiril.woff2')}')}
@font-face{font-family:S;src:url('${f('sarlavha.woff2')}');unicode-range:U+0000-03FF}
@font-face{font-family:S;src:url('${f('matn.woff2')}');unicode-range:U+0400-04FF}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#4a3268}
.bg{position:absolute;inset:0;background:url('${fileUrl(bg)}') center/cover}
.txt{position:absolute;left:0;right:0;top:34px;height:330px;display:grid;align-content:center;justify-items:center;text-align:center;color:#fff4e3}
.top{font:46px/1 S,Georgia,serif;color:#ffe7cb}
.name{display:inline-block;padding:6px 40px 18px;white-space:nowrap;font:210px/1.12 ${kiril ? 'K' : 'I'},cursive;text-shadow:0 0 5px rgba(255,244,227,.55),0 0 26px rgba(255,214,200,.75),0 0 70px rgba(255,190,190,.55)}
</style></head><body><div class="bg"></div><div class="txt"><div class="top">${top}</div><div class="name">${esc(name ? text : 'Yangi yil tabrigi')}</div></div>
<script>const n=document.querySelector('.name');document.fonts.ready.then(()=>{const w=n.scrollWidth;if(w>1120)n.style.fontSize=Math.floor(210*1120/w)+'px'})</script></body></html>`;
}

/** «Yangi yil osmoni»: ism yulduzli osmonda, qo'lyozma shriftda; pastda yoniq archa */
function htmlOsmon({ bg, name }) {
  const f = (n) => fileUrl(path.join(ROOT, 'templates', 'osmon', 'fonts', n));
  const kiril = /[\u0400-\u04FF]/.test(name);
  const text = scriptSafe(name.replace(/ʻ/g, '‘').replace(/ʼ/g, '’'));
  const top = name ? (kiril ? 'Янги йил муборак' : 'Yangi yil muborak') : 'Yaqiningiz uchun shaxsiy tabrik';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:G;src:url('${f('great-vibes.woff2')}')}
@font-face{font-family:G;src:url('${f('great-vibes-cyr.woff2')}');unicode-range:U+0400-045F}
@font-face{font-family:G;src:url('${f('great-vibes-cyr-ext.woff2')}');unicode-range:U+0460-04FF}
@font-face{font-family:C;src:url('${f('cormorant-italic.woff2')}')}
@font-face{font-family:C;src:url('${f('cormorant-italic-cyr.woff2')}');unicode-range:U+0400-045F}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0b1434}
.bg{position:absolute;inset:0;background:url('${fileUrl(bg)}') center/cover}
.txt{position:absolute;left:0;right:0;top:26px;height:300px;display:grid;align-content:center;justify-items:center;text-align:center;color:#fff6e0}
.top{font:italic 54px/1 C,Georgia,serif}
.name{padding:4px 40px 14px;white-space:nowrap;font:176px/1.15 G,cursive;text-shadow:0 0 6px rgba(200,218,255,.8),0 0 34px rgba(150,180,255,.75)}
</style></head><body><div class="bg"></div><div class="txt"><div class="top">${top}</div><div class="name">${esc(name ? text : 'Yangi yil osmoni')}</div></div>
<script>const n=document.querySelector('.name');document.fonts.ready.then(()=>{const w=n.scrollWidth;if(w>1120)n.style.fontSize=Math.floor(176*1120/w)+'px'})</script></body></html>`;
}

/** 3D saytlar (globus, sovga, milliy): sahna o'ngda, ism chapda — har birining o'z shrifti va rangida */
const UCH_OLCHAM = {
  globus: { shrift: 'yeseva-one', vazn: 400, chap: 6, fon: '#160c08', matn: '#fff1da', ism: '#ffd48a', parda: 'linear-gradient(90deg,rgba(18,8,4,.82),rgba(18,8,4,.6) 42%,rgba(18,8,4,0) 66%)', soya: '0 3px 26px rgba(0,0,0,.7)' },
  sovga: { shrift: 'nunito', vazn: 900, fon: '#e9dcf4', matn: '#3a1152', ism: '#d81b72', parda: 'none', soya: 'none' },
  milliy: { shrift: 'philosopher', vazn: 700, fon: '#e8d6dc', matn: '#14235f', ism: '#a32a1c', karta: 'background:#fffbef;outline:3px solid #d9ab4a;outline-offset:-20px;border:11px solid #14235f;box-shadow:0 24px 60px rgba(40,20,50,.35)', parda: 'none', soya: 'none' },
};
function htmlUchOlcham({ id, title, bg, name }) {
  const u = UCH_OLCHAM[id];
  const f = (n) => fileUrl(path.join(ROOT, 'templates', id, 'fonts', `${u.shrift}-${n}-${u.vazn}.woff2`));
  const ha = path.join(ROOT, 'templates', id, 'fonts', `${u.shrift}-ha-${u.vazn}.woff2`); // shriftda yo'q «ҳ»
  const kiril = /[\u0400-\u04FF]/.test(name);
  const ism = esc((name || title).replace(/ʻ/g, '‘').replace(/ʼ/g, '’'));
  const top = name ? (kiril ? 'Янги йил муборак' : 'Yangi yil muborak') : 'Yangi yil tabrigi';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:F;src:url('${f('latin')}')}
@font-face{font-family:F;src:url('${f('cyrillic')}');unicode-range:U+0400-045F,U+0490-0491}
@font-face{font-family:F;src:url('${f('cyrillic-ext')}');unicode-range:U+0460-048F,U+0492-052F}
${fs.existsSync(ha) ? `@font-face{font-family:F;src:url('${fileUrl(ha)}');unicode-range:U+04B2-04B3}` : ''}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:${u.fon}}
.bg{position:absolute;inset:0;background:url('${fileUrl(bg)}') center/cover}
.parda{position:absolute;inset:0;background:${u.parda}}
.txt{position:absolute;left:${u.chap || 48}px;top:0;bottom:0;margin:auto;box-sizing:border-box;width:590px;height:${u.karta ? 400 : 500}px;display:grid;align-content:center;justify-items:center;text-align:center;color:${u.matn};font-family:F,sans-serif;font-weight:${u.vazn};text-shadow:${u.soya};${u.karta || ''}}
.top{font-size:46px;line-height:1.1}
.name{margin-top:18px;max-width:510px;font-size:150px;line-height:1.02;color:${u.ism}}
</style></head><body><div class="bg"></div><div class="parda"></div><div class="txt"><div class="top">${top}</div><div class="name">${ism}</div></div>
<script>const n=document.querySelector('.name');document.fonts.ready.then(()=>{for(let s=150;s>40&&(n.scrollWidth>510||n.offsetHeight>240);s-=2)n.style.fontSize=s+'px'})</script></body></html>`;
}

/** OG rasmni yasash. Xato bo'lsa — tashlaydi (chaqiruvchi o'zi hal qiladi). */
export async function renderNyOg({ template, name = '', out }) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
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
