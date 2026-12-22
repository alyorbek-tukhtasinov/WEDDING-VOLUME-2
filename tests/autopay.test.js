// Avtomatik tasdiqlash: xabarni o'qish, takrorlanmas summa, humocardbot/SMS/forward orqali tasdiqlash va himoya.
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
  const p = pay.parseNotice('➕ 250.000,00 UZS\n💳 HUMOCARD *1111\n💰 412.350,00 UZS\n🕓 15:55 27.11.2026');
  assert.deepEqual(p, { income: true, amount: 250000, card: '1111', balance: 412350, at: Date.UTC(2026, 10, 27, 10, 55) });
  for (const [raw, n] of [['250.000,00', 250000], ['150 000.00', 150000], ['1,250,000.50', 1250000], ['69999', 69999], ['69 999', 69999]]) assert.equal(pay.parseMoney(raw), n);
  const sms = pay.parseNotice('HUMOCARD *1111: popolnenie 69999.00 UZS; Dostupno: 500000.00 UZS');
  assert.deepEqual([sms.income, sms.amount, sms.balance], [true, 69999, 500000]);
  assert.equal(pay.parseNotice('➖ 69.999,00 UZS\n💳 HUMOCARD *1111').income, false);
  assert.equal(pay.parseNotice('Oplata 69999.00 UZS').income, false);
  assert.equal(pay.parseNotice('Karta 69999 UZS').income, null);
});

test('Takrorlanmas summa; aynan shu summa tushsa — faqat o‘sha buyurtma tasdiqlanadi', async () => {
  site('ali', 1);
  site('vali', 2);
  await press({ id: 1 }, 'pay:ali');
  await press({ id: 2 }, 'pay:vali');
  assert.equal(meta('ali').due.amount, 69999);
  assert.equal(meta('vali').due.amount, 69998);
  assert.match(last(2).text, /69998/);
  await press({ id: 2 }, 'pay:vali');
  assert.equal(meta('vali').due.amount, 69998);

  await business(notice(69998));
  assert.equal(meta('vali').status, 'paid');
  assert.equal(meta('vali').approvedBy, 'auto');
  assert.equal(meta('ali').status, 'awaiting');
  assert.match(last(2).text, /tasdiqlandi/);
  assert.match(last(900).text, /Avtomatik tasdiqlandi/);
  assert.ok(data.takeQueue().some((e) => e.type === 'build' && e.slug === 'vali'));

  // Keyin yuborilgan chek va eski "Rad etish" tugmasi hech narsani buzmaydi
  await bot.onUpdate({ update_id: ++upd, message: { message_id: 9, chat: { id: 2, type: 'private' }, from: { id: 2 }, photo: [{ file_id: 'F' }] } });
  assert.match(last(2).text, /allaqachon/);
  await press(ADMIN, 'no:vali');
  assert.equal(meta('vali').status, 'paid');
});

test('Himoya: begona ulanish, soxta yuboruvchi, boshqa karta, eski xabar, chiqim', async () => {
  const n = meta('ali').due.amount;
  await business(notice(n), 'begona');
  await business(notice(n), 'admin', { id: 5, is_bot: true, username: 'humocard_bot' });
  await business(notice(n), 'admin', { id: 900, first_name: 'Admin' });
  await business(notice(n, { card: '2222' }));
  await business(notice(n, { at: Date.now() - 3600e3 }));
  await business(notice(n, { sign: '➖' }));
  assert.equal(meta('ali').status, 'awaiting');
});

test('Yaxlitlangan summa — adminga savol; bir tushum SMS va botdan kelsa bir marta', async () => {
  const t = notice(70000);
  await business(t);
  assert.equal(meta('ali').status, 'awaiting');
  assert.ok(last(900).reply_markup.inline_keyboard.flat().some((b) => b.callback_data === 'ok:ali'));
  assert.equal(pay.acceptNotice({ source: 'sms', text: 'HUMOCARD *1111 popolnenie 70000.00 UZS' }).result, 'duplicate');
  await press(ADMIN, 'ok:ali');
  assert.equal(meta('ali').status, 'paid');
  assert.equal(meta('ali').approvedBy, 900);
});

test('SMS yo‘li: kalit, yuboruvchi va navbat orqali tasdiqlash; video to‘lovi', async () => {
  await press({ id: 1 }, 'vbuy:ali');
  const { amount } = meta('ali').video.due;
  const api = http.createServer((q, r) => pay.smsHandler(q, r));
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const post = (body, headers = {}) => fetch(`http://127.0.0.1:${api.address().port}/`, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = `HUMOCARD *1111: popolnenie ${amount}.00 UZS`;
  data.takeQueue();
  assert.equal((await post({ text })).status, 401);
  assert.equal((await post({ text }, { 'X-Pay-Key': 'x' })).status, 401);
  await post({ text, from: 'Do‘st' }, { 'X-Pay-Key': KEY });
  await bot.processQueue();
  assert.equal(meta('ali').video.status, 'awaiting');
  assert.equal((await post({ text, from: '13131' }, { 'X-Pay-Key': KEY })).status, 200);
  process.env.PAY_SMS_KEY = '';
  assert.equal((await post({ text, key: '' })).status, 404);
  api.close();
  const evt = data.takeQueue().find((e) => e.type === 'payment');
  const r = pay.acceptNotice(evt);
  assert.deepEqual([r.result, r.kind, r.site.slug], ['matched', 'video', 'ali']);
});

test('Forward: faqat admin va faqat humocardbot xabari; /tolovlar', async () => {
  site('sami', 3);
  await press({ id: 3 }, 'pay:sami');
  const fwd = (from, username) => bot.onUpdate({ update_id: ++upd, message: { message_id: 1, chat: { id: from.id, type: 'private' }, from, text: t, forward_origin: { type: 'user', date: Math.floor(Date.now() / 1000), sender_user: { is_bot: true, username } } } });
  const t = notice(meta('sami').due.amount);
  await fwd({ id: 3, first_name: 'S' }, 'HUMOcardbot');
  await fwd(ADMIN, 'boshqabot');
  assert.equal(meta('sami').status, 'awaiting');
  await fwd(ADMIN, 'HUMOcardbot');
  assert.equal(meta('sami').status, 'paid');
  await bot.onUpdate({ update_id: ++upd, message: { message_id: 2, chat: { id: 900, type: 'private' }, from: ADMIN, text: '/tolovlar' } });
  assert.match(last(900).text, /sami/);
});

test('AUTOPAY o‘chiq: narx va matn avvalgidek, hech narsa o‘zi tasdiqlanmaydi', async () => {
  process.env.AUTOPAY = '';
  site('eski', 4);
  await press({ id: 4 }, 'pay:eski');
  assert.equal(meta('eski').due, undefined);
  assert.match(last(4).text, /Summa: <b>70 000 so‘m<\/b>\n/);
  assert.match(last(4).text, /chek rasmini \(skrinshot\)/);
  await business(notice(70000));
  assert.equal(meta('eski').status, 'awaiting');
});
