// «👀 Namunalar»: bo'lim tanlanadi → har dizayn rasmi, ostida havolasi; rasm Telegram'ga bir marta yuklanadi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const calls = [];
let srv;
let upd = 0;
let reject = null; // (call) => xato javobi
before(async () => {
  srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('latin1');
      const upload = /multipart/.test(req.headers['content-type'] || '');
      const field = (n) => Buffer.from(new RegExp(`name="${n}"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--`).exec(raw)?.[1] || '', 'latin1').toString();
      const body = upload ? { chat_id: field('chat_id'), caption: field('caption'), reply_markup: JSON.parse(field('reply_markup')) } : raw ? JSON.parse(Buffer.from(raw, 'latin1').toString()) : {};
      const call = { method: req.url.split('/').pop(), upload, body };
      calls.push(call);
      res.setHeader('Content-Type', 'application/json');
      const err = reject?.(call);
      if (err) return res.end(JSON.stringify({ ok: false, ...err }));
      res.end(JSON.stringify({ ok: true, result: { message_id: calls.length, ...(call.method === 'sendPhoto' ? { photo: [{ file_id: 'kichik' }, { file_id: `F${calls.length}` }] } : {}) } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'demos-data-')),
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`,
    BOT_TOKEN: '123:TEST',
    ADMIN_TG_IDS: '900',
    SITE_DOMAIN: 'documen.uz',
    NY_OPEN: '0',
  });
});
after(() => srv?.close());

const press = (id, data) => ({ update_id: ++upd, callback_query: { id: String(upd), from: { id, first_name: 'A' }, data, message: { message_id: 5, chat: { id } } } });
const buttons = (c) => c.body.reply_markup.inline_keyboard.flat();
/** Ro'yxat fonda ketadi — yakuniy xabargacha kutamiz */
async function finished(from) {
  for (let i = 0; i < 200; i++) {
    const end = calls.slice(from).find((c) => c.method === 'sendMessage' && /Yoqqan dizayn/.test(c.body.text));
    if (end) return end;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('yakuniy xabar kelmadi');
}

test('Har namunaning rasmi bor', async () => {
  const { DEMOS, shotFile } = await import('../server/demos.js');
  for (const d of DEMOS) assert.ok(fs.existsSync(shotFile(d.id)), `${d.id}: node server/demo-shots.js ${d.id}`);
});

test('Namunalar: bo‘lim → rasm va havola; ikkinchi safar qayta yuklanmaydi', async () => {
  const { onUpdate } = await import('../server/bot.js');
  await onUpdate(press(1, 'demos'));
  const menu = calls.at(-1);
  assert.match(menu.body.text, /Namunalar/);
  assert.deepEqual(buttons(menu).map((b) => b.callback_data), ['demos:toy', 'demos:tk', 'new:'], 'Yangi yil mavsumi yopiq — ko‘rinmaydi');

  let from = calls.length;
  await onUpdate(press(1, 'demos:toy'));
  await onUpdate(press(1, 'demos:toy')); // ikki marta bosish — bitta ro'yxat
  const end = await finished(from);
  const cards = calls.slice(from).filter((c) => c.method === 'sendPhoto');
  assert.equal(cards.length, 11);
  assert.ok(cards.every((c) => c.upload));
  const osmon = cards.find((c) => /osmoni/.test(c.body.caption));
  assert.match(osmon.body.caption, /demo-osmon\.documen\.uz/);
  assert.deepEqual(buttons(osmon).map((b) => b.url || b.callback_data), ['https://demo-osmon.documen.uz', 'new:osmon']);
  assert.deepEqual(buttons(end).map((b) => b.callback_data), ['demos:tk']);

  from = calls.length;
  await onUpdate(press(2, 'demos:toy'));
  await finished(from);
  const again = calls.slice(from).filter((c) => c.method === 'sendPhoto');
  assert.equal(again.length, 11);
  assert.ok(again.every((c) => !c.upload && /^F\d+$/.test(c.body.photo)), 'file_id bilan ketadi');
});

test('Namunalar: yaroqsiz file_id — qayta yuklanadi; Yangi yil faqat ochiq bo‘lganda', async () => {
  const { sendDemos } = await import('../server/demos.js');
  reject = (c) => (c.method === 'sendPhoto' && !c.upload ? { error_code: 400, description: 'wrong file identifier' } : null);
  let from = calls.length;
  await sendDemos(3, 3, 'toy');
  assert.equal(calls.slice(from).filter((c) => c.upload).length, 11);
  reject = null;

  from = calls.length;
  await sendDemos(3, 3, 'yangiyil');
  assert.match(calls.at(-1).body.text, /Qaysi biri kerak/);
  assert.equal(calls.slice(from).filter((c) => c.method === 'sendPhoto').length, 0);
});
