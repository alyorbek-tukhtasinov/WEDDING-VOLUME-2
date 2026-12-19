// OG rasm foni: yig'ilgan demo saytdan (?shot=bg — ismsiz yakuniy kadr) 1200×630 kesma oladi.
//   WEDDING=demo-tutun npx vite build --outDir /tmp/tutun && node templates/tutun/art/og-fon.mjs /tmp/tutun
//   keyin: node scripts/ny-og.js --defaults
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const dir = path.resolve(process.argv[2]);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const f = path.join(dir, q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0]);
  if (!f.startsWith(dir) || !fs.existsSync(f)) return s.writeHead(404).end();
  s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(s);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 645, height: 1146 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await page.goto(`http://127.0.0.1:${srv.address().port}/?shot=bg`);
await page.waitForFunction(() => globalThis.__nyStats?.done, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const shot = await page.screenshot();
await browser.close();
srv.close();
const out = path.join(ROOT, 'public/images/ny/tutun-bg.jpg');
await sharp(shot).extract({ left: 0, top: 554, width: 1290, height: 677 }).resize(1200, 630).jpeg({ quality: 88, mozjpeg: true }).toFile(out);
console.log(`✔ ${out}`);
