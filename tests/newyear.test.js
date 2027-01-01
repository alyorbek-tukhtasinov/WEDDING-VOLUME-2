// «🎄 Yangi yil tabrigi»: matn qoidalari, tabriklar banki, config, saqlash va bot suhbati (soxta Telegram server bilan).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {
  uzApostrophes,
  cleanText,
  charCount,
  parseRecipientName,
  withSuffix,
  fillGreeting,
  pickGreeting,
  RELATIONS,
  NY_LIMITS,
  newYearDate,
  NY_TEMPLATES,
} from '../src/lib/newyear.js';
import { validateConfig, deriveConfig } from '../src/lib/config.js';

const bank = JSON.parse(fs.readFileSync(new URL('../src/lib/ny-bank.json', import.meta.url), 'utf8'));

/* ------------------------------------ Matn qoidalari ------------------------------------ */
test('ʻ va ʼ: oʻ/gʻ — U+02BB, tutuq — U+02BC; har xil kiritish bir xil natija beradi', () => {
  assert.equal(uzApostrophes("O'g'lingiz"), 'Oʻgʻlingiz');
  assert.equal(uzApostrophes('o‘g‘il to’y'), 'oʻgʻil toʻy');
  assert.equal(uzApostrophes("ma'no san`at"), 'maʼno sanʼat');
  assert.equal(uzApostrophes("bog' va tog'-tosh"), 'bogʻ va togʻ-tosh');
  assert.equal(uzApostrophes('Oʻzbekiston'), 'Oʻzbekiston', 'toʻgʻri yozilgani oʻzgarmaydi');
});

test('Tozalash: HTML va skript olib tashlanadi, emoji va qator boʻlinishi qoladi', () => {
  assert.equal(cleanText('<script>alert(1)</script>Salom <b>Madina</b>'), 'alert(1)Salom Madina');
  assert.equal(cleanText('a‮b​c'), 'abc', 'yoʻnalish va koʻrinmas belgilar');
  assert.equal(cleanText('Salom 🎄\n\n\n\nYangi  yil', { multiline: true }), 'Salom 🎄\n\nYangi yil');
  assert.equal(cleanText('bir\nikki'), 'bir ikki', 'bir qatorli maydonda');
  assert.ok(!/[<>]/.test(cleanText('1 < 2 > 0 <img src=x onerror=alert(1)>')));
  assert.equal(charCount('🎄a'), 2, 'emoji — bitta belgi');
});

test('Ism: 2–30 belgi, raqamsiz, bosh harf katta', () => {
  assert.equal(parseRecipientName('madina'), 'Madina');
  assert.equal(parseRecipientName("o'g'iloy opa"), 'Oʻgʻiloy Opa');
  assert.equal(parseRecipientName('M'), null);
  assert.equal(parseRecipientName('Madina2'), null);
  assert.equal(parseRecipientName('a'.repeat(NY_LIMITS.name)), 'A' + 'a'.repeat(NY_LIMITS.name - 1));
  assert.equal(parseRecipientName('a'.repeat(NY_LIMITS.name + 1)), null);
});

test('Qoʻshimchalar: -ga/-ka/-qa, -ning, -dan', () => {
  assert.equal(withSuffix('Madina', 'ga'), 'Madinaga');
  assert.equal(withSuffix('Malik', 'ga'), 'Malikka');
  assert.equal(withSuffix('Tohiq', 'ga'), 'Tohiqqa');
  assert.equal(withSuffix('Jasur', 'ning'), 'Jasurning');
  assert.equal(fillGreeting('{ismga} tabrik. {ismning} kuni.\n{kimdan}', { name: 'Malik' }), 'Malikka tabrik. Malikning kuni.', '{kimdan} boʻsh — qator olib tashlanadi');
});

/* ------------------------------------ Tabriklar banki ------------------------------------ */
test('Bank: har toifada kamida 8 ta, 250–500 belgi, toʻgʻri belgilar, takrorsiz', () => {
  const seen = new Set();
  for (const r of RELATIONS) {
    const list = bank[r.id] || [];
    assert.ok(list.length >= 8, `${r.id}: ${list.length} ta`);
    for (const g of list) {
      const n = charCount(fillGreeting(g.text, { name: 'Madina' }));
      assert.ok(n >= 250 && n <= 500, `${g.id}: ${n} belgi`);
      assert.ok(!/['‘’`]/.test(g.text), `${g.id}: oddiy apostrof`);
      assert.ok(!/[Ѐ-ӿ]/.test(g.text), `${g.id}: kirill harf`);
      for (const p of g.text.match(/\{[^}]*\}/g) || []) assert.ok(['{ism}', '{ismga}', '{ismning}', '{ismni}', '{ismdan}'].includes(p), `${g.id}: ${p}`);
      assert.ok(!seen.has(g.text.slice(0, 25)), `${g.id}: boshlanishi takror`);
      seen.add(g.text.slice(0, 25));
    }
  }
});

test('Bank: «🔄 Boshqasi» — avval koʻrsatilganlar takrorlanmaydi', () => {
  const ids = [];
  for (let i = 0; i < 8; i++) ids.push(pickGreeting(bank, 'onam', { exclude: ids }).id);
  assert.equal(new Set(ids).size, 8);
  assert.equal(pickGreeting(bank, 'yoq'), null);
});

/* ------------------------------------ Config ------------------------------------ */
const nyCfg = (over = {}) => ({
  kind: 'newyear',
  template: 'tutun',
  recipient: { name: 'Madina', relation: 'sevgilim' },
  from: 'Jasur',
  message: 'Yangi yilingiz bilan!',
  photos: [],
  musicTrack: 'none',
  event: { date: '2027-01-01', timezone: '+05:00' },
  ...over,
});

test('Config: Yangi yil tabrigi tekshiruvi va sarlavha', () => {
  assert.deepEqual(validateConfig(nyCfg()), []);
  assert.match(validateConfig(nyCfg({ recipient: { name: 'M', relation: 'sevgilim' } })).join(), /recipient\.name/);
  assert.match(validateConfig(nyCfg({ recipient: { name: 'Madina', relation: 'xyz' } })).join(), /relation/);
  assert.match(validateConfig(nyCfg({ message: '' })).join(), /message/);
  assert.match(validateConfig(nyCfg({ photos: ['a.webp'] }), []).join(), /topilmadi/);
  assert.match(validateConfig(nyCfg({ photos: Array(7).fill('a.webp') })).join(), /6 ta/);
  const d = deriveConfig(nyCfg());
  assert.match(d.title, /Madina, Yangi yilingiz bilan/);
  assert.match(d.description, /Madinaga maxsus Yangi yil tabrigi — Jasur/);
  assert.equal(newYearDate(new Date('2026-12-19T10:00:00Z')), '2027-01-01');
  assert.equal(newYearDate(new Date('2027-01-05T10:00:00Z')), '2027-01-01');
});

/* ------------------------------------ Bot suhbati ------------------------------------ */
const calls = [];
let tgServer;
const ADMIN = 900;
const USER = { id: 777, first_name: 'Jasur', username: 'jasur' };
let upd = 0;

let JPEG;
before(async () => {
  JPEG = await (await import('sharp')).default({ create: { width: 40, height: 30, channels: 3, background: '#c33' } }).jpeg().withExif({ IFD0: { Copyright: 'gps-test' } }).toBuffer();
  tgServer = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url.includes('/file/')) {
        res.setHeader('Content-Type', 'image/jpeg');
        return res.end(JPEG);
      }
      const method = req.url.split('/').pop();
      if (method === 'getFile') return res.end(JSON.stringify({ ok: true, result: { file_path: `photos/${JSON.parse(b).file_id}.jpg`, file_size: 300 } }));
      if (method === 'getChatMember') return res.end(JSON.stringify({ ok: true, result: { status: 'member' } }));
      calls.push({ method, body: b && b.startsWith('{') ? JSON.parse(b) : {} });
      res.end(JSON.stringify({ ok: true, result: method === 'getMe' ? { username: 'taklifimuz_bot' } : { message_id: calls.length } }));
    });
  });
  await new Promise((r) => tgServer.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ny-data-')),
    PANEL_WORK_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ny-work-')),
    TELEGRAM_API: `http://127.0.0.1:${tgServer.address().port}`,
    BOT_TOKEN: '123:TEST',
    ADMIN_TG_IDS: String(ADMIN),
    SITE_DOMAIN: 'documen.uz',
    REQUIRE_SUB: '0',
    CHANNEL_DISCOUNT: '5000', // kanal chegirmasi yoqiq — tabrikka baribir qo'llanmasligi kerak
    PRICE: '70000',
    NY_PRICE: '15000',
    NY_OPEN: '1',
    NY_UNTIL: '2099-01-15',
  });
});
after(() => tgServer?.close());

const sent = () => calls.filter((c) => c.method === 'sendMessage');
const last = () => sent().at(-1)?.body;
const msg = (text, extra = {}, from = USER) => ({ update_id: ++upd, message: { message_id: upd, chat: { id: from.id, type: 'private' }, from, text, ...extra } });
const cb = (data, from = USER) => ({ update_id: ++upd, callback_query: { id: String(upd), from, data, message: { message_id: 1, chat: { id: from.id }, text: 'x' } } });
const buttons = (m) => (m?.reply_markup?.inline_keyboard || []).flat();

test('Bot: menyu → savollar → tayyor tabrik → suratsiz → xulosa → toʻlov (chegirmasiz)', async () => {
  const { onUpdate } = await import('../server/bot.js');
  const { sitesOf, siteDir, readSite, STATUS } = await import('../server/data.js');

  // Deep-link: shablon darhol taklif qilinadi
  await onUpdate(msg('/start ig_story_nyosmon'));
  assert.ok(JSON.stringify(last().reply_markup).includes('new:nyosmon'));
  assert.match(last().text, /15 000 so‘m/);
  // Bosh menyuda tugma bor
  assert.ok(sent().some((m) => JSON.stringify(m.body.reply_markup || {}).includes('Yangi yil tabrigi')));

  await onUpdate(cb('new:nyosmon'));
  assert.match(last().text, /Savol 1\/6[\s\S]*Kimga\?/);
  await onUpdate(cb('wz:relation:onam'));
  assert.match(last().text, /Savol 2\/6/);
  await onUpdate(msg('o'));
  assert.match(last().text, /2–30/);
  await onUpdate(msg("o'g'iloy"));
  assert.match(last().text, /Kimdan\?/);
  await onUpdate(msg('x'.repeat(45)));
  assert.match(last().text, /5 belgi ortiq/);
  await onUpdate(msg("O'g'lingiz Jasurdan"));
  assert.match(last().text, /Tabrik matni/);
  // Tayyor tabrik: ism to'g'ri qo'yiladi, «Boshqasi» boshqa matn beradi
  await onUpdate(cb('wz:nymsg:bank'));
  const first = last().text;
  assert.match(first, /Tayyor tabrik/);
  assert.ok(!first.includes('{ism'), 'oʻrinbosar qolmagan');
  await onUpdate(cb('wz:nymsg:next'));
  assert.notEqual(last().text, first);
  // O'zim yozaman: 600 belgidan oshsa — necha belgi ortiqligi aytiladi
  await onUpdate(cb('wz:nymsg:own'));
  assert.match(last().text, /600 belgigacha/);
  await onUpdate(msg('a'.repeat(612)));
  assert.match(last().text, /12 belgi ortiq/);
  await onUpdate(msg("Onajon, <b>Yangi yil</b> muborak! 🎄\nSog' bo'ling"));
  // Suratlar (ixtiyoriy) — o'tkazib yuboriladi; musiqa — tayyor kuylardan, dizaynniki birinchi
  assert.match(last().text, /Suratlar/);
  await onUpdate(cb('wz:nyphotos:skip'));
  assert.match(last().text, /Savol 6\/6[\s\S]*Musiqa/);
  assert.match(buttons(last())[0].text, /Yulduzli kecha/);
  await onUpdate(cb('wz:nymusic:p:ny-t-osmon')); // eshitib ko'rish
  await onUpdate(cb('wz:nymusic:ny-t-osmon'));
  const sum = last();
  assert.match(sum.text, /Tabrigingiz tayyor/);
  assert.match(sum.text, /Onamga/);
  assert.match(sum.text, /Oʻgʻiloy/);
  assert.match(sum.text, /15 000 so‘m/);
  const view = buttons(sum).find((b) => b.web_app);
  assert.ok(view, 'koʻrish — Mini App tugmasi');

  const [s] = sitesOf(USER.id);
  assert.match(s.slug, /^ogiloy-[a-z0-9]{6}$/, 'manzil taxmin qilib boʻlmaydigan');
  assert.equal(s.config.message, 'Onajon, Yangi yil muborak! 🎄\nSogʻ boʻling', 'HTML olib tashlangan, ʻ/ʼ toʻgʻrilangan');
  assert.equal(s.config.messageSource, 'custom');
  assert.equal(s.config.musicTrack, 'ny-t-osmon');
  assert.ok(fs.statSync(path.join(siteDir(s.slug), 'media', 'music.mp3')).size > 1e5, 'kuy sayt papkasiga tushgan');
  assert.equal(s.meta.price, 15000);
  assert.equal(s.meta.noDiscount, true);
  assert.deepEqual(validateConfig(s.config), []);

  // To'lov: kanal chegirmasi va maxsus chegirma qo'llanmaydi
  await onUpdate(cb(`pay:${s.slug}`));
  const pay = last();
  assert.match(pay.text, /Summa: <b>15 000 so‘m<\/b>/);
  assert.ok(!/chegirma/i.test(pay.text), pay.text);
  assert.equal(readSite(s.slug).meta.status, STATUS.awaiting);

  // «Mening taklifnomalarim»: 🎄 belgisi, video va javoblar tugmalari yo'q
  await onUpdate(msg('📂 Mening taklifnomalarim'));
  assert.match(last().text, /🎄/);
  assert.ok(!JSON.stringify(last().reply_markup).includes('vbuy'));
});

test('Tayyor kuylar: toʻrttasi ham bor, admin yashira oladi', async () => {
  const { listNyTracks, findNyTrack, removeNyTrack, nyTrackPath, setNyTrackFileId, sniffAudio } = await import('../server/ny-music.js');
  const list = listNyTracks().filter((t) => t.tayyor);
  assert.equal(list.length, 4);
  for (const t of list) assert.equal(sniffAudio(fs.readFileSync(nyTrackPath(t))), 'mp3', t.id);
  assert.equal(listNyTracks('sovga')[0].id, 'ny-t-jingle');
  setNyTrackFileId('ny-t-milliy', 'F1');
  assert.equal(findNyTrack('ny-t-milliy').fileId, 'F1');
  assert.equal(removeNyTrack('ny-t-milliy'), true);
  assert.equal(findNyTrack('ny-t-milliy'), null);
  assert.equal(listNyTracks().filter((t) => t.tayyor).length, 3);
});

test('Bot: admin musiqa yuklaydi → mijoz eshitib tanlaydi; tabrik matni bankdan; surat WebP boʻlib saqlanadi', async () => {
  const { onUpdate } = await import('../server/bot.js');
  const { sitesOf, siteDir } = await import('../server/data.js');
  const { listNyTracks } = await import('../server/ny-music.js');
  const ADM = { id: ADMIN, first_name: 'Admin' };
  // MP3 sarlavhasi (ID3) bilan soxta fayl — tur mazmunidan aniqlanadi (soxta Telegram fayl sifatida rasm beradi,
  // shuning uchun trek to'g'ridan-to'g'ri qo'shiladi; botdagi yuklash yo'li addNyTrack'ni chaqiradi)
  const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(2000, 1)]);
  const { addNyTrack } = await import('../server/ny-music.js');
  assert.throws(() => addNyTrack(Buffer.from('not audio at all'), 'x'), /MP3/);
  addNyTrack(mp3, 'Jingle Bells — pianino', { addedBy: ADMIN });
  await onUpdate(msg('/musiqa', {}, ADM));
  assert.match(last().text, /Jingle Bells/);
  const [track] = listNyTracks();

  const U2 = { id: 778, first_name: 'Dilnoza' };
  await onUpdate(msg('🎄 Yangi yil tabrigi', {}, U2));
  assert.ok(calls.at(-1).method === 'sendPhoto', 'dizayn rasmli kartada');
  await onUpdate(cb('wz:nytemplate:nyosmon', U2));
  await onUpdate(cb('wz:relation:dost', U2));
  await onUpdate(msg('Malik', {}, U2));
  await onUpdate(cb('wz:nyfrom:-', U2));
  await onUpdate(cb('wz:nymsg:bank', U2));
  await onUpdate(cb('wz:nymsg:ok', U2));
  assert.match(last().text, /Suratlar/);
  // Surat (albom) — WebP ga aylanadi
  await onUpdate({ update_id: ++upd, message: { message_id: upd, chat: { id: U2.id, type: 'private' }, from: U2, photo: [{ file_id: 'p1', width: 1, height: 1 }] } });
  assert.match(last().text, /1\/6/);
  await onUpdate(cb('wz:nyphotos:done', U2));
  assert.match(last().text, /Savol 6\/6[\s\S]*Musiqa/);
  assert.ok(JSON.stringify(last().reply_markup).includes('Jingle Bells'));
  await onUpdate(cb(`wz:nymusic:${track.id}`, U2));
  const sum = last();
  assert.match(sum.text, /Tabrigingiz tayyor/);
  assert.match(sum.text, /Jingle Bells/);
  const [s] = sitesOf(U2.id);
  assert.equal(s.config.messageSource, 'bank');
  assert.match(s.config.message, /Malik/);
  assert.equal(s.config.photos.length, 1);
  assert.match(s.config.photos[0], /^n-.+\.webp$/);
  const img = fs.readFileSync(path.join(siteDir(s.slug), 'media', s.config.photos[0]));
  assert.equal(img.subarray(8, 12).toString(), 'WEBP');
  const meta = await (await import('sharp')).default(img).metadata();
  assert.equal(meta.exif, undefined, 'EXIF olib tashlangan');
  assert.equal(s.config.music, 'music.mp3');
  assert.ok(fs.existsSync(path.join(siteDir(s.slug), 'media', 'music.mp3')));
  assert.deepEqual(validateConfig(s.config, fs.readdirSync(path.join(siteDir(s.slug), 'media'))), []);

  // Ismni o'zgartirish: bankdagi matn ham yangi ism bilan
  await onUpdate(cb(`wz:edit:${s.slug}:nyname`, U2));
  await onUpdate(msg('Tohiq', {}, U2));
  const s2 = (await import('../server/data.js')).readSite(s.slug);
  assert.match(s2.config.message, /Tohiq/);
  assert.ok(!/Malik/.test(s2.config.message));
});

test('Mavsum yopiq (NY_OPEN yoʻq): oddiy mijozga tugma koʻrinmaydi, admin koʻradi', async () => {
  const { nyOpen } = await import('../server/telegram.js');
  process.env.NY_OPEN = '0';
  try {
    assert.equal(nyOpen(12345), false);
    assert.equal(nyOpen(ADMIN), true);
    process.env.NY_OPEN = '1';
    process.env.NY_UNTIL = '2000-01-15';
    assert.equal(nyOpen(ADMIN), false, 'mavsum tugagach hech kimga');
  } finally {
    process.env.NY_OPEN = '1';
    process.env.NY_UNTIL = '2099-01-15';
  }
});

test('Shablonlar: tayyorlari toʻliq ulangan (sayt, koʻrinish, namuna, ulashish rasmi)', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const has = (...p) => fs.existsSync(path.join(root, ...p));
  const ready = NY_TEMPLATES.filter((t) => t.ready);
  assert.ok(ready.length > 0);
  const korinish = fs.readFileSync(path.join(root, 'panel', 'korinish.js'), 'utf8');
  const panelVite = fs.readFileSync(path.join(root, 'panel', 'vite.config.js'), 'utf8');
  for (const t of ready) {
    assert.ok(has('templates', t.id, 'index.html'), `${t.id}: shablon`);
    assert.ok(has('clients', t.demo, 'config.json'), `${t.id}: namuna sayt`);
    assert.deepEqual(validateConfig(JSON.parse(fs.readFileSync(path.join(root, 'clients', t.demo, 'config.json'), 'utf8'))), []);
    assert.ok(has('panel', `preview-${t.id}.html`) && panelVite.includes(`'preview-${t.id}'`) && korinish.includes(`${t.id}: '${t.id}'`), `${t.id}: botdagi koʻrinish`);
    assert.ok(has('public', 'images', `og-${t.id}.jpg`), `${t.id}: ulashish rasmi`);
    const demo = JSON.parse(fs.readFileSync(path.join(root, 'clients', t.demo, 'config.json'), 'utf8'));
    assert.ok(demo.music && demo.musicTrack !== 'none' && has('clients', t.demo, 'media', demo.music), `${t.id}: namuna musiqasi`);
  }
});

test('«Yangi yil osmoni»: har bir «Kimga?» uchun oʻz matni, 6 ta tilagi va shakli bor; eski «tutun» saytlari ham yaroqli', async () => {
  const { ODAMLAR, NAMUNA, matnlar } = await import('../templates/nyosmon/matn.js');
  const { RELATION_IDS } = await import('../src/lib/newyear.js');
  assert.deepEqual(Object.keys(ODAMLAR).sort(), [...RELATION_IDS].sort());
  assert.deepEqual(Object.keys(NAMUNA).sort(), [...RELATION_IDS].sort());
  const korilgan = new Set();
  for (const id of RELATION_IDS) {
    const m = matnlar(id);
    assert.equal(m.tilaklar.length, 6, id);
    assert.equal(m.shakl.tilak.length, 6, id);
    for (const [a, b] of m.shakl.chiziq) assert.ok(m.shakl.tilak[a] && m.shakl.tilak[b], id);
    for (const t of m.tilaklar) {
      assert.ok(!korilgan.has(t), `takror tilak: ${t}`);
      korilgan.add(t);
    }
    // Sen/siz aralashmasin
    const hammasi = Object.values(m).flat().filter((x) => typeof x === 'string').join(' ');
    if (m.murojaat === 'sen') assert.ok(!/\b(siz|sizga|sizni|sizning)\b|ingiz\b/i.test(hammasi), id);
    else assert.ok(!/\b(sen|senga|seni|sening)\b/i.test(hammasi), id);
  }
  assert.deepEqual(validateConfig(nyCfg({ template: 'nyosmon' })), []);
  assert.deepEqual(validateConfig(nyCfg({ template: 'tutun' })), []);
});

test('3D saytlar (globus, sovga, milliy): har bir «Kimga?» uchun oʻz matni va tilaklari bor, sen/siz aralashmaydi', async () => {
  const { matnlar, NAMUNA, ODAMLAR } = await import('../templates/_ny3d/matn.js');
  const BUYUM = ['yurak', 'yulduz', 'uy', 'quyosh', 'kalit', 'oy', 'samolyot', 'barg', 'toj', 'soat', 'nota', 'gul'];
  const SONI = { globus: 5, sovga: 6, milliy: 6 };
  assert.deepEqual(Object.keys(ODAMLAR).sort(), RELATIONS.map((r) => r.id).sort());
  const korilgan = new Set();
  for (const r of RELATIONS) {
    for (const [sayt, son] of Object.entries(SONI)) {
      const T = matnlar(sayt, r.id);
      const joy = `${sayt}/${r.id}`;
      assert.equal(T.tilaklar.length, son, joy);
      for (const maydon of ['tabrik', 'kirish', 'xat', 'yakun', 'och', 'bos', 'boshidan']) assert.ok(T[maydon], `${joy}: ${maydon}`);
      for (const t of T.tilaklar) {
        const matn = sayt === 'sovga' ? t[1] : t;
        if (sayt === 'sovga') assert.ok(BUYUM.includes(t[0]), `${joy}: ${t[0]}`);
        assert.ok(!korilgan.has(matn), `${joy}: takror tilak — ${matn}`);
        korilgan.add(matn);
      }
      const hammasi = [T.kirish, T.xat, T.yakun, T.tabrik, T.bos, ...T.tilaklar.flat()].join(' ');
      assert.ok(!/['‘’`]/.test(hammasi), `${joy}: oddiy apostrof`);
      if (T.murojaat === 'sen') assert.doesNotMatch(hammasi, /\b(siz|sizga|sizni|sizning|sizdan)\b/i, joy);
      else assert.doesNotMatch(hammasi, /\b(sen|senga|seni|sening|sendan|senday)\b/i, joy);
    }
    const [ism, kimdan, tugma, n] = NAMUNA[r.id];
    assert.ok(ism && kimdan && tugma && bank[r.id][n], `namuna: ${r.id}`);
  }
  for (const template of Object.keys(SONI)) {
    assert.deepEqual(validateConfig(nyCfg({ template })), []);
    const demo = JSON.parse(fs.readFileSync(new URL(`../clients/demo-${template}/config.json`, import.meta.url), 'utf8'));
    assert.deepEqual(validateConfig(demo), []);
    assert.equal(demo.message, fillGreeting(bank[demo.recipient.relation].find((g) => g.id === demo.bankId).text, { name: demo.recipient.name }), `demo-${template}: bankdagi matn`);
  }
});
