// O'z serverimizda (VPS) barcha taklifnomalar uchun bitta API jarayoni.
// Statik saytlarni nginx o'zi beradi; /api/* so'rovlarini esa shu yerga yo'naltiradi va
// taklifnoma nomini X-Wedding-Slug sarlavhasida yuboradi (manzildan: <nom>.<domen>).
// Jarayon faqat 127.0.0.1 da tinglaydi — sarlavhani tashqaridan soxtalashtirib bo'lmaydi.
//
// Muhit o'zgaruvchilari (/etc/taklifnoma/env):
//   REDIS_URL (yoki Upstash REST o'zgaruvchilari) — api/_lib/store.js ga qarang
//   ADMIN_PASSWORD__<NOM> — har mijozning admin paroli, masalan ADMIN_PASSWORD__SALIMBOY_JASMINAXON
//   SITES_DIR — yig'ilgan saytlar papkasi (sites/<nom>/index.html), PORT — standart 3190
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requestContext } from '../api/_lib/context.js';
import { SLUG_RE } from '../api/_lib/slug.js';
import rsvp from '../api/rsvp.js';
import wishes from '../api/wishes.js';
import settings from '../api/settings.js';
import admin from '../api/admin.js';
import { panelHandler, PANEL_SLUG } from './panel.js';
import { appHandler } from './app-api.js';
import { instagramHandler, startInstagram } from './instagram.js';
import { smsHandler } from './payments.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITES_DIR = path.resolve(process.env.SITES_DIR || path.join(ROOT, 'sites'));
const PORT = Number(process.env.PORT) || 3190;
const HANDLERS = { rsvp, wishes, settings, admin };

export const passwordVar = (slug) => `ADMIN_PASSWORD__${slug.toUpperCase().replace(/-/g, '_')}`;

const siteExists = (slug) => fs.existsSync(path.join(SITES_DIR, slug, 'index.html'));
// To'xtatilgan sayt (to'lov kutilmoqda) — javoblar/tilaklar/admin ham yopiq (scripts/build-all.js)
const sitePaused = (slug) => fs.existsSync(path.join(SITES_DIR, slug, '.paused'));

function fail(res, status, error) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ ok: false, error }));
}

export const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const slug = String(req.headers['x-wedding-slug'] || '').trim().toLowerCase();

  // Boshqaruv paneli (boshqaruv.<domen>) — faqat /api/panel/*
  if (slug === PANEL_SLUG) {
    // Telegram Mini App (mijozlar) — o'z kirish tekshiruvi bilan (Telegram imzosi)
    const app = /^\/api\/panel\/app\/([a-z]+)\/?$/.exec(pathname);
    if (app) {
      return appHandler(req, res, app[1]).catch((err) => {
        console.error('Mini App:', err);
        if (!res.headersSent) fail(res, 500, 'server_error');
      });
    }
    // Instagram Direct webhook'i (Meta chaqiradi; imzo instagram.js da tekshiriladi)
    if (pathname === '/api/panel/instagram') {
      return instagramHandler(req, res).catch((err) => {
        console.error('Instagram:', err);
        if (!res.headersSent) fail(res, 500, 'server_error');
      });
    }
    // Karta SMS'lari (admin telefoni yuboradi; kalit payments.js da tekshiriladi)
    if (pathname === '/api/panel/sms') {
      return smsHandler(req, res).catch((err) => {
        console.error('SMS:', err);
        if (!res.headersSent) fail(res, 500, 'server_error');
      });
    }
    const m = /^\/api\/panel\/([a-z]+)\/?$/.exec(pathname);
    if (!m || !siteExists(PANEL_SLUG)) return fail(res, 404, 'not_found');
    return panelHandler(req, res, m[1]).catch((err) => {
      console.error('Panel:', err);
      if (!res.headersSent) fail(res, 500, 'server_error');
    });
  }

  const name = pathname.replace(/^\/api\/|\/+$/g, '');
  const handler = Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;
  if (!pathname.startsWith('/api/') || !handler) return fail(res, 404, 'not_found');
  if (!SLUG_RE.test(slug) || !siteExists(slug)) return fail(res, 404, 'unknown_wedding');
  // nginx har so'rovga X-Real-IP qo'yadi; u yo'q bo'lsa — serverning o'zidagi tekshiruv (deploy health-check),
  // u to'xtatilgan saytga tushib qolsa ham deploy muvaffaqiyatsiz deb qaytarilmasin
  if (sitePaused(slug) && req.headers['x-real-ip']) return fail(res, 403, 'site_paused');

  // Parol faqat shu mijozniki: umumiy ADMIN_PASSWORD ataylab ishlatilmaydi,
  // aks holda bir mijoz paroli bilan boshqasining javoblarini ko'rish mumkin bo'lardi.
  const ctx = { slug, adminPassword: process.env[passwordVar(slug)] || '' };
  requestContext.run(ctx, async () => {
    try {
      await handler(req, res);
    } catch (err) {
      console.error(`[${slug}] /api/${name} xatosi:`, err);
      if (!res.headersSent) fail(res, 500, 'server_error');
      else res.end();
    }
  });
});

server.requestTimeout = 20_000;
server.headersTimeout = 10_000;

// Test paytida import qilinsa — o'zi ishga tushmaydi.
// realpath: serverda /opt/taklifnoma/current (symlink) orqali ishga tushiriladi.
const isMain = () => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (process.argv[1] && isMain()) {
  server.listen(PORT, '127.0.0.1', () => {
    const sites = fs.existsSync(SITES_DIR) ? fs.readdirSync(SITES_DIR).filter((s) => s !== PANEL_SLUG && siteExists(s)) : [];
    console.log(`Taklifnoma API: http://127.0.0.1:${PORT} — ${sites.length} ta sayt (${SITES_DIR})`);
    for (const slug of sites) {
      if (!process.env[passwordVar(slug)]) console.log(`  ! ${slug}: ${passwordVar(slug)} berilmagan — /admin ochilmaydi`);
    }
    startInstagram();
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
