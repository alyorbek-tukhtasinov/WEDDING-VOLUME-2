// Yangi yil tabrik shablonlari — brauzer sinovi (Playwright + SwiftShader, GPU'siz serverda WebGL2).
//   PLAYWRIGHT_BROWSERS_PATH=/opt/taklifnoma/browsers node scripts/e2e-ny.mjs [qorli,…] [--out dir]
// Har shablon: demo sayt yig'iladi → ochiladi → «Tabrikni ochish» → animatsiya oxirigacha → konsolda xato yo'q,
// draw call ≤ 150, tabrik kartasi ko'rinadi. 360×800 va 430×932 da skrinshot; sokin rejim (reduced motion) alohida.
// Eslatma: SwiftShader fps'i haqiqiy telefonni ko'rsatmaydi — fps ni telefonda ?debug=1 bilan o'lchang.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { NY_TEMPLATES } from '../src/lib/newyear.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > -1 ? process.argv[i + 1] : '';
};
const OUT = path.resolve(arg('out') || path.join(os.tmpdir(), 'ny-e2e'));
const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : NY_TEMPLATES.filter((t) => t.ready).map((t) => t.id);
const SIZES = [
  [360, 800],
  [430, 932],
];
const MAX_DRAW = 150;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };

function serve(dir) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

let failed = 0;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const id of only) {
  const tpl = NY_TEMPLATES.find((t) => t.id === id);
  const dist = path.join(OUT, `site-${id}`);
  const b = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: { ...process.env, WEDDING: tpl.demo }, encoding: 'utf8' });
  if (b.status !== 0) {
    console.log(`✖ ${id}: yig'ilmadi\n${b.stderr}`);
    failed++;
    continue;
  }
  const srv = await serve(dist);
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const runs = [...SIZES.map(([w, h]) => ({ w, h, calm: false })), { w: 360, h: 800, calm: true }];
  for (const r of runs) {
    const ctx = await browser.newContext({ viewport: { width: r.w, height: r.h }, deviceScaleFactor: 2, reducedMotion: r.calm ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
    page.on('pageerror', (e) => errors.push(e.message));
    const tag = `${id}-${r.w}x${r.h}${r.calm ? '-sokin' : ''}`;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    await page.click('.ny-btn, .tt-btn, #yoq, #och');
    const ok = await page.waitForFunction(() => globalThis.__nyStats?.done, null, { timeout: 120000 }).then(() => true, () => false);
    // «Yangi yil osmoni»: maktub pastda — sahifa surilganda ochiladi
    await page.evaluate(() => document.querySelector('#xat')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1600);
    const st = await page.evaluate(() => globalThis.__nyStats);
    const cardVisible = await page.evaluate(() => Number(getComputedStyle(document.querySelector('.ny-card, .tt-letter.is-done')).opacity) > 0.95);
    await page.screenshot({ path: path.join(OUT, `${tag}.png`) });
    const probs = [];
    if (!ok) probs.push('animatsiya tugamadi');
    if (errors.length) probs.push(`konsol xatolari: ${errors.join(' | ')}`);
    if (st?.errors?.length) probs.push(`sahna xatolari: ${st.errors.join(' | ')}`);
    if (!(st?.drawCalls > 0)) probs.push('kadr chizilmadi');
    if (st?.drawCalls > MAX_DRAW) probs.push(`draw call ${st.drawCalls} > ${MAX_DRAW}`);
    if (!cardVisible) probs.push('tabrik kartasi koʻrinmadi');
    if (probs.length) failed++;
    console.log(`${probs.length ? '✖' : '✔'} ${tag}: ${st?.backend} · ${st?.tier} · draw ${st?.drawCalls} · ${st?.frames} kadr · ${((Date.now() - t0) / 1000).toFixed(0)} s${probs.length ? `\n   ${probs.join('\n   ')}` : ''}`);
    await ctx.close();
  }
  srv.close();
}
await browser.close();
console.log(`\nSkrinshotlar: ${OUT}`);
process.exit(failed ? 1 : 0);
