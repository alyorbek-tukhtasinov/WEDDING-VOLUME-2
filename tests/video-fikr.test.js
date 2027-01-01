// Havola yuborilgach darhol fikr so'rash; video zakaz natijasi adminga (soxta Telegram, soxta yig'ish va render).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const calls = [];
const OWNER = 555;
let srv, bot, data, starter, upd = 0, failVideo = false;

before(async () => {
  srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const method = req.url.split('/').pop();
      const raw = Buffer.concat(chunks).toString();
      const upload = /multipart/.test(req.headers['content-type'] || '');
      const field = (n) => new RegExp(`name="${n}"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--`).exec(raw)?.[1];
      const body = upload ? { chat_id: field('chat_id'), caption: field('caption'), reply_markup: JSON.parse(field('reply_markup') || 'null'), upload } : raw ? JSON.parse(raw) : {};
      calls.push({ method, body });
      res.setHeader('Content-Type', 'application/json');
      if (method === 'sendVideo' && failVideo) return res.end(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden' }));
      res.end(JSON.stringify({ ok: true, result: { message_id: calls.length, ...(method === 'sendVideo' ? { video: { file_id: 'VID' } } : {}) } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-fikr-'));
  // Og'ir skriptlar o'rniga: build-one va render-video faqat natija faylini yozadi
  const stub = path.join(dir, 'stub.mjs');
  fs.writeFileSync(stub, `import fs from 'node:fs'; import path from 'node:path';
const [, script = '', slug, , out] = process.argv;
if (script.endsWith('render-video.js')) { fs.writeFileSync(out, 'mp4'); console.log('— 12.0 s video'); process.exit(0); }
if (script.endsWith('cover.js')) { if (slug === 'rasmsiz') process.exit(1); fs.writeFileSync(out, 'jpg'); process.exit(0); }
if (script.endsWith('build-one.js')) { const d = path.join(process.env.DATA_DIR, 'built', slug); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), 'x'); process.exit(0); }
`);
  Object.assign(process.env, {
    DATA_DIR: path.join(dir, 'data'), SITES_DIR: path.join(dir, 'sites'), BOT_SKIP_WAIT: '1',
    TELEGRAM_API: `http://127.0.0.1:${srv.address().port}`, BOT_TOKEN: '1:T', ADMIN_TG_IDS: '900', SITE_DOMAIN: 'x.uz', REQUIRE_SUB: '0', CHANNEL_DISCOUNT: '0',
  });
  fs.mkdirSync(process.env.SITES_DIR, { recursive: true });
  bot = await import('../server/bot.js');
  data = await import('../server/data.js');
  starter = await import('../src/lib/starter.js');
  data.ensureDirs();
  // Bot ishga tushiradigan skriptlarga stub --import orqali ulanadi
  const { default: cp } = await import('node:child_process');
  const { syncBuiltinESMExports } = await import('node:module');
  const spawn = cp.spawn;
  cp.spawn = (cmd, args, opts) => spawn(cmd, ['--import', pathToFileURL(stub).href, ...args], opts);
  syncBuiltinESMExports();
});
after(() => srv?.close());

function site(slug, meta = {}) {
  const c = starter.defaultConfig('volume2');
  data.writeSite(slug, { config: { ...c, couple: { ...c.couple, groom: 'Ali', bride: 'Gul' }, event: { ...c.event, date: '2099-05-20' } }, meta: { owner: { id: OWNER, name: 'Dilnoza' }, status: 'receipt', price: 70000, createdAt: new Date().toISOString(), ...meta } });
}
const meta = (slug) => data.readSite(slug).meta;
const to = (id, method = 'sendMessage') => calls.filter((c) => c.method === method && String(c.body.chat_id) === String(id)).map((c) => c.body);
const press = (id, d) => bot.onUpdate({ update_id: ++upd, callback_query: { id: '1', from: { id, first_name: 'X' }, data: d, message: { message_id: 5, chat: { id }, text: 'x' } } });
const say = (id, text) => bot.onUpdate({ update_id: ++upd, message: { message_id: ++upd, chat: { id, type: 'private' }, from: { id, first_name: 'X' }, text } });
async function until(fn) {
  for (let i = 0; i < 200; i++) {
    await bot.processQueue();
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail('kutilgan natija kelmadi: ' + JSON.stringify(calls.slice(-5)));
}

test('To‘lov → havola → darhol fikr so‘raladi, bir marta; javobsiz qolsa to‘ydan keyin yana', async () => {
  site('ali-gul');
  await press(900, 'ok:ali-gul');
  await until(() => meta('ali-gul').review && /baholang/.test(to(OWNER).at(-1)?.text));
  const cover = to(OWNER, 'sendPhoto').at(-1);
  assert.match(cover.caption, /Ali &amp; Gul[\s\S]*taklifnomangiz tayyor/);
  const [open, share] = cover.reply_markup.inline_keyboard.flat();
  assert.equal(open.url, 'https://ali-gul.x.uz');
  const q = new URL(share.url).searchParams;
  assert.equal(new URL(share.url).pathname, '/share/url');
  assert.equal(q.get('url'), 'https://ali-gul.x.uz');
  assert.match(q.get('text'), /Ali & Gul[\s\S]*20-may 2099/);
  const mine = calls.filter((c) => String(c.body.chat_id) === String(OWNER));
  assert.equal(mine.at(-3).method, 'sendPhoto', 'rasm → tafsilot → baho');
  assert.match(mine.at(-2).body.text, /ali-gul\.x\.uz[\s\S]*Mening taklifnomalarim/);
  assert.equal(mine.at(-2).body.disable_notification, true);
  assert.match(JSON.stringify(mine.at(-2).body.reply_markup), /vbuy:ali-gul/, 'video taklifi joyida');
  assert.equal(to(OWNER).at(-1).reply_markup.inline_keyboard[0].length, 5);

  const asked = () => to(OWNER).filter((m) => /baholang/.test(m.text)).length;
  data.enqueue({ type: 'build', slug: 'ali-gul', reason: 'test', notify: true });
  await until(() => to(OWNER, 'sendPhoto').length === 2);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(asked(), 1);

  await bot.askReviews({}, { anyHour: true });
  assert.equal(asked(), 1, 'to‘y hali bo‘lmagan');
  const s = data.readSite('ali-gul');
  const date = new Date(Date.now() + 5 * 3600e3 - 86400e3).toISOString().slice(0, 10);
  data.writeSite('ali-gul', { ...s, config: { ...s.config, event: { ...s.config.event, date } } });
  await bot.askReviews({}, { anyHour: true });
  await bot.askReviews({}, { anyHour: true });
  assert.equal(asked(), 2, 'to‘ydan keyin faqat bir marta');
});

test('Muqova rasmi chiqmasa — xuddi shu xabar va tugmalar rasmsiz boradi', async () => {
  site('rasmsiz');
  await press(900, 'ok:rasmsiz');
  await until(() => meta('rasmsiz').review);
  const m = to(OWNER).find((x) => /taklifnomangiz tayyor/.test(x.text));
  assert.equal(m.reply_markup.inline_keyboard.flat()[0].url, 'https://rasmsiz.x.uz');
});

test('Darhol so‘rovga baho va fikr → adminga boradi, to‘ydan keyin qayta so‘ralmaydi', async () => {
  site('baho', { status: 'paid', review: { status: 'asked', stage: 'ready' } });
  await press(OWNER, 'rv:baho:5');
  assert.match(to(OWNER).at(-1).text, /nimasi yoqdi/);
  await say(OWNER, 'Juda chiroyli');
  assert.match(to(900).at(-1).text, /Juda chiroyli/);
  assert.equal(meta('baho').review.status, 'pending');
  const n = to(OWNER).length;
  await bot.askReviews({}, { anyHour: true });
  assert.equal(to(OWNER).length, n);
});

test('Yangi yil tabrigi egasidan fikr so‘ralmaydi', async () => {
  const { NY_TEMPLATES } = await import('../src/lib/newyear.js');
  const c = starter.defaultConfig('volume2');
  data.writeSite('ny', { config: { ...c, kind: 'newyear', template: NY_TEMPLATES[0].id, recipient: { name: 'Lola' } }, meta: { owner: { id: 556 }, status: 'paid' } });
  data.enqueue({ type: 'build', slug: 'ny', notify: true });
  await until(() => to(556).length);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(to(556).length, 1);
  assert.match(to(556, 'sendPhoto')[0].caption, /Lola[\s\S]*tabrigingiz tayyor/);
  assert.match(new URL(to(556, 'sendPhoto')[0].reply_markup.inline_keyboard.flat()[1].url).searchParams.get('text'), /Lola, sizga Yangi yil tabrigi/);
  assert.equal(meta('ny').review, undefined);
});

test('Video mijozga yuborildi → adminga xabar, video faqat bosilganda; /videolar holatni ko‘rsatadi', async () => {
  site('kino', { status: 'paid', video: { status: 'paid', price: 15000 } });
  data.enqueue({ type: 'video', slug: 'kino', notify: true });
  await until(() => /mijozga yuborildi[\s\S]*Dilnoza/.test(to(900).at(-1)?.text));
  assert.equal(to(OWNER, 'sendVideo').length, 1);
  assert.equal(to(900, 'sendVideo').length, 0, 'video o‘zi kelmaydi');
  assert.equal(to(900).at(-1).reply_markup.inline_keyboard[0][0].callback_data, 'vsee:kino');
  await press(OWNER, 'vsee:kino');
  assert.equal(to(OWNER, 'sendVideo').length, 1, 'faqat admin');
  await press(900, 'vsee:kino');
  assert.equal(to(900, 'sendVideo')[0].video, 'VID');
  assert.equal(to(OWNER, 'sendVideo').length, 1);
  assert.ok(meta('kino').video.sentAt);
  await say(900, '/videolar');
  assert.match(to(900).at(-1).text, /Ali &amp; Gul[\s\S]*mijozga yuborilgan ✅/);
  assert.ok(to(900).at(-1).reply_markup.inline_keyboard.flat().some((b) => b.callback_data === 'vsee:kino'));
  await say(OWNER, '/videolar');
  assert.doesNotMatch(to(OWNER).at(-1).text, /Video zakazlar/);
});

test('Video mijozga yetib bormasa — admin ogohlantiriladi', async () => {
  failVideo = true;
  site('xato', { status: 'paid', video: { status: 'paid', price: 15000 } });
  data.enqueue({ type: 'video', slug: 'xato', notify: true });
  await until(() => /yuborilmadi/.test(to(900).at(-1)?.text));
  failVideo = false;
  await say(900, '/videolar');
  assert.match(to(900).at(-1).text, /yuborilmagan ⚠️/);
});
