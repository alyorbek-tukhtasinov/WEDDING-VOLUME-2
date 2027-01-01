// Taklifnoma muqovasi: saytning kirish ekrani va ismlar yozilgan bosh sahifasi yonma-yon — bitta JPEG.
//   node scripts/cover.js <nom> --out muqova.jpg     — to'langan bot sayti (DATA_DIR/built/<nom>)
// Bot buni «Taklifnomangiz tayyor» xabariga qo'yadi; namunalar rasmi ham shu kod bilan olinadi (server/demo-shots.js).
// Kerak: playwright-core + Chromium (video xizmati uchun serverda o'rnatilgan).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 405;
const H = 720;
const DPR = 1.5;

// open — kirish ekranidagi tugma (null — ekran o'rtasi bosiladi), wait — ochilgandan keyin bosh sahifa to'liq chiqquncha (ms),
// qadam — 3D yangi yil saytlari: sahna vaqti qo'lda yuritiladi (soniya), kompyuter tezligiga bog'liq emas,
// scrollTo — eng chiroyli sahnasi pastroqda bo'lsa, o'sha bo'lim
const RECIPES = {
  volume5: { wait: 6000 },
  osmon: { wait: 14000 },
  bulut: { wait: 12000 },
  suzani: { wait: 9000 },
  chimildiq: { wait: 9000 },
  saroy: { wait: 9000 },
  nyosmon: { open: 'text=Archani yoq', wait: 15000 },
  globus: { open: '#och', wait: 2500, qadam: 12 },
  sovga: { open: '#och', wait: 2500, qadam: 12 },
  milliy: { open: '#och', wait: 2500, qadam: 12 },
  tutun: { open: 'text=Chiroqni yoqish', wait: 7500 },
  yulduz: { open: 'text=Ha, menman', wait: 5000, scrollTo: '.ch--name' },
  yz: { open: null, wait: 6000 },
};
const GATE = '#gate-open, #envelope-open, #open-book';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4',
};

function serve(dir) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');
      return res.end('{"ok":true,"wishes":[],"settings":null,"enabled":false}');
    }
    if (p === '/') p = '/index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader('Content-Type', TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(srv)));
}

/** Ikki ekran → bitta rasm: fon — bosh sahifaning o'zi (xiralashtirilgan) */
async function compose(gate, hero, out) {
  const sharp = (await import('sharp')).default;
  const w = Math.round(W * DPR);
  const h = Math.round(H * DPR);
  const gap = 36;
  const width = w * 2 + gap * 3;
  const height = h + gap * 2;
  const round = (buf) =>
    sharp(buf).resize(w, h).composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="40" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
  const line = (x) => `<rect x="${x}" y="${gap}" width="${w}" height="${h}" rx="40" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>`;
  const bg = await sharp(hero).resize(Math.round(width / 8), Math.round(height / 8), { fit: 'cover' }).blur(6).modulate({ brightness: 0.8 }).toBuffer();
  await sharp(await sharp(bg).resize(width, height).toBuffer())
    .composite([
      { input: await round(gate), left: gap, top: gap },
      { input: await round(hero), left: gap * 2 + w, top: gap },
      { input: Buffer.from(`<svg width="${width}" height="${height}">${line(gap)}${line(gap * 2 + w)}</svg>`) },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(out);
}

export const launch = async () => {
  const { chromium } = await import('playwright-core');
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
};

/** Yig'ilgan sayt (dir) → muqova rasmi (out); id — shablon */
export async function shootSite(browser, { id, dir, out }) {
  const recipe = { open: GATE, wait: 5000, ...RECIPES[id] };
  const srv = await serve(dir);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.route((u) => u.hostname !== '127.0.0.1' && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), (x) => x.abort());
    await page.addInitScript(() => {
      globalThis.__TAKLIFNOMA_VIDEO__ = true; // avto-aylantirish o'chadi — bosh sahifa joyida turadi
      const st = document.createElement('style');
      st.textContent = '.ascroll,#music-toggle,.fab--music,.lang,.lang-fab,[data-lang],[class$="-langs"]{display:none!important}';
      document.addEventListener('DOMContentLoaded', () => document.head.append(st));
    });
    const yur = (s) => page.evaluate((x) => globalThis.__ny3d.qadam(x), s);
    await page.goto(`http://127.0.0.1:${srv.address().port}/${recipe.qadam ? '?qadam=1' : ''}`, { waitUntil: 'load', timeout: 60e3 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(4000);
    if (recipe.qadam) await yur(1);
    const gate = await page.screenshot({ timeout: 90e3 });
    if (recipe.open) await page.locator(recipe.open).first().evaluate((el) => el.click());
    else await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.click());
    for (let s = 0; s < (recipe.qadam || 0); s++) await yur(1);
    await page.waitForTimeout(recipe.wait);
    await page.evaluate((sel) => window.scrollTo({ top: sel ? document.querySelector(sel).offsetTop : 0, behavior: 'instant' }), recipe.scrollTo || '');
    await page.waitForTimeout(recipe.scrollTo ? 5000 : 500);
    const hero = await page.screenshot({ timeout: 90e3 });
    await compose(gate, hero, out);
  } finally {
    await ctx.close();
    srv.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  const out = process.argv[process.argv.indexOf('--out') + 1];
  const { readSite, builtDir } = await import('../server/data.js');
  let browser;
  try {
    browser = await launch();
    await shootSite(browser, { id: readSite(slug).config.template, dir: fs.realpathSync(builtDir(slug)), out: path.resolve(out) });
  } catch (err) {
    console.error(`✖ ${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
}
