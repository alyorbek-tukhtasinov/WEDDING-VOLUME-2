// Avtomatik tasdiqlash: xabarni o'qish, tushumni chekka bog'lash (narx hammaga bir xil), manbalar va himoya.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const calls = [];
const ADMIN = { id: 900, first_name: 'Admin' };
const HUMO = { id: 77, is_bot: true, username: 'HUMOcardbot' };
const KEY = 'k'.repeat(32);
let srv, bot, data, pay, upd = 0;

before(async () => {
  srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      const method = req.url.split('/').pop();
      const body = b ? JSON.parse(b) : {};
      calls.push({ method, body });
      const result = method === 'getBusinessConnection'
        ? { id: body.business_connection_id, is_enabled: true, user: { id: body.business_connection_id === 'admin' ? 900 : 555 } }
        : { message_id: calls.length };
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, result }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'autopay-')),
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`,
    BOT_TOKEN: '1:T', ADMIN_TG_IDS: '900', SITE_DOMAIN: 'x.uz', REQUIRE_SUB: '0', CHANNEL_DISCOUNT: '0',
    PRICE: '70000', PAY_CARD: '9860 0000 0000 1111', PAY_SMS_KEY: KEY, AUTOPAY: '1',
  });
  bot = await import('../server/bot.js');
  data = await import('../server/data.js');
  pay = await import('../server/payments.js');
});
after(() => srv?.close());

const { defaultConfig } = await import('../src/lib/starter.js');
function site(slug, owner, meta = {}) {
  const c = defaultConfig('volume2');
  data.writeSite(slug, { config: { ...c, couple: { ...c.couple, groom: slug, bride: 'Gul' }, venue: { ...c.venue, name: 'Bahor', address: 'T' }, event: { ...c.event, date: '2099-05-20' } }, meta: { owner: { id: owner, name: slug }, status: 'draft', price: 70000, createdAt: new Date().toISOString(), ...meta } });
}
const press = (from, d) => bot.onUpdate({ update_id: ++upd, callback_query: { id: '1', from, data: d, message: { message_id: 5, chat: { id: from.id } } } });
const meta = (slug) => data.readSite(slug).meta;
const last = (id) => calls.filter((c) => c.method === 'sendMessage' && String(c.body.chat_id) === String(id)).at(-1)?.body;
let balance = 1000000;
const money = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},00`;
const notice = (n, { card = '1111', at = Date.now(), sign = '➕' } = {}) =>
  `🎉 Пополнение\n${sign} ${money(n)} UZS\n💳 HUMOCARD *${card}\n💰 ${money((balance += n))} UZS\n🕓 ${new Date(at + 5 * 3600e3).toISOString().slice(11, 16)} ${new Date(at + 5 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('.')}`;
const business = (text, conn = 'admin', from = HUMO) => bot.onUpdate({ update_id: ++upd, business_message: { business_connection_id: conn, from, chat: { id: 77 }, date: Math.floor(Date.now() / 1000), text } });

test('Xabarni o‘qish: summa, qoldiq, karta, vaqt; chiqim va tushunarsiz matn', () => {
  const p = pay.parseNotice('➕ 250.000,00 UZS\n💳 HUMOCARD *1111\n💰 412.350,00 UZS\n🕓 15:55 27.11.2026', Date.UTC(2026, 10, 27, 11));
  assert.deepEqual(p, { income: true, amount: 250000, card: '1111', balance: 412350, at: Date.UTC(2026, 10, 27, 10, 55) });
  for (const [raw, n] of [['250.000,00', 250000], ['150 000.00', 150000], ['1,250,000.50', 1250000], ['69999', 69999], ['69 999', 69999]]) assert.equal(pay.parseMoney(raw), n);
  const sms = pay.parseNotice('HUMOCARD *1111: popolnenie 69999.00 UZS; Dostupno: 500000.00 UZS');
  assert.deepEqual([sms.income, sms.amount, sms.balance], [true, 69999, 500000]);
  assert.equal(pay.parseNotice('➖ 69.999,00 UZS\n💳 HUMOCARD *1111').income, false);
  assert.equal(pay.parseNotice('Oplata 69999.00 UZS').income, false);
  assert.equal(pay.parseNotice('Karta 69999 UZS').income, null);
  // SMS'da yil oldinda: 26-12-22 — 2026-yil 22-dekabr (2022-yil 26-dekabr emas)
  const near = Date.UTC(2026, 11, 22, 13, 52);
  for (const d of ['26-12-22 18:51', '22.12.26 18:51', '18:51 22.12.2026', '2026-12-22 18:51:07']) {
    assert.equal(pay.parseNotice(`popolnenie 1000.00 UZS; ${d}`, near).at, Date.UTC(2026, 11, 22, 13, 51), d);
  }
  assert.equal(pay.parseNotice('popolnenie 1000.00 UZS; 01.02.20 18:51', near).at, 0);
});

const photo = (id) => bot.onUpdate({ update_id: ++upd, message: { message_id: ++upd, chat: { id, type: 'private' }, from: { id, first_name: 'M' }, photo: [{ file_id: `F${upd}` }] } });
/** Toza holat: buyurtmalar va tushumlar o'chiriladi */
function reset() {
  for (const s of data.listSites()) data.removeSite(s.slug);
  fs.rmSync(path.join(process.env.DATA_DIR, 'payments.json'), { force: true });
  data.takeQueue();
  calls.length = 0;
}
async function order(slug, id) {
  site(slug, id);
  await press({ id }, `pay:${slug}`);
}
const status = (...slugs) => slugs.map((s) => meta(s).status);

test('SMS’dagi "yil-oy-kun" sanasi bilan ham tasdiqlanadi', async () => {
  reset();
  await order('ali', 1);
  await photo(1);
  const d = new Date(Date.now() + 5 * 3600e3).toISOString();
  data.enqueue({ type: 'payment', source: 'sms', sentAt: Date.now(), text: `HUMOCARD *1111: popolnenie 70000.00 UZS; ${d.slice(2, 10)} ${d.slice(11, 16)}; Dostupno: 90000.00 UZS` });
  await bot.processQueue();
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(status('ali'), ['paid']);
});

test('Narx hammaga bir xil; pul va chek — qaysi biri oldin kelsa ham tasdiqlanadi', async () => {
  reset();
  await order('ali', 1);
  await order('vali', 2);
  for (const id of [1, 2]) assert.match(last(id).text, /Summa: <b>70 000 so‘m<\/b>\n/);
  // chek → pul
  await photo(1);
  assert.deepEqual(status('ali'), ['receipt']);
  await business(notice(70000));
  assert.deepEqual(status('ali', 'vali'), ['paid', 'awaiting']);
  assert.equal(meta('ali').approvedBy, 'auto');
  assert.match(last(900).text, /Avtomatik tasdiqlandi/);
  assert.ok(data.takeQueue().some((e) => e.type === 'build' && e.slug === 'ali'));
  // ishlatilgan tushum keyingi chekni tasdiqlamaydi
  await photo(2);
  assert.deepEqual(status('vali'), ['receipt']);
  await business(notice(70000));
  assert.deepEqual(status('vali'), ['paid']);
  // pul → chek
  await order('sami', 3);
  await business(notice(70000));
  assert.deepEqual(status('sami'), ['awaiting']);
  await photo(3);
  assert.deepEqual(status('sami'), ['paid']);
  await press(ADMIN, 'no:sami');
  assert.deepEqual(status('sami'), ['paid']);
});

test('Cheklar tushumdan ko‘p — admin hal qiladi; soxtasi rad etilsa, haqiqiysi o‘zi tasdiqlanadi', async () => {
  reset();
  for (const [s, id] of [['ali', 1], ['vali', 2]]) await order(s, id);
  await photo(1);
  await photo(2);
  await business(notice(70000));
  assert.deepEqual(status('ali', 'vali'), ['receipt', 'receipt']);
  const buttons = last(900).reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
  assert.deepEqual(buttons.sort(), ['no:ali', 'no:vali', 'ok:ali', 'ok:vali']);
  await press(ADMIN, 'no:ali');
  assert.deepEqual(status('ali', 'vali'), ['rejected', 'paid']);
});

test('Ikki chek va ikki tushum — ikkalasi ham tasdiqlanadi', async () => {
  reset();
  for (const [s, id] of [['ali', 1], ['vali', 2]]) await order(s, id);
  await business(notice(70000));
  await business(notice(70000));
  await photo(1);
  await photo(2);
  assert.deepEqual(status('ali', 'vali'), ['paid', 'paid']);
});

test('Qo‘lda tasdiqlangan buyurtma o‘z tushumini band qiladi (xabar kechiksa ham)', async () => {
  reset();
  for (const [s, id] of [['ali', 1], ['vali', 2]]) await order(s, id);
  await photo(1);
  await press(ADMIN, 'ok:ali');
  await business(notice(70000));
  await photo(2);
  assert.deepEqual(status('ali', 'vali'), ['paid', 'receipt']);
  // sayt + video birga (85 000)
  const video = { status: 'with-site', price: 15000 };
  reset();
  for (const [s, id] of [['ali', 1], ['vali', 2]]) {
    site(s, id, { video });
    await press({ id }, `pay:${s}`);
  }
  await photo(1);
  await press(ADMIN, 'ok:ali');
  await business(notice(85000));
  await photo(2);
  assert.deepEqual(status('ali', 'vali'), ['paid', 'receipt']);
});

test('Bir tushum ham botdan, ham SMS’dan kelsa — bir marta hisoblanadi', async () => {
  reset();
  for (const [s, id] of [['ali', 1], ['vali', 2]]) await order(s, id);
  const t = notice(70000);
  await business(t);
  assert.equal(pay.acceptNotice({ source: 'forward', text: t }).result, 'duplicate');
  assert.equal(pay.acceptNotice({ source: 'sms', text: 'HUMOCARD *1111 popolnenie 70000.00 UZS' }).result, 'duplicate');
  await photo(1);
  await photo(2);
  assert.deepEqual(status('ali', 'vali'), ['paid', 'receipt']);
  assert.equal(pay.acceptNotice({ source: 'sms', text: 'HUMOCARD *1111 popolnenie 70000.00 UZS; Dostupno: 5.00 UZS' }).result, 'income');
});

test('Himoya: begona ulanish, soxta yuboruvchi, boshqa karta yoki summa, eski xabar, chiqim', async () => {
  reset();
  await order('ali', 1);
  await photo(1);
  await business(notice(70000), 'begona');
  await business(notice(70000), 'admin', { id: 5, is_bot: true, username: 'humocard_bot' });
  await business(notice(70000), 'admin', { id: 900, first_name: 'Admin' });
  await business(notice(70000, { card: '2222' }));
  await business(notice(69000));
  await business(notice(70000, { at: Date.now() - 3600e3 }));
  await business(notice(70000, { sign: '➖' }));
  assert.deepEqual(status('ali'), ['receipt']);
});

test('SMS yo‘li: kalit va yuboruvchi; video to‘lovi', async () => {
  reset();
  site('ali', 1, { status: 'paid', paidAt: new Date(Date.now() - 5 * 86400e3).toISOString() });
  await press({ id: 1 }, 'vbuy:ali');
  await photo(1);
  assert.equal(meta('ali').video.status, 'receipt');
  const api = http.createServer((q, r) => pay.smsHandler(q, r));
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const post = (body, headers = {}) => fetch(`http://127.0.0.1:${api.address().port}/`, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = 'HUMOCARD *1111: popolnenie 15000.00 UZS';
  assert.equal((await post({ text })).status, 401);
  assert.equal((await post({ text }, { 'X-Pay-Key': 'x' })).status, 401);
  await post({ text, from: 'Do‘st' }, { 'X-Pay-Key': KEY });
  assert.deepEqual(data.takeQueue(), []);
  const sentStamp = Date.now() - 2 * 3600e3;
  assert.equal((await post({ text, from: '13131', key: KEY, sentStamp: String(sentStamp) })).status, 200);
  assert.equal(data.takeQueue()[0].sentAt, sentStamp);
  assert.equal((await post({ text, from: '13131' }, { 'X-Pay-Key': KEY })).status, 200);
  process.env.PAY_SMS_KEY = '';
  assert.equal((await post({ text, key: '' })).status, 404);
  api.close();
  const evt = data.takeQueue().find((e) => e.type === 'payment');
  await business(evt.text); // navbatdagi hodisa bilan bir xil matn
  assert.equal(meta('ali').video.approvedBy, 'auto');
});

test('Forward: faqat admin va faqat humocardbot xabari; /tolovlar', async () => {
  reset();
  await order('sami', 3);
  await photo(3);
  const t = notice(70000);
  const fwd = (from, username) => bot.onUpdate({ update_id: ++upd, message: { message_id: 1, chat: { id: from.id, type: 'private' }, from, text: t, forward_origin: { type: 'user', date: Math.floor(Date.now() / 1000), sender_user: { is_bot: true, username } } } });
  await fwd({ id: 3, first_name: 'S' }, 'HUMOcardbot');
  await fwd(ADMIN, 'boshqabot');
  assert.deepEqual(status('sami'), ['receipt']);
  await fwd(ADMIN, 'HUMOcardbot');
  assert.deepEqual(status('sami'), ['paid']);
  await bot.onUpdate({ update_id: ++upd, message: { message_id: 2, chat: { id: 900, type: 'private' }, from: ADMIN, text: '/tolovlar' } });
  assert.match(last(900).text, /sami/);
});

test('AUTOPAY o‘chiq: hech narsa o‘zi tasdiqlanmaydi', async () => {
  reset();
  process.env.AUTOPAY = '';
  await order('eski', 4);
  await photo(4);
  await business(notice(70000));
  assert.deepEqual(status('eski'), ['receipt']);
});
