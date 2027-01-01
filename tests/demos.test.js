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
      const body = upload ? { chat_id: field('chat_id'), caption: field('caption'), ...(field('media') ? { media: JSON.parse(field('media')) } : {}), reply_markup: JSON.parse(field('reply_markup')) } : raw ? JSON.parse(Buffer.from(raw, 'latin1').toString()) : {};
      const call = { method: req.url.split('/').pop(), upload, body };
      calls.push(call);
      res.setHeader('Content-Type', 'application/json');
      const err = reject?.(call);
      if (err) return res.end(JSON.stringify({ ok: false, ...err }));
      res.end(JSON.stringify({ ok: true, result: { message_id: calls.length, ...(/^(sendPhoto|editMessageMedia)$/.test(call.method) ? { photo: [{ file_id: 'kichik' }, { file_id: `F${calls.length}` }] } : {}) } }));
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
const datas = (c) => buttons(c).map((b) => b.callback_data || b.url);
const since = (from, method) => calls.slice(from).filter((c) => c.method === method);

test('Har namunaning rasmi bor', async () => {
  const { DEMOS, shotFile } = await import('../server/demos.js');
  for (const d of DEMOS) assert.ok(fs.existsSync(shotFile(d.id)), `${d.id}: node server/demo-shots.js ${d.id}`);
});

test('Namuna saytlarining sanasi kelajakda: sanoq va mehmonlar javobi ochiq turadi', async () => {
  const { DEMOS } = await import('../server/demos.js');
  for (const d of DEMOS.filter((x) => x.group === 'toy' || x.id === 'klassik')) {
    const dir = new URL(`../clients/${d.slug}/`, import.meta.url);
    const c = fs.existsSync(new URL('config.json', dir)) ? JSON.parse(fs.readFileSync(new URL('config.json', dir), 'utf8')) : (await import(new URL('config.js', dir).href)).default;
    assert.match(c.event.date, /^2030-/, d.slug);
    if (c.rsvp?.deadline) assert.match(c.rsvp.deadline, /^2030-/, d.slug);
  }
});

test('Namunalar: bitta karta ◀ ▶ bilan varaqlanadi, boshida eng zo‘r uchtasi', async () => {
  const { onUpdate } = await import('../server/bot.js');
  await onUpdate(press(1, 'demos'));
  assert.deepEqual(datas(calls.at(-1)), ['demos:toy', 'demos:tk', 'new:'], 'Yangi yil mavsumi yopiq — ko‘rinmaydi');

  let from = calls.length;
  await onUpdate(press(1, 'demos:toy'));
  assert.equal(since(from, 'sendPhoto').length, 1, '11 ta emas, bitta xabar');
  const card = since(from, 'sendPhoto')[0];
  assert.match(card.body.caption, /Saroy/);
  assert.match(card.body.caption, /70 000/);
  assert.deepEqual(datas(card), ['g:d:toy:10', 'noop', 'g:d:toy:1', 'https://demo-saroy.documen.uz', 'new:saroy', 'demos:tk']);
  assert.equal(buttons(card)[1].text, '1/11');

  from = calls.length;
  await onUpdate(press(1, 'g:d:toy:1'));
  assert.equal(since(from, 'sendPhoto').length, 0, 'yangi xabar yubormaydi');
  const next = since(from, 'editMessageMedia')[0];
  assert.ok(next.upload);
  assert.match(next.body.media.caption, /Chimildiq/);
  assert.ok(datas(next).includes('new:chimildiq'));
  await onUpdate(press(1, 'g:d:toy:2'));
  assert.match(since(from, 'editMessageMedia')[1].body.media.caption, /osmoni/);

  from = calls.length;
  await onUpdate(press(2, 'demos:toy'));
  await onUpdate(press(2, 'g:d:toy:1'));
  assert.match(since(from, 'sendPhoto')[0].body.photo, /^F\d+$/, 'ikkinchi safar file_id bilan');
  assert.match(since(from, 'editMessageMedia')[0].body.media.media, /^F\d+$/);
});

test('Varaqlash: yaroqsiz file_id — qayta yuklanadi; tahrirlab bo‘lmasa — yangi xabar; takror bosish — jim', async () => {
  const { onUpdate } = await import('../server/bot.js');
  reject = (c) => (!c.upload && /^F/.test(c.body.photo || c.body.media?.media || '') ? { error_code: 400, description: 'Bad Request: wrong file identifier' } : null);
  let from = calls.length;
  await onUpdate(press(3, 'g:d:toy:0'));
  assert.ok(since(from, 'editMessageMedia').at(-1).upload);

  reject = (c) => (c.method === 'editMessageMedia' ? { error_code: 400, description: 'Bad Request: message to edit not found' } : null);
  from = calls.length;
  await onUpdate(press(3, 'g:d:toy:1'));
  assert.equal(since(from, 'sendPhoto').length, 1);

  reject = (c) => (c.method === 'editMessageMedia' ? { error_code: 400, description: 'Bad Request: message is not modified' } : null);
  from = calls.length;
  await onUpdate(press(3, 'g:d:toy:1'));
  assert.equal(since(from, 'sendPhoto').length, 0);
  reject = null;
});

test('Yangi yil bo‘limi mavsum yopiq bo‘lsa ochilmaydi; buzuq tugma xato bermaydi', async () => {
  const { onUpdate } = await import('../server/bot.js');
  let from = calls.length;
  await onUpdate(press(4, 'demos:yangiyil'));
  await onUpdate(press(4, 'g:d:yangiyil:0'));
  await onUpdate(press(4, 'g:d:toy:99'));
  assert.ok(since(from, 'sendMessage').every((c) => /Qaysi biri kerak/.test(c.body.text)));
  assert.ok(since(from, 'editMessageMedia').every((c) => !/Yangi yil/.test(c.body.media.caption)));
});

test('Yaratish: dizayn rasmli kartadan tanlanadi; rasm ketmasa — oddiy ro‘yxat', async () => {
  const { onUpdate } = await import('../server/bot.js');
  await onUpdate(press(5, 'new:'));
  let from = calls.length;
  await onUpdate(press(5, 'wz:kind:wedding'));
  const card = since(from, 'sendPhoto')[0];
  assert.match(card.body.caption, /Dizaynni tanlang/);
  assert.deepEqual(datas(card), ['g:w:toy:10', 'noop', 'g:w:toy:1', 'https://demo-saroy.documen.uz', 'wz:template:saroy']);
  from = calls.length;
  await onUpdate(press(5, 'g:w:toy:1'));
  assert.ok(datas(since(from, 'editMessageMedia')[0]).includes('wz:template:chimildiq'));
  await onUpdate(press(5, 'wz:template:chimildiq'));
  assert.match(calls.at(-1).body.text, /Qanday marosim/);

  await onUpdate(press(6, 'new:'));
  reject = (c) => (c.method === 'sendPhoto' ? { error_code: 400, description: 'Bad Request: nimadir' } : null);
  await onUpdate(press(6, 'wz:kind:wedding'));
  reject = null;
  assert.equal(calls.at(-1).method, 'sendMessage');
  assert.equal(buttons(calls.at(-1)).length, 11);
});

test('Hamma dizayn kartada bor va yaratishda tanlansa bo‘ladi', async () => {
  const { DEMOS } = await import('../server/demos.js');
  const { DESIGNS, BDESIGNS, NYDESIGNS } = await import('../server/bot-wizard.js');
  const ids = (g) => DEMOS.filter((d) => d.group === g).map((d) => d.id).sort();
  for (const [g, list] of [['toy', DESIGNS], ['tk', BDESIGNS], ['yangiyil', NYDESIGNS]]) assert.deepEqual(ids(g), list.map(([id]) => id).sort(), g);
});
