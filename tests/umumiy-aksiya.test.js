// /aksiya 50% 03.01: hamma to'y taklifnomalariga foizli chegirma + ommaviy xabar; muddati tugagach narx asliga qaytadi.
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
      if (method === 'getChatMember') return res.end(JSON.stringify({ ok: true, result: { status: 'member' } }));
      res.end(JSON.stringify({ ok: true, result: method === 'getMe' ? { username: 'taklifimuz_bot' } : { message_id: calls.length } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'sale-data-')),
    PANEL_WORK_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'sale-work-')),
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`,
    BOT_TOKEN: '123:TEST',
    ADMIN_TG_IDS: String(ADMIN.id),
    SITE_DOMAIN: 'documen.uz',
    REQUIRE_SUB: '0',
    CHANNEL_DISCOUNT: '5000',
    AUTOPAY: '0',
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

const photo = (from) => ({ update_id: ++upd, message: { message_id: 1000 + upd, chat: { id: from.id, type: 'private' }, from, photo: [{ file_id: 'chek' }] } });

test('saleUntil: kun oxiri (Toshkent), yil almashishi, noto‘g‘ri sana', async () => {
  const { saleUntil } = await import('../server/bot-crm.js');
  const now = Date.parse('2026-12-29T10:00:00+05:00');
  assert.equal(new Date(saleUntil('03.01', now)).toISOString(), '2027-01-03T18:59:59.000Z');
  assert.equal(new Date(saleUntil('31.12', now)).toISOString(), '2026-12-31T18:59:59.000Z');
  assert.ok(Number.isNaN(saleUntil('31.02', now)));
  assert.ok(Number.isNaN(saleUntil('', now)));
});

test('/aksiya 50%: tasdiqdan keyin narx yarmi, xabar ketadi, muddati tugagach asliga qaytadi', async () => {
  const { onUpdate } = await import('../server/bot.js');
  const D = await import('../server/data.js');
  const { writeSite, readSite, readSale, writeSale, promoAmount, recordLead, STATUS } = D;
  const { defaultConfig } = await import('../src/lib/starter.js');
  const base = defaultConfig('volume2');
  const cfg = { ...base, couple: { ...base.couple, groom: 'Aziz', bride: 'Lola' }, venue: { ...base.venue, name: 'Bahor', address: 'Toshkent' }, event: { ...base.event, date: '2099-05-20' } };
  const site = (slug, id, status, extra = {}, c = cfg) => writeSite(slug, { config: c, meta: { owner: { id, name: 'Mijoz' }, status, price: 70000, createdAt: ago(30), ...extra } });
  site('draft', 501, STATUS.draft);
  site('late', 502, STATUS.draft, { discount: { amount: 5000, reason: 'kanal' } });
  site('paid', 503, STATUS.paid);
  site('in-check', 504, STATUS.receipt); // 70 000 to'lab, chek yuborgan — narxi o'zgarmaydi
  site('bday', 505, STATUS.draft, {}, { ...cfg, person: { name: 'Ali' } });
  site('ny', 506, STATUS.draft, { price: 15000, noDiscount: true }, { ...cfg, kind: 'newyear' });
  site('own', 507, STATUS.draft, { promo: { amount: 10000, until: ago(1), locked: true } });
  recordLead(508, '', { id: 508, first_name: 'Yangi' });

  const day = new Date(Date.now() + 5 * 86400e3 + 5 * 3600e3);
  const dm = `${String(day.getUTCDate()).padStart(2, '0')}.${String(day.getUTCMonth() + 1).padStart(2, '0')}`;
  await onUpdate(msg({ id: 501, first_name: 'X' }, `/aksiya 50% ${dm}`));
  assert.equal(readSale(), null, 'mijoz yoqa olmaydi');
  await onUpdate(msg(ADMIN, '/aksiya 50% 31.02'));
  assert.match(lastTo(ADMIN.id).text, /Foiz 5–90/);
  await onUpdate(msg(ADMIN, `/aksiya 50% ${dm}`));
  assert.equal(readSale(), null, 'tasdiqlanmaguncha yoqilmaydi');
  assert.ok(sentTo(ADMIN.id).some((m) => /<s>70 000 so‘m<\/s> → <b>35 000 so‘m/.test(m.text)));
  assert.deepEqual(buttons(lastTo(ADMIN.id)).map((b) => b.callback_data), ['m:sl:all', 'm:sl:nopaid', 'm:x']);

  calls.length = 0;
  await onUpdate(cb(ADMIN, 'm:sl:nopaid'));
  await waitFor(() => sentTo(ADMIN.id).some((m) => /Yuborildi:/.test(m.text)));
  assert.equal(sentTo(503).length, 0, 'to‘laganga bormaydi');
  assert.equal(sentTo(508).length, 1);
  assert.ok(!buttons(lastTo(508)).some((b) => /^💌 Taklifnomam —/.test(b.text)));
  assert.equal(buttons(lastTo(501))[0].text, '💌 Taklifnomam — 35 000 so‘m');
  assert.ok(!buttons(lastTo(505)).some((b) => /^💌 Taklifnomam —/.test(b.text)), 'tug‘ilgan kunga aksiya yo‘q');
  assert.deepEqual(['draft', 'paid', 'in-check', 'bday', 'ny', 'own'].map((x) => promoAmount(readSite(x))), [35000, 0, 0, 0, 0, 35000]);

  await onUpdate(msg({ id: 508, first_name: 'Yangi' }, '/start'));
  assert.ok(sentTo(508).some((m) => /Aksiya:<\/b> to‘y taklifnomalari −50%[\s\S]*35 000/.test(m.text)));
  await onUpdate(cb({ id: 501, first_name: 'X' }, 'wz:show:draft'));
  assert.match(lastTo(501).text, /Aksiya −50%: <b>35 000 so‘m/);
  for (const [id, slug] of [[501, 'draft'], [502, 'late'], [505, 'bday']]) await onUpdate(cb({ id, first_name: 'X' }, `pay:${slug}`));
  assert.match(lastTo(501).text, /Summa: <b>35 000 so‘m/);
  assert.doesNotMatch(lastTo(501).text, /obuna/, '5 000 lik kanal chegirmasi aksiyaga qo‘shilmaydi');
  assert.match(lastTo(505).text, /Summa: <b>65 000 so‘m/); // tug'ilgan kun: aksiya yo'q, kanal chegirmasi bor
  assert.match(lastTo(502).text, /Summa: <b>35 000 so‘m/);
  await onUpdate(photo({ id: 501, first_name: 'X' }));

  // Aksiya tugadi: chek yuborganniki saqlanadi, qolganlari — to'liq narx
  const until = new Date(Date.now() - 2 * 3600e3).toISOString();
  writeSale({ percent: 50, until });
  assert.equal(promoAmount(readSite('draft')), 35000);
  assert.equal(promoAmount(readSite('late')), 0);
  assert.deepEqual(['draft', 'late'].map((x) => D.channelDiscount(readSite(x))), [0, 5000], 'aksiyadan keyin kanal chegirmasi qaytadi');
  assert.equal(promoAmount(readSite('own')), 10000, 'shaxsiy chegirma qaytadi');
  await onUpdate(cb(ADMIN, 'ok:draft'));
  assert.equal(readSite('draft').meta.paidAmount, 35000);
  await onUpdate(cb({ id: 502, first_name: 'X' }, 'pay:late'));
  assert.match(lastTo(502).text, /Summa: <b>65 000 so‘m/);

  // To'lov sahifasini aksiya vaqtida ochib, chekni 10 daqiqa kechikib yuborgan — chegirma hisoblanadi; keyin ochgan — yo'q
  writeSale({ percent: 50, until: new Date(Date.now() - 600e3).toISOString() });
  assert.equal(D.sealedPromo({ ...readSite('late') }), undefined);
  assert.equal(D.sealedPromo({ ...readSite('late'), meta: { ...readSite('late').meta, awaitingAt: ago(1) } }).amount, 35000);

  await onUpdate(msg(ADMIN, '/aksiya stop'));
  assert.equal(readSale(), null);
});
