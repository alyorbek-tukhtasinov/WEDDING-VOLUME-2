// /aksiya: to'lov qilmaganlarga vaqtinchalik narx — kimga ketadi, narx qanday yoziladi, to'lov sahifasida qancha chiqadi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const calls = [];
const BLOCKED = 777;
let srv;
let upd = 0;
const ADMIN = { id: 900, first_name: 'Admin' };

before(async () => {
  srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      const method = req.url.split('/').pop();
      const body = b ? JSON.parse(b) : {};
      calls.push({ method, body });
      res.setHeader('Content-Type', 'application/json');
      if (String(body.chat_id) === String(BLOCKED) && method === 'sendMessage') {
        return res.end(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }));
      }
      if (method === 'getChatMember') return res.end(JSON.stringify({ ok: true, result: { status: 'left' } }));
      res.end(JSON.stringify({ ok: true, result: method === 'getMe' ? { username: 'taklifimuz_bot' } : { message_id: calls.length } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'aksiya-data-')),
    PANEL_WORK_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'aksiya-work-')),
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`,
    BOT_TOKEN: '123:TEST',
    ADMIN_TG_IDS: String(ADMIN.id),
    SITE_DOMAIN: 'documen.uz',
    REQUIRE_SUB: '0',
    CHANNEL_DISCOUNT: '0',
    BROADCAST_DELAY_MS: '0',
    PRICE: '70000',
  });
});
after(() => srv?.close());

const msg = (from, text) => ({ update_id: ++upd, message: { message_id: 1000 + upd, chat: { id: from.id, type: 'private' }, from, text } });
const cb = (from, data) => ({ update_id: ++upd, callback_query: { id: String(upd), from, data, message: { message_id: 5, chat: { id: from.id } } } });
const sentTo = (id) => calls.filter((c) => c.method === 'sendMessage' && String(c.body.chat_id) === String(id)).map((c) => c.body);
const lastTo = (id) => sentTo(id).at(-1);
const buttons = (m) => (m?.reply_markup?.inline_keyboard || []).flat();
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const waitFor = async (fn, ms = 3000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('kutilgan holat bo‘lmadi');
    await new Promise((r) => setTimeout(r, 10));
  }
};

test('/aksiya 45000 24: namuna → tasdiq → to‘lamaganlarga 45 000, to‘lov sahifasida ham 45 000', async () => {
  const { onUpdate } = await import('../server/bot.js');
  const { writeSite, readSite, readLeads, STATUS } = await import('../server/data.js');
  const { defaultConfig } = await import('../src/lib/starter.js');
  const { readEvents, buildFunnel, funnelText } = await import('../server/funnel.js');

  const base = defaultConfig('volume2');
  const cfg = (groom, bride, date = '2099-05-20') => ({
    ...base,
    couple: { ...base.couple, groom, bride },
    venue: { ...base.venue, name: 'Bahor', address: 'Toshkent' },
    event: { ...base.event, date },
  });
  const site = (slug, id, name, status, extra = {}, c = cfg('Aziz', 'Lola')) =>
    writeSite(slug, { config: c, meta: { owner: { id, name }, status, price: 70000, createdAt: ago(30), ...extra } });

  site('pay-one', 501, 'Dilnoza Karimova', STATUS.awaiting, {}, cfg('Jasur', 'Dilnoza')); // to'lov oynasini ochgan
  site('draft-one', 502, 'Sardor', STATUS.draft); // faqat qoralama
  site('past', 503, 'Bobur', STATUS.draft, {}, cfg('Bobur', 'Malika', '2020-01-01')); // to'yi o'tgan
  site('paid', 504, 'Kamola', STATUS.paid);
  site('paid-draft', 504, 'Kamola', STATUS.draft); // boshqa taklifnomasi to'langan
  site('two-old', 505, 'Rustam', STATUS.draft, { createdAt: ago(60) });
  site('two-new', 505, 'Rustam', STATUS.draft, { createdAt: ago(10) }); // faqat eng oxirgisi
  site('blocked', BLOCKED, 'Blok', STATUS.draft);
  site('admin', ADMIN.id, 'Admin', STATUS.draft);
  site('video', 506, 'Video', STATUS.draft, { video: { status: 'with-site', price: 15000 } }); // 85 000 → 60 000
  site('big-promo', 507, 'Promo', STATUS.draft, { promo: { amount: 40000, until: new Date(Date.now() + 5 * 3600e3).toISOString(), by: 'admin' } });
  site('receipt', 508, 'Chek', STATUS.receipt);

  // Oddiy foydalanuvchi ishlata olmaydi
  await onUpdate(msg({ id: 502, first_name: 'Sardor' }, '/aksiya 45000 24'));
  assert.ok(!sentTo(502).some((m) => /Aksiya/.test(m.text)));

  // Noto'g'ri narx / yordam
  await onUpdate(msg(ADMIN, '/aksiya'));
  assert.match(lastTo(ADMIN.id).text, /\/aksiya 45000 24/);
  await onUpdate(msg(ADMIN, '/aksiya 90000'));
  assert.match(lastTo(ADMIN.id).text, /Narx 1 000 dan/);

  // Namuna + tasdiq (hali hech kimga ketmagan)
  calls.length = 0;
  await onUpdate(msg(ADMIN, '/aksiya 45000 24'));
  const [sample, confirm] = sentTo(ADMIN.id);
  assert.match(sample.text, /Namuna[\s\S]*Dilnoza, siz uchun maxsus taklif![\s\S]*<s>70 000 so‘m<\/s> → <b>45 000 so‘m<\/b>/);
  assert.match(confirm.text, /to‘lov qilmaganlar: <b>6 kishi<\/b>[\s\S]*to‘lov oynasini ochib, to‘lamaganlar: <b>1<\/b>/);
  assert.deepEqual(buttons(confirm).map((b) => b.callback_data), ['m:ak:all', 'm:ak:pay', 'm:x']);
  assert.equal(calls.filter((c) => c.method === 'sendMessage' && String(c.body.chat_id) !== String(ADMIN.id)).length, 0);
  assert.equal(readSite('pay-one').meta.promo, undefined, 'tasdiqlanmaguncha chegirma yozilmaydi');

  // Oddiy foydalanuvchi tasdiq tugmasini bosa olmaydi
  await onUpdate(cb({ id: 502 }, 'm:ak:all'));
  assert.equal(sentTo(502).length, 0);

  // Tasdiq → hammasiga
  calls.length = 0;
  await onUpdate(cb(ADMIN, 'm:ak:all'));
  await waitFor(() => sentTo(ADMIN.id).some((m) => /Aksiya yuborildi/.test(m.text)));

  const got = (id) => sentTo(id);
  for (const id of [503, 504, 508]) assert.equal(got(id).length, 0, `${id} ga yuborilmasligi kerak`);
  assert.ok(!got(ADMIN.id).some((m) => /siz uchun maxsus taklif/.test(m.text)), 'adminning o‘z qoralamasiga yuborilmaydi');
  assert.equal(got(505).length, 1);
  assert.ok(JSON.stringify(got(505)[0].reply_markup).includes('pay:two-new'), 'eng oxirgi qoralama');

  const m1 = lastTo(501);
  assert.match(m1.text, /Dilnoza, siz uchun maxsus taklif!/);
  assert.match(m1.text, /foydalanuvchilar ko‘paydi — ishonchingiz uchun rahmat/);
  assert.match(m1.text, /<s>70 000 so‘m<\/s> → <b>45 000 so‘m<\/b>/);
  assert.match(m1.text, /<b>24 soat<\/b>/);
  assert.deepEqual(buttons(m1).map((b) => b.text), ['👀 Taklifnomani ko‘rish', '💳 45 000 so‘m ga to‘lash']);
  assert.equal(buttons(m1)[1].callback_data, 'pay:pay-one');

  assert.match(lastTo(506).text, /<s>85 000 so‘m<\/s> → <b>60 000 so‘m<\/b>/, 'video qo‘shimchasi alohida');
  assert.match(lastTo(507).text, /→ <b>30 000 so‘m<\/b>/, 'kattaroq chegirma saqlanadi');
  assert.equal(readSite('big-promo').meta.promo.by, 'admin');

  const p = readSite('pay-one').meta.promo;
  assert.equal(p.amount, 25000);
  assert.equal(p.by, 'aksiya');
  assert.ok(Math.abs(Date.parse(p.until) - (Date.now() + 24 * 3600e3)) < 60e3);
  assert.equal(readSite('paid-draft').meta.promo, undefined);

  // Bloklagan — belgilanadi; hisobot
  assert.equal(readLeads()[String(BLOCKED)]?.blocked, true);
  assert.match(lastTo(ADMIN.id).text, /Aksiya yuborildi:<\/b> 5 ta[\s\S]*Yetib bormadi: 1 ta \(1 tasi botni bloklagan\)/);

  // Qayta bosish — ikkinchi marta yuborilmaydi
  calls.length = 0;
  await onUpdate(cb(ADMIN, 'm:ak:all'));
  assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 0);
  assert.match(calls.find((c) => c.method === 'answerCallbackQuery').body.text, /qaytadan \/aksiya/);

  // To'lov sahifasi 45 000 ko'rsatadi
  calls.length = 0;
  await onUpdate(cb({ id: 501, first_name: 'Dilnoza' }, 'pay:pay-one'));
  assert.ok(sentTo(501).some((m) => /45 000 so‘m/.test(m.text)), 'to‘lov sahifasida 45 000');
  assert.ok(readSite('pay-one').meta.promo.locked, 'muddat ichida ochildi — narx saqlanadi');

  // Kunlik eslatma bir kunda ikkinchi xabar yubormaydi
  const { runFollowups } = await import('../server/bot.js');
  calls.length = 0;
  await runFollowups({}, { force: true });
  assert.equal(sentTo(502).length, 0);

  // Voronkada
  assert.equal(readEvents().filter((e) => e.e === 'aksiya').length, 5);
  assert.match(funnelText(buildFunnel({ days: 0 })), /Aksiya yuborilgan: 5 → to‘lov oynasini ochgan: 1 → to‘lagan: <b>0<\/b>/);
});

test('/aksiya: faqat to‘lov oynasini ochganlarga', async () => {
  const { onUpdate } = await import('../server/bot.js');
  const { writeSite, readSite, STATUS } = await import('../server/data.js');
  const { defaultConfig } = await import('../src/lib/starter.js');
  const base = defaultConfig('volume2');
  const c = { ...base, couple: { ...base.couple, groom: 'Olim', bride: 'Nigora' }, venue: { ...base.venue, name: 'Bahor', address: 'Toshkent' }, event: { ...base.event, date: '2099-05-20' } };
  writeSite('seg-pay', { config: c, meta: { owner: { id: 601, name: 'Olim' }, status: STATUS.awaiting, price: 70000, createdAt: ago(5) } });
  writeSite('seg-draft', { config: c, meta: { owner: { id: 602, name: 'Nodir' }, status: STATUS.draft, price: 70000, createdAt: ago(5) } });

  await onUpdate(msg(ADMIN, '/aksiya 50000 12'));
  calls.length = 0;
  await onUpdate(cb(ADMIN, 'm:ak:pay'));
  await waitFor(() => sentTo(ADMIN.id).some((m) => /Aksiya yuborildi/.test(m.text)));
  assert.equal(sentTo(601).length, 1);
  assert.match(lastTo(601).text, /→ <b>50 000 so‘m<\/b>[\s\S]*<b>12 soat<\/b>|<b>12 soat<\/b>[\s\S]*→ <b>50 000 so‘m<\/b>/);
  assert.equal(sentTo(602).length, 0);
  assert.equal(readSite('seg-draft').meta.promo, undefined);
});
