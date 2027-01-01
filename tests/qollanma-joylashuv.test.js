// Video qo'llanma (admin qo'yadi) va to'yxona joylashuvi (manzildan keyingi savol)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const ADMIN = { id: 900, first_name: 'Admin' };
const calls = [];
let srv, bot, data, upd = 0, failVideo = false;
before(async () => {
  srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      const method = req.url.split('/').pop();
      const json = /json/.test(req.headers['content-type'] || '');
      calls.push({ method, body: json && b ? JSON.parse(b) : {} });
      const bad = method === 'sendVideo' && failVideo;
      if (bad) res.statusCode = 400;
      res.end(JSON.stringify(bad ? { ok: false, error_code: 400, description: 'wrong file' } : { ok: true, result: { message_id: calls.length } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'qol-')), PANEL_WORK_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'qolw-')),
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`, BOT_TOKEN: '1:T', ADMIN_TG_IDS: '900', SITE_DOMAIN: 'x.uz', REQUIRE_SUB: '0', ADDRESS_DNS: '0',
  });
  bot = await import('../server/bot.js');
  data = await import('../server/data.js');
});
after(() => srv?.close());

const user = (id) => ({ id, first_name: 'Mijoz' });
const say = (from, text, extra = {}) => bot.onUpdate({ update_id: ++upd, message: { message_id: upd, chat: { id: from.id, type: 'private' }, from, text, ...extra } });
const tap = (from, d) => bot.onUpdate({ update_id: ++upd, callback_query: { id: `${upd}`, from, data: d, message: { message_id: 1, chat: { id: from.id } } } });
const last = (m = 'sendMessage') => calls.filter((c) => c.method === m).at(-1)?.body;
const btns = (m) => JSON.stringify(last(m)?.reply_markup || {});
const LOC = { location: { latitude: 39.654, longitude: 66.975 } };

test('Qo‘llanma: qo‘yilmaguncha tugma yo‘q; admin tasdiqlagach chiqadi, almashtiriladi va olib tashlanadi', async () => {
  const u = user(1);
  await say(u, '/start');
  assert.doesNotMatch(btns(), /gd:see/);
  // Mijozning videosi yoki soxta tugmasi hech narsani o'zgartirmaydi
  await say(u, undefined, { video: { file_id: 'X', duration: 5 } });
  await tap(u, 'gd:ok');
  // Fayl bo'lib kelgan video qabul qilinmaydi
  await say(ADMIN, undefined, { document: { file_id: 'D', mime_type: 'video/mp4' } });
  assert.match(last().text, /fayl/);
  await say(ADMIN, undefined, { video: { file_id: 'V1', duration: 68, width: 1080, height: 1920 } });
  assert.match(btns(), /gd:ok/);
  await say(u, '/start');
  assert.doesNotMatch(btns(), /gd:see/, 'tasdiqlanmaguncha mijozga chiqmaydi');
  await tap(ADMIN, 'gd:ok');
  const sent = () => calls.filter((c) => c.method === 'sendVideo').length;
  await say(u, '/start');
  assert.equal(sent(), 1, 'birinchi /start da video o‘zi keladi');
  assert.equal(last('sendVideo').video, 'V1');
  assert.match(last('sendVideo').caption, /Video qo‘llanma/);
  assert.match(btns('sendVideo'), /new:/);
  await say(u, '/start');
  assert.equal(sent(), 1, 'keyingi /start da takrorlanmaydi');
  assert.match(btns(), /Video qo‘llanma \(1 daqiqa\)/);
  await say(user(9), '/start ig_osmon');
  assert.equal(sent(), 2, 'reklamadan kelganga ham yuboriladi');
  assert.match(btns(), /new:osmon/, 'tanlagan dizayni oxirgi xabarda');
  // Rad etilgan yangi video eskisini buzmaydi
  await say(ADMIN, undefined, { video: { file_id: 'V2', duration: 60 } });
  await tap(ADMIN, 'gd:no');
  await tap(u, 'gd:see');
  assert.equal(last('sendVideo').video, 'V1');
  // Telegram videoni rad etsa — mijozga yaratish tugmasi, adminga ogohlantirish
  failVideo = true;
  await tap(u, 'gd:see');
  failVideo = false;
  const two = calls.filter((c) => c.method === 'sendMessage').slice(-2).map((c) => c.body);
  assert.equal(two[0].chat_id, 1);
  assert.match(JSON.stringify(two[0].reply_markup), /new:/);
  assert.equal(String(two[1].chat_id), '900');
  await tap(ADMIN, 'gd:del');
  await say(u, '/start');
  assert.doesNotMatch(btns(), /gd:see/);
});

async function toAddress(u, tpl) {
  await tap(u, `new:${tpl}`);
  await tap(u, 'wz:eventType:nikoh');
  for (const t of ['Ali', `Gul${'abcdef'[u.id % 6]}`, '16.11.2027']) await say(u, t);
  await tap(u, 'wz:time:1800');
  await say(u, 'Bahor to‘yxonasi');
}

test('Joylashuv: manzildan keyin so‘raladi, xarita va Osmon osmoniga tushadi; tozalansa — osmon ham', async () => {
  const u = user(2);
  await toAddress(u, 'osmon');
  await say(u, 'Samarqand, Registon');
  assert.match(last().text, /joylashuvini yuboring/);
  await say(u, undefined, LOC);
  const site = () => data.sitesOf(u.id)[0];
  assert.match(site().config.venue.googleMaps, /39\.654/);
  assert.match(site().config.venue.yandexMaps, /66\.975,39\.654/);
  assert.equal(site().config.sky.lat, 39.654);
  const { slug } = site();
  // Manzil o'zgarsa joylashuv qayta so'raladi, eskisini qoldirsa bo'ladi
  await tap(u, `wz:edit:${slug}:address`);
  await say(u, 'Samarqand, Registon ko‘chasi 1');
  assert.match(btns(), /wz:map:keep/);
  await tap(u, 'wz:map:keep');
  assert.match(site().config.venue.googleMaps, /39\.654/);
  assert.match(site().config.venue.address, /ko‘chasi 1/);
  await tap(u, `wz:edit:${slug}:map`);
  await tap(u, 'wz:map:-');
  assert.doesNotMatch(site().config.venue.googleMaps, /39\.654/);
  assert.equal(site().config.sky.lat, '');
});

test('Joylashuv o‘tkazib yuborilsa — manzil bo‘yicha qidiruv, manzil o‘zgarsa havola ham yangilanadi', async () => {
  const u = user(3);
  await toAddress(u, 'saroy');
  await say(u, 'Toshkent, Chilonzor');
  await tap(u, 'wz:map:-');
  const site = () => data.sitesOf(u.id)[0];
  assert.match(decodeURIComponent(site().config.venue.googleMaps), /Chilonzor/);
  await tap(u, `wz:edit:${site().slug}:address`);
  await say(u, 'Toshkent, Yunusobod');
  await tap(u, 'wz:map:-');
  assert.match(decodeURIComponent(site().config.venue.googleMaps), /Yunusobod/);
});

test('Manzil savolida darhol joylashuv yuborsa — saqlanadi va qayta so‘ralmaydi', async () => {
  const u = user(4);
  await toAddress(u, 'saroy');
  await say(u, undefined, LOC);
  assert.match(last().text, /qabul qilindi[\s\S]*yozib/);
  await say(u, 'Samarqand');
  const [s] = data.sitesOf(u.id);
  assert.match(s.config.venue.googleMaps, /39\.654/);
  assert.equal(s.config.venue.address, 'Samarqand');
});
