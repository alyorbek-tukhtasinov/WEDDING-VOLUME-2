// Botda oddiy suhbat orqali taklifnoma yaratish (Mini App o'rniga): savollar birma-bir, tanlovlar — tugmalar.
// Oxirida — xulosa, "NAMUNA" belgili ko'rinish havolasi, "✏️ O'zgartirish" va "💳 To'lov qilish".
// Saqlash Mini App bilan bir xil qoidalar bo'yicha (app-api.js save) — to'lov, chek va yig'ish o'zgarmagan.
//
// Holat: <DATA_DIR>/wizard.json — { [userId]: { slug, step, data, edit } } (bot qayta ishga tushsa ham saqlanadi).
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, ROOT, readSite, STATUS, promoOf } from './data.js';
import { MUSIC_LIBRARY, findTrack } from '../src/lib/music.js';
import { tg, tgUpload, tgDownload, previewButton, siteUrlOf, siteDomain, fmtSum, fmtWhen, PRICE, NY_PRICE, nyOpen } from './telegram.js';
import { NY_TEMPLATES, findNyTemplate, RELATIONS, findRelation, NY_LIMITS, parseRecipientName, cleanText, charCount, fillGreeting, pickGreeting, isNewYear } from '../src/lib/newyear.js';
import { listNyTracks, findNyTrack, nyTrackPath, setNyTrackFileId } from './ny-music.js';
import { save, saveBirthday, saveBotPhoto, saveNewYear, saveNyPhoto, APP_TEMPLATES, BDAY_TEMPLATES, BDAY_SLOTS, MAX_BDAY_PHOTOS } from './app-api.js';
import { EVENTS, findEvent } from '../src/lib/events.js';
import { parseMapInput, googleLink, yandexLink } from '../src/lib/maps.js';
import { MONTHS, validateConfig, isValidDate, ageOf } from '../src/lib/config.js';
import { todayIso } from '../src/lib/starter.js';
import { track } from './funnel.js';
import { sendGallery } from './demos.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// Dizaynlar (bot ko'rsatadigan tartibda) va namunalari
export const DESIGNS = [
  ['saroy', '👑 Saroy (zarhal zal)', 'demo-saroy'],
  ['chimildiq', '🎀 Chimildiq (atlas parda)', 'demo-chimildiq'],
  ['osmon', '🌌 Yulduzli osmon', 'demo-osmon'],
  ['volume5', '💃 Our Story', 'demo-volume5'],
  ['volume3', '🌿 Yashil bog‘', 'demo-volume3'],
  ['volume4', '🌸 Pushti bog‘', 'demo-volume4'],
  ['volume2', '🕊 Klassik (oq-oltin konvert)', 'demo'],
  ['suzani', '🪡 Suzani', 'demo-suzani'],
  ['bulut', '✈️ Bulutlar ustida', 'demo-bulut'],
  ['kitob', '📖 3D sehrli kitob', 'demo-kitob'],
  ['yz', '🎬 Kino uslubida', 'demo-yz'],
].filter(([id]) => APP_TEMPLATES.includes(id));
// Tug'ilgan kun: klassik — bazmga taklif (erkaklar uchun ham); qolganlari — sevgan insonga suratli tabrik
export const BDESIGNS = [
  ['klassik', '🎩 Klassik bazm — tug‘ilgan kunga taklif', 'demo-klassik'],
  ['tort', '🎂 Sehrli tort — suratli tabrik', 'demo-tort'],
  ['yulduz', '✨ Yulduzlardan yaralgan — qizga tabrik', 'demo-yulduz'],
  ['sevgi', '💌 Sevgi kundaligi — sevgilingizga', 'demo-sevgi'],
].filter(([id]) => BDAY_TEMPLATES.includes(id));
// Yangi yil tabriklari (faqat tayyorlari)
export const NYDESIGNS = NY_TEMPLATES.filter((t) => t.ready).map((t) => [t.id, `${t.emoji} ${t.title}`, t.demo]);
const isNyT = (id) => NY_TEMPLATES.some((t) => t.id === id);
const designTitle = (id) => [...DESIGNS, ...BDESIGNS, ...NYDESIGNS].find(([d]) => d === id)?.[1] || id;
const isBdayT = (id) => BDAY_TEMPLATES.includes(id);
const isParty = (w) => w.data.template === 'klassik';
const demoLinks = (list) => list.map(([, t, demo]) => (siteDomain() ? `<a href="https://${demo}.${siteDomain()}">${esc(t.split(' — ')[0])}</a>` : esc(t))).join(' · ');

/* ------------------------------------ Holat ------------------------------------ */
const file = () => path.join(DATA_DIR(), 'wizard.json');
function load() {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {
    return {};
  }
}
function store(all) {
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  fs.writeFileSync(`${file()}.tmp`, JSON.stringify(all));
  fs.renameSync(`${file()}.tmp`, file());
}
const getW = (id) => load()[String(id)] || null;
function setW(id, w) {
  const all = load();
  if (w) all[String(id)] = { ...w, at: Date.now() };
  else delete all[String(id)];
  store(all);
}

async function send(chatId, text, extra = {}) {
  try {
    return await tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  } catch (err) {
    console.log(`! wizard xabar (${chatId}): ${err.message}`);
    return null;
  }
}
const kb = (rows) => ({ reply_markup: { inline_keyboard: rows } });

/* ------------------------------------ Tekshiruvlar ------------------------------------ */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function parseName(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 40 || /[0-9@#/\\<>{}[\]]/.test(s)) return null;
  return s.split(' ').map(cap).join(' ');
}
// Oy nomlari: o'zbekcha (lotin/kirill) va ruscha, qo'shimchasi bilan ham ("15-yanvarda", "15 января")
const MONTH_RE = [/^(yan|янв)/, /^(fev|фев)/, /^(mart|март)/, /^(apr|апр)/, /^(may|май|мая)/, /^(iyun|июн)/, /^(iyul|июл)/, /^(avg|авг)/, /^(sen|сен)/, /^(okt|окт)/, /^(noy|ноя)/, /^(dek|дек)/];
const DATE_FILLER = /^(yil|yili|kun|kuni|y|йил|йили|кун|куни|й|г|год|года)$/;
/** Erkin yozilgan sana → { d, mo, y? } ("15.01.2027", "15,01", "15-yanvar 2027 yil", "2027-01-15", "15012027") yoki null */
function splitDate(t) {
  const s = String(t || '').trim().toLowerCase().replace(/^(\d{2})(\d{2})(\d{4})$/, '$1.$2.$3');
  const words = (s.match(/\p{L}+/gu) || []).filter((x) => !DATE_FILLER.test(x));
  const nums = (s.match(/\d+/g) || []).map(Number);
  if (words.length > 1 || /[^\p{L}\d\s.,/\\\-–—_‘’'`]/u.test(s)) return null;
  let d, mo, y;
  if (words.length) {
    mo = MONTH_RE.findIndex((re) => re.test(words[0])) + 1;
    if (!mo || nums.length < 1 || nums.length > 2) return null;
    [d, y] = nums[0] > 31 ? [nums[1], nums[0]] : nums;
  } else if (nums.length === 3) [d, mo, y] = nums[0] > 31 ? [nums[2], nums[1], nums[0]] : nums;
  else if (nums.length === 2) [d, mo] = nums;
  else return null;
  // "15-16 yanvar" — ikki kun yozilgan: taxmin qilinmaydi
  if (words.length && y !== undefined && y < 100 && !/\d\D*\p{L}\D*\d/u.test(s)) return null;
  if (y !== undefined && y < 100) y += 2000;
  return { d, mo, y };
}
const isoOf = (y, mo, d) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const maxYear = () => new Date().getFullYear() + 3;
/** Shu kun va oyning eng yaqin kelgusi sanasi */
function upcoming(mo, d) {
  for (let y = Number(todayIso().slice(0, 4)); y <= maxYear(); y++) {
    const iso = isoOf(y, mo, d);
    if (isValidDate(iso) && iso >= todayIso()) return iso;
  }
  return null;
}
/** Marosim sanasi: yil yozilmasa — eng yaqin kelgusi sana */
export function parseDate(t) {
  const p = splitDate(t);
  if (!p) return null;
  if (p.y === undefined) return upcoming(p.mo, p.d);
  const iso = isoOf(p.y, p.mo, p.d);
  return isValidDate(iso) && iso >= todayIso() && p.y <= maxYear() ? iso : null;
}
export function parseTime(t) {
  const m = /^(\d{1,2})(?:[:.\s](\d{2}))?$/.exec(String(t || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2] || 0);
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}
const prettyDate = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? `${d}-${MONTHS[m - 1]} ${y}` : '—';
};

/* Sana tugmalari: 12 oy → shu oyning kunlari (bitta xabarning o'zida almashadi) */
const dateExample = () => {
  const [, m, d] = new Date(Date.now() + 45 * 86400e3).toISOString().slice(0, 10).split('-').map(Number);
  return `${d}-${MONTHS[m - 1]}`;
};
function monthRows() {
  const [y, m] = todayIso().split('-').map(Number);
  const items = Array.from({ length: 12 }, (_, i) => {
    const yy = y + Math.floor((m - 1 + i) / 12);
    const mm = ((m - 1 + i) % 12) + 1;
    return { text: `${cap(MONTHS[mm - 1])} ${yy}`, callback_data: `wz:date:m:${isoOf(yy, mm, 1).slice(0, 7)}` };
  });
  return [0, 3, 6, 9].map((i) => items.slice(i, i + 3));
}
function dayRows(ym) {
  const [y, m] = ym.split('-').map(Number);
  const blank = { text: ' ', callback_data: 'wz:date:x' };
  const cells = Array((new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7).fill(blank); // hafta dushanbadan
  for (let d = 1; isValidDate(isoOf(y, m, d)); d++) {
    const iso = isoOf(y, m, d);
    cells.push(iso < todayIso() ? blank : { text: String(d), callback_data: `wz:date:${iso}` });
  }
  while (cells.length % 7) cells.push(blank);
  const rows = [['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya'].map((text) => ({ ...blank, text }))];
  for (let i = 0; i < cells.length; i += 7) if (cells.slice(i, i + 7).some((c) => c !== blank)) rows.push(cells.slice(i, i + 7));
  return [[{ ...blank, text: `📅 ${cap(MONTHS[m - 1])} ${y}` }], ...rows, [{ text: '⬅️ Boshqa oy', callback_data: 'wz:date:m' }]];
}

/* ------------------------------------ Savollar ------------------------------------ */
// Har qadam: so'rash (ask) va javobni qabul qilish (text — matn, cb — tugma). Qaytaradi: true (keyingi qadam) yoki xato matni ([matn, tugmalar] ham bo'ladi).
const SKIP = '⏭ O‘tkazib yuborish';
const STEPS = {
  template: {
    ask: (w) => [
      `🎨 <b>Dizaynni tanlang</b>\n\nNamunalarni ochib ko‘rishingiz mumkin: ${DESIGNS.map(([, t, demo]) => (siteDomain() ? `<a href="https://${demo}.${siteDomain()}">${esc(t)}</a>` : esc(t))).join(' · ')}`,
      kb(DESIGNS.map(([id, t]) => [{ text: (w.data.template === id ? '✅ ' : '') + t, callback_data: `wz:template:${id}` }])),
    ],
    cb: (w, v) => (DESIGNS.some(([id]) => id === v) ? ((w.data.template = v), true) : 'Dizaynni tugmadan tanlang'),
  },
  eventType: {
    ask: () => ['🎉 <b>Qanday marosim?</b>', kb(EVENTS.map((e) => [{ text: `${e.icon} ${e.title}`, callback_data: `wz:eventType:${e.id}` }]))],
    cb: (w, v) => (EVENTS.some((e) => e.id === v) ? ((w.data.eventType = v), true) : 'Tugmadan tanlang'),
  },
  groom: {
    ask: (w) =>
      w.data.eventType === 'qiz-uzatish'
        ? ['🤵 <b>Kuyovning ismi</b>\n\nQiz uzatishda kuyov ismi yozilmasligi ham mumkin.', kb([[{ text: SKIP, callback_data: 'wz:groom:-' }]])]
        : ['🤵 <b>Kuyovning ismini yozing</b>\n\nMasalan: <i>Jasur</i>'],
    text: (w, t) => {
      const n = parseName(t);
      if (!n) return 'Ism 2–40 harf bo‘lsin, raqamsiz. Qaytadan yozing:';
      w.data.groom = n;
      return true;
    },
    cb: (w, v) => (v === '-' && w.data.eventType === 'qiz-uzatish' ? ((w.data.groom = ''), true) : 'Ismni yozing'),
  },
  bride: {
    ask: () => ['👰 <b>Kelinning ismini yozing</b>\n\nMasalan: <i>Madina</i>'],
    text: (w, t) => {
      const n = parseName(t);
      if (!n) return 'Ism 2–40 harf bo‘lsin, raqamsiz. Qaytadan yozing:';
      w.data.bride = n;
      return true;
    },
  },
  date: {
    ask: (w) => [
      `📅 <b>${w.data.kind === 'bday' ? (isParty(w) ? 'Bazm sanasi' : 'Tug‘ilgan kun sanasi (yaqinlashayotgan)') : 'Sana'}</b>\n\nOyni tanlang, keyin kunni bosing 👇\nYoki yozib yuboring, masalan: <i>${dateExample()}</i>`,
      kb(monthRows()),
    ],
    text: (w, t) => {
      const d = parseDate(t);
      if (d) {
        w.data.date = d;
        return true;
      }
      const p = splitDate(t);
      const past = p?.y && isoOf(p.y, p.mo, p.d);
      if (past && isValidDate(past) && past < todayIso()) {
        const next = upcoming(p.mo, p.d);
        return [`${prettyDate(past)} o‘tib ketgan sana. Kelgusi sanani tanlang yoki yozing:`, kb([...(next ? [[{ text: `✅ ${prettyDate(next)}`, callback_data: `wz:date:${next}` }]] : []), ...monthRows()])];
      }
      return [`Sana tushunarsiz. Oyni tugmadan tanlang yoki shunday yozing: <i>${dateExample()}</i>`, kb(monthRows())];
    },
    cb: (w, v) => {
      const d = parseDate(v);
      if (!d) return ['Bu sana o‘tib ketgan. Boshqasini tanlang:', kb(monthRows())];
      w.data.date = d;
      return true;
    },
  },
  time: {
    ask: (w) => {
      const def = findEvent(w.data.eventType).time;
      const opts = [...new Set([def, '11:00', '12:00', '16:00', '17:00', '18:00', '19:00'])].slice(0, 6);
      return ['🕰 <b>Boshlanish vaqti</b>\n\nTugmani bosing yoki o‘zingiz yozing (masalan <code>17:30</code>):', kb([opts.slice(0, 3), opts.slice(3)].filter((r) => r.length).map((r) => r.map((t) => ({ text: t, callback_data: `wz:time:${t.replace(':', '')}` }))))];
    },
    text: (w, t) => {
      const v = parseTime(t);
      if (!v) return 'Vaqtni <code>18:00</code> ko‘rinishida yozing:';
      w.data.time = v;
      return true;
    },
    cb: (w, v) => ((w.data.time = parseTime(`${v.slice(0, 2)}:${v.slice(2)}`) || '18:00'), true),
  },
  venue: {
    ask: (w) =>
      w.data.kind === 'bday'
        ? ['🏛 <b>Bazm joyi</b>\n\nMasalan: <i>Grand Classic restorani</i>']
        : [`🏛 <b>${w.data.eventType === 'qiz-uzatish' || w.data.eventType === 'kelin-salom' ? 'Marosim joyi' : 'To‘yxona nomi'}</b>\n\nMasalan: <i>Bahor to‘yxonasi</i> yoki <i>Kelin xonadoni</i>`],
    text: (w, t) => {
      const s = String(t || '').trim();
      if (s.length < 2 || s.length > 120) return 'Nomni qisqaroq yozing (2–120 belgi):';
      w.data.venue = s;
      return true;
    },
  },
  address: {
    ask: () => ['📍 <b>Manzil</b>\n\nMasalan: <i>Toshkent shahri, Chilonzor tumani, Bunyodkor ko‘chasi 5</i>'],
    text: (w, t) => {
      const s = String(t || '').trim();
      if (s.length < 3 || s.length > 200) return 'Manzilni 3–200 belgi bilan yozing:';
      w.data.address = s;
      return true;
    },
    // Yozish o'rniga darhol nuqta yuborsa — qabul qilinadi, keyingi savolda qayta so'ralmaydi
    location: (w, loc) => {
      STEPS.map.location(w, loc);
      w.data.mapSent = true;
      return { stay: true, send: ['📍 Joylashuv qabul qilindi ✅\n\nEndi manzilni <b>yozib</b> yuboring, u taklifnomada ko‘rinadi:'] };
    },
  },
  map: {
    skip: (w) => Boolean(w.data.mapSent),
    ask: (w) => [
      `🗺 <b>${w.data.kind === 'bday' ? 'Bazm joyining' : 'To‘yxonaning'} joylashuvini yuboring</b>\n\nMehmonlar taklifnomadagi tugmani bosib, to‘g‘ri shu joyga yetib borishadi.\n\n1. Pastdagi 📎 belgisini bosing\n2. <b>Joylashuv</b> (Геопозиция / Location) ni tanlang\n3. Xaritadan <b>to‘yxonani</b> toping va yuboring\n\nGoogle yoki Yandex xarita havolasini tashlasangiz ham bo‘ladi.`,
      kb([...(w.edit && w.data.map ? [[{ text: '📍 Oldingi joylashuv qolsin', callback_data: 'wz:map:keep' }]] : []), [{ text: SKIP, callback_data: 'wz:map:-' }]]),
    ],
    text: (w, t) => {
      const r = parseMapInput(t);
      if (!r.ok && !r.googleMaps && !r.yandexMaps) return 'Havola tushunarsiz. 📎 → Joylashuv yuboring yoki o‘tkazib yuboring.';
      w.data.map = { googleMaps: r.googleMaps, yandexMaps: r.yandexMaps, lat: r.lat, lng: r.lng };
      return true;
    },
    location: (w, loc) => {
      const lat = Number(loc.latitude.toFixed(6));
      const lng = Number(loc.longitude.toFixed(6));
      w.data.map = { googleMaps: googleLink(lat, lng), yandexMaps: yandexLink(lat, lng), lat, lng };
      return true;
    },
    cb: (w, v) => {
      if (v === 'keep') return true;
      w.data.map = null;
      w.data.mapCleared = true;
      return true;
    },
  },
  voice: {
    ask: () => ['💌 <b>Taklif kimning nomidan?</b>', kb([[{ text: '👨‍👩‍👧 Ota-ona nomidan', callback_data: 'wz:voice:parents' }], [{ text: '💑 Kelin-kuyov nomidan', callback_data: 'wz:voice:couple' }]])],
    cb: (w, v) => (['parents', 'couple'].includes(v) ? ((w.data.voice = v), true) : 'Tugmadan tanlang'),
  },
  hosts: {
    skip: (w) => w.data.voice === 'couple',
    ask: () => ['👨‍👩‍👧 <b>Qaysi oila nomidan?</b>\n\nTaklif matni ostida chiqadi. Masalan: <i>Karimovlar oilasi</i>', kb([[{ text: SKIP, callback_data: 'wz:hosts:-' }]])],
    text: (w, t) => {
      const s = String(t || '').trim();
      if (s.length < 2 || s.length > 120) return 'Qisqaroq yozing (2–120 belgi):';
      w.data.hosts = s;
      return true;
    },
    cb: (w) => ((w.data.hosts = ''), true),
  },
};
// Faqat "✏️ O'zgartirish" orqali (yaratishda so'ralmaydi — standart qiymat qo'yiladi)
Object.assign(STEPS, {
  dress: {
    ask: (w) => {
      const cur = w.data.dressText;
      return [
        `👗 <b>Kiyinish uslubi</b>\n\nHozir: ${cur ? `<i>${esc(cur)}</i>` : '— (ko‘rsatilmaydi)'}\n\nYangi matnni yozing yoki tugmani tanlang:`,
        kb([[{ text: '❌ Olib tashlash', callback_data: 'wz:dress:-' }], [{ text: '↩️ Standart matn', callback_data: 'wz:dress:def' }]]),
      ];
    },
    text: (w, t) => {
      const v = String(t || '').trim();
      if (v.length < 3 || v.length > 300) return 'Matn 3–300 belgi bo‘lsin:';
      w.data.dress = { text: v };
      return true;
    },
    cb: (w, v) => ((w.data.dress = v === '-' ? null : 'default'), true),
  },
  program: {
    ask: (w) => {
      const cur = w.data.programList || [];
      return [
        `🗓 <b>To‘y dasturi</b>\n\nHozir:\n${cur.length ? cur.map((p) => `${p.time} — ${esc(p.title)}`).join('\n') : '— (ko‘rsatilmaydi)'}\n\n` +
          `Yangi dasturni yuboring — <b>har qatorda vaqt va nima bo‘lishi</b>:\n<code>18:00 Mehmonlarni kutib olish\n18:30 Kelin-kuyovning kirib kelishi\n19:00 Tantanali ziyofat</code>\n\nYoki tugmani tanlang:`,
        kb([[{ text: '❌ Dasturni olib tashlash', callback_data: 'wz:program:-' }], [{ text: '↩️ Standart dastur', callback_data: 'wz:program:def' }]]),
      ];
    },
    text: (w, t) => {
      const items = [];
      const bad = [];
      for (const line of String(t || '').split('\n').map((l) => l.trim()).filter(Boolean)) {
        const m = /^(\d{1,2})[:.](\d{2})\s*[-—–:.)]?\s*(.{2,100})$/.exec(line);
        const time = m && parseTime(`${m[1]}:${m[2]}`);
        if (time) items.push({ time, title: m[3].trim() });
        else bad.push(line);
      }
      if (!items.length || bad.length) {
        return `Tushunmadim${bad.length ? `: <i>${esc(bad[0].slice(0, 60))}</i>` : ''}\nHar qatorni vaqt bilan boshlang, masalan:\n<code>18:00 Mehmonlarni kutib olish</code>`;
      }
      w.data.program = items.sort((a, b) => (a.time < b.time ? -1 : 1));
      return true;
    },
    cb: (w, v) => ((w.data.program = v === '-' ? [] : 'default'), true),
  },
});

// Musiqa (faqat "✏️ O'zgartirish" orqali): qo‘shiqni bossa — eshitib ko'radi, «✅ Tanlash» — saqlanadi
const trackTitle = (id) => (id === 'none' ? '🔇 Musiqasiz' : findTrack(id)?.title || '—');
Object.assign(STEPS, {
  music: {
    ask: (w) => [
      `🎵 <b>Fon musiqasi</b>\n\nHozir: <i>${esc(trackTitle(w.data.musicTrack))}</i>\n\nQo‘shiqni bosing — <b>eshitib ko‘rasiz</b>, yoqsa «✅ Tanlash» ni bosing:`,
      kb([
        ...MUSIC_LIBRARY.map((t) => [{ text: `${w.data.musicTrack === t.id ? '✅' : '▶️'} ${t.title}`.slice(0, 60), callback_data: `wz:music:p:${t.id}` }]),
        [{ text: `${w.data.musicTrack === 'none' ? '✅ ' : ''}🔇 Musiqasiz`, callback_data: 'wz:music:none' }],
      ]),
    ],
    cb: (w, v) => (v === 'none' || findTrack(v) ? ((w.data.musicTrack = v), true) : 'Qo‘shiqni ro‘yxatdan tanlang'),
  },
});

// Qo'shiqni eshittirish: fayl serverdan bir marta yuklanadi, keyin Telegram'dagi nusxasi (file_id) ishlatiladi
const musicIdsFile = () => path.join(DATA_DIR(), 'music-ids.json');
async function sendTrackPreview(chatId, id) {
  const t = findTrack(id);
  if (!t) return;
  let ids = {};
  try {
    ids = JSON.parse(fs.readFileSync(musicIdsFile(), 'utf8'));
  } catch {
    /* birinchi marta */
  }
  const caption = `🎵 <b>${esc(t.title)}</b>`;
  const markup = kb([[{ text: '✅ Shu qo‘shiqni tanlash', callback_data: `wz:music:${t.id}` }]]).reply_markup;
  try {
    if (ids[t.id]) return await tg('sendAudio', { chat_id: chatId, audio: ids[t.id], caption, parse_mode: 'HTML', reply_markup: markup });
    const file = path.join(ROOT, 'public', t.file);
    const r = await tgUpload('sendAudio', { chat_id: chatId, caption, parse_mode: 'HTML', title: t.title.split(' — ').at(-1), performer: t.title.includes(' — ') ? t.title.split(' — ')[0] : '', reply_markup: markup }, { field: 'audio', path: file, name: path.basename(file) });
    const fid = r?.audio?.file_id || r?.document?.file_id;
    if (fid) {
      ids[t.id] = fid;
      fs.mkdirSync(DATA_DIR(), { recursive: true });
      fs.writeFileSync(musicIdsFile(), JSON.stringify(ids));
    }
  } catch (err) {
    await send(chatId, `${caption}\n\n(Qo‘shiqni yuborib bo‘lmadi — baribir tanlashingiz mumkin)`, kb([[{ text: '✅ Shu qo‘shiqni tanlash', callback_data: `wz:music:${t.id}` }]]));
  }
}

// Boshlanish: to'y yoki tug'ilgan kun
Object.assign(STEPS, {
  kind: {
    ask: (w) => [
      '✨ <b>Qanday taklifnoma kerak?</b>',
      kb([[{ text: '💍 To‘y va marosimlar', callback_data: 'wz:kind:wedding' }], [{ text: '🎂 Tug‘ilgan kun', callback_data: 'wz:kind:bday' }], ...(w.nyOk ? [[{ text: '🎄 Yangi yil tabrigi', callback_data: 'wz:kind:ny' }]] : [])]),
    ],
    cb: (w, v) => {
      if (!['wedding', 'bday', ...(w.nyOk ? ['ny'] : [])].includes(v)) return 'Tugmadan tanlang';
      w.data.kind = v;
      return true;
    },
  },
  btemplate: {
    ask: () => [
      `🎂 <b>Tug‘ilgan kun dizaynini tanlang</b>\n\nNamunalar: ${demoLinks(BDESIGNS)}\n\n🎩 <b>Klassik</b> — mehmonlarni bazmga chaqirish uchun (joy, vaqt, dastur, javob).\n🎂✨💌 — yaqin insoningizni <b>suratlar bilan tabriklash</b> uchun.`,
      kb(BDESIGNS.map(([id, t]) => [{ text: t, callback_data: `wz:btemplate:${id}` }])),
    ],
    cb: (w, v) => (BDESIGNS.some(([id]) => id === v) ? ((w.data.template = v), true) : 'Tugmadan tanlang'),
  },
  name: {
    ask: (w) => [isParty(w) ? '🎉 <b>Tug‘ilgan kun egasining ismi</b>\n\nMasalan: <i>Jasur</i>' : '💝 <b>Kimni tabriklaymiz?</b> Ismini yozing\n\nMasalan: <i>Madina</i>'],
    text: (w, t) => {
      const n = parseName(t);
      if (!n) return 'Ism 2–40 harf bo‘lsin, raqamsiz. Qaytadan yozing:';
      w.data.name = n;
      return true;
    },
  },
  birthDate: {
    ask: () => ['🎈 <b>Tug‘ilgan sanasi</b> (yoshini ko‘rsatish uchun)\n\nMasalan: <code>14.11.1996</code>', kb([[{ text: SKIP, callback_data: 'wz:birthDate:-' }]])],
    text: (w, t) => {
      const p = splitDate(t);
      const y = p?.y > maxYear() && /(^|\D)\d{2}\D*$/.test(t) ? p.y - 100 : p?.y; // "14.11.96" → 1996
      const iso = y && isoOf(y, p.mo, p.d);
      if (!iso || !isValidDate(iso) || iso >= todayIso() || y < 1900) return 'Sana tushunarsiz. Yili bilan yozing, masalan: <code>14.11.1996</code> (yoki o‘tkazib yuboring)';
      w.data.birthDate = iso;
      return true;
    },
    cb: (w) => ((w.data.birthDate = ''), true),
  },
  from: {
    ask: () => ['✍️ <b>Kimdan?</b> Tabrik ostida chiqadi\n\nMasalan: <i>Sevgilingdan</i> yoki <i>Doim yoningdagi Jasur</i>', kb([[{ text: SKIP, callback_data: 'wz:from:-' }]])],
    text: (w, t) => {
      const v = String(t || '').trim();
      if (v.length < 2 || v.length > 60) return '2–60 belgi bilan yozing:';
      w.data.from = v;
      return true;
    },
    cb: (w) => ((w.data.from = ''), true),
  },
  photos: {
    ask: (w) => [
      `📷 <b>Suratlarni yuboring</b> (1–${MAX_BDAY_PHOTOS} ta)\n\nBirinchisi — asosiy surat${w.data.template === 'yulduz' ? ' (yulduzlardan yig‘iladi — yuzi aniq, yorug‘ surat tanlang)' : ''}. Bir nechtasini birdan (albom) ham yuborsa bo‘ladi.\nTugatgach — «✅ Tayyor».`,
      kb([[{ text: '✅ Tayyor', callback_data: 'wz:photos:done' }]]),
    ],
    text: () => 'Surat yuboring (📎 → Galereya) yoki «✅ Tayyor» tugmasini bosing.',
    cb: (w) => ((w.data.photos || []).length ? true : 'Kamida 1 ta surat yuboring 📷'),
  },
});

// Savollar tartibi: to'y; tug'ilgan kun — bazm (klassik) yoki suratli tabrik.
// Faqat sayt uchun shart bo'lganlari so'raladi — taklifnomani tezroq ko'rsin (voronka: ko'pchilik savollar o'rtasida chiqib ketardi).
// Joylashuv manzildan keyin so'raladi, o'tkazib yuborsa bo'ladi (standart — manzil bo'yicha qidiruv). Kimning nomidan (standart — ota-ona) va oila nomi — keyin «✏️ O'zgartirish» da.
const ORDER = ['template', 'eventType', 'groom', 'bride', 'date', 'time', 'venue', 'address', 'map'];
const BORDER_PARTY = ['btemplate', 'name', 'birthDate', 'date', 'time', 'venue', 'address', 'map'];
const BORDER_GIFT = ['btemplate', 'name', 'birthDate', 'date', 'from', 'photos'];
const NY_ORDER = ['nytemplate', 'relation', 'nyname', 'nyfrom', 'nymsg', 'nyphotos', 'nymusic'];
const orderOf = (w) => (w.data.kind === 'ny' ? NY_ORDER : w.data.kind === 'bday' ? (isParty(w) ? BORDER_PARTY : BORDER_GIFT) : ORDER);

/* ------------------------------------ Yangi yil tabrigi ------------------------------------ */
// Tayyor tabriklar banki (egasi tasdiqlagan fayl). Yo'q bo'lsa — faqat «✍️ O'zim yozaman».
let bankCache = null;
function nyBank() {
  if (bankCache) return bankCache;
  try {
    bankCache = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'lib', 'ny-bank.json'), 'utf8'));
  } catch {
    bankCache = {};
  }
  return bankCache;
}
export const resetNyBank = () => (bankCache = null);
const hasBank = (rel) => (nyBank()[rel] || []).length > 0;
const nyTrackTitle = (id) => (!id || id === 'none' ? '🔇 Musiqasiz' : findNyTrack(id)?.title || '—');
const preview = (t, n = 90) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return charCount(s) > n ? `${[...s].slice(0, n).join('')}…` : s;
};

/** Bankdan navbatdagi matn (oldin ko'rsatilganlardan boshqasi) — "stay" javobi bilan */
function offerGreeting(w) {
  const rel = w.data.relation;
  const seen = w.data.seen || [];
  const g = pickGreeting(nyBank(), rel, { exclude: seen });
  if (!g) return 'Bu toifa uchun tayyor matn hali yoʻq — «✍️ Oʻzim yozaman» ni tanlang.';
  w.data.seen = [...seen.slice(-20), g.id];
  w.data.pending = { id: g.id, text: fillGreeting(g.text, { name: w.data.name }) };
  return {
    stay: true,
    send: [
      `✨ <b>Tayyor tabrik</b>\n\n<i>${esc(w.data.pending.text)}</i>`,
      kb([[{ text: '✅ Shu matn', callback_data: 'wz:nymsg:ok' }], [{ text: '🔄 Boshqasi', callback_data: 'wz:nymsg:next' }, { text: '✍️ Oʻzim yozaman', callback_data: 'wz:nymsg:own' }]]),
    ],
  };
}

Object.assign(STEPS, {
  nytemplate: {
    ask: () => [
      `🎄 <b>Yangi yil tabrigi — dizaynni tanlang</b>\n\nBu — yaqiningizga yuboradigan <b>shaxsiy tabrik sayti</b>: animatsiya, musiqa, ism va tabrikingiz.\nNamunalar: ${demoLinks(NYDESIGNS)}\n\nNarxi: <b>${fmtSum(NY_PRICE())}</b> — avval bepul koʻrasiz.`,
      kb(NYDESIGNS.map(([id, t]) => [{ text: t, callback_data: `wz:nytemplate:${id}` }])),
    ],
    cb: (w, v) => (NYDESIGNS.some(([id]) => id === v) ? ((w.data.template = v), true) : 'Dizaynni tugmadan tanlang'),
  },
  relation: {
    ask: () => {
      const rows = [];
      for (let i = 0; i < RELATIONS.length; i += 2) rows.push(RELATIONS.slice(i, i + 2).map((r) => ({ text: r.label, callback_data: `wz:relation:${r.id}` })));
      return ['💌 <b>Kimga?</b>', kb(rows)];
    },
    cb: (w, v) => {
      if (!findRelation(v)) return 'Tugmadan tanlang';
      // Toifa o'zgarsa — bankdan olingan matn ham yangilanishi kerak
      if (w.edit && w.data.relation !== v && w.data.messageSource === 'bank') w.after = 'nymsg';
      w.data.relation = v;
      return true;
    },
  },
  nyname: {
    ask: () => [`✍️ <b>Ismini yozing</b> (tabrik kimga)\n\nMasalan: <i>Madina</i> yoki <i>Onajonim</i> · ${NY_LIMITS.name} belgigacha`],
    text: (w, t) => {
      const n = parseRecipientName(t);
      if (!n) return `Ism 2–${NY_LIMITS.name} belgi boʻlsin, raqamsiz. Qaytadan yozing:`;
      w.data.name = n;
      // Bankdan olingan matndagi ism ham yangilanadi
      if (w.data.messageSource === 'bank' && w.data.bankId) {
        const g = (nyBank()[w.data.relation] || []).find((x) => x.id === w.data.bankId);
        if (g) w.data.message = fillGreeting(g.text, { name: n });
      }
      return true;
    },
  },
  nyfrom: {
    ask: () => [`🖋 <b>Kimdan?</b> Tabrik ostida imzo boʻlib chiqadi\n\nMasalan: <i>Oʻgʻlingiz Jasurdan</i> · ${NY_LIMITS.from} belgigacha`, kb([[{ text: SKIP, callback_data: 'wz:nyfrom:-' }]])],
    text: (w, t) => {
      const v = cleanText(t);
      const n = charCount(v);
      if (n < 2) return 'Kamida 2 belgi yozing (yoki oʻtkazib yuboring):';
      if (n > NY_LIMITS.from) return `${n - NY_LIMITS.from} belgi ortiq — ${NY_LIMITS.from} belgigacha qisqartirib yozing:`;
      w.data.from = v;
      return true;
    },
    cb: (w) => ((w.data.from = ''), true),
  },
  nymsg: {
    ask: (w) =>
      w.data.msgMode === 'own'
        ? [`✍️ <b>Tabrik matnini yozing</b>\n\n${NY_LIMITS.message} belgigacha. Emoji va qator boʻlinishlari saqlanadi.`]
        : [
            `💬 <b>Tabrik matni</b>\n\n«✨ Tayyor tabrik» — ${esc(findRelation(w.data.relation)?.label.toLowerCase() || '')} mos matnni tanlaysiz (yoqmasa — «🔄 Boshqasi»).\n«✍️ Oʻzim yozaman» — oʻz soʻzlaringiz bilan.`,
            kb([...(hasBank(w.data.relation) ? [[{ text: '✨ Tayyor tabrik', callback_data: 'wz:nymsg:bank' }]] : []), [{ text: '✍️ Oʻzim yozaman', callback_data: 'wz:nymsg:own' }]]),
          ],
    cb: (w, v) => {
      if (v === 'bank' || v === 'next') return offerGreeting(w);
      if (v === 'own') {
        w.data.msgMode = 'own';
        return { stay: true, ask: true };
      }
      if (v === 'ok' && w.data.pending) {
        w.data.message = w.data.pending.text;
        w.data.messageSource = 'bank';
        w.data.bankId = w.data.pending.id;
        delete w.data.pending;
        delete w.data.msgMode;
        return true;
      }
      return 'Tugmadan tanlang';
    },
    text: (w, t) => {
      if (w.data.msgMode !== 'own') return 'Avval tugmani tanlang: «✨ Tayyor tabrik» yoki «✍️ Oʻzim yozaman» 👆';
      const m = cleanText(t, { multiline: true });
      const n = charCount(m);
      if (n < 10) return 'Tabrik juda qisqa — kamida 10 belgi yozing:';
      if (n > NY_LIMITS.message) return `⚠️ ${n - NY_LIMITS.message} belgi ortiq (${n}/${NY_LIMITS.message}). Qisqartirib qayta yuboring:`;
      w.data.message = m;
      w.data.messageSource = 'custom';
      delete w.data.bankId;
      delete w.data.msgMode;
      return true;
    },
  },
  nyphotos: {
    ask: () => [
      `📷 <b>Suratlar</b> (ixtiyoriy, ${NY_LIMITS.photos} tagacha)\n\nBirgalikdagi yoki uning suratlarini yuboring — albom qilib ham boʻladi. Tugatgach «✅ Tayyor».`,
      kb([[{ text: '✅ Tayyor', callback_data: 'wz:nyphotos:done' }, { text: SKIP, callback_data: 'wz:nyphotos:skip' }]]),
    ],
    text: () => 'Surat yuboring (📎 → Galereya) yoki «✅ Tayyor» / «⏭ Oʻtkazib yuborish» ni bosing.',
    cb: (w, v) => {
      if (v === 'skip') w.data.photos = [];
      return true;
    },
  },
  nymusic: {
    skip: () => listNyTracks().length === 0,
    ask: (w) => [
      `🎵 <b>Musiqa</b>\n\nHozir: <i>${esc(nyTrackTitle(w.data.musicTrack))}</i>\n\nQoʻshiqni bosing — <b>eshitib koʻrasiz</b>, yoqsa «✅ Shu qoʻshiqni tanlash» ni bosing:`,
      kb([
        ...listNyTracks(w.data.template).map((t) => [{ text: `${w.data.musicTrack === t.id ? '✅' : '▶️'} ${t.title}`.slice(0, 60), callback_data: `wz:nymusic:p:${t.id}` }]),
        [{ text: `${w.data.musicTrack === 'none' ? '✅ ' : ''}🔇 Musiqasiz`, callback_data: 'wz:nymusic:none' }],
      ]),
    ],
    cb: (w, v) => (v === 'none' || findNyTrack(v) ? ((w.data.musicTrack = v), true) : 'Qoʻshiqni roʻyxatdan tanlang'),
  },
});

/** Yangi yil qo'shig'ini eshittirish (Telegram'dagi nusxasi keyingi safar qayta ishlatiladi) */
async function sendNyTrackPreview(chatId, id) {
  const t = findNyTrack(id);
  if (!t) return;
  const caption = `🎵 <b>${esc(t.title)}</b>`;
  const markup = kb([[{ text: '✅ Shu qoʻshiqni tanlash', callback_data: `wz:nymusic:${t.id}` }]]).reply_markup;
  try {
    if (t.fileId) return await tg('sendAudio', { chat_id: chatId, audio: t.fileId, caption, parse_mode: 'HTML', reply_markup: markup });
    const r = await tgUpload('sendAudio', { chat_id: chatId, caption, parse_mode: 'HTML', title: t.title, reply_markup: markup }, { field: 'audio', path: nyTrackPath(t), name: `${t.id}${path.extname(t.file)}` });
    const fid = r?.audio?.file_id || r?.document?.file_id;
    if (fid) setNyTrackFileId(t.id, fid);
  } catch {
    await send(chatId, `${caption}\n\n(Qoʻshiqni yuborib boʻlmadi — baribir tanlashingiz mumkin)`, { reply_markup: markup });
  }
}

function nydataOf(c) {
  return {
    kind: 'ny',
    template: c.template,
    relation: c.recipient?.relation || 'dost',
    name: c.recipient?.name || '',
    from: c.from || '',
    message: c.message || '',
    messageSource: c.messageSource || 'custom',
    bankId: c.bankId || '',
    photos: [...(c.photos || [])],
    musicTrack: c.musicTrack || 'none',
  };
}
function nyinputOf(d) {
  const input = { template: d.template, relation: d.relation, name: d.name, from: d.from || '' };
  if (d.message) Object.assign(input, { message: d.message, messageSource: d.messageSource, bankId: d.bankId || '' });
  if (Array.isArray(d.photos)) input.photos = d.photos;
  if (d.musicTrack) input.musicTrack = d.musicTrack;
  return input;
}

/* ------------------------------------ Config ↔ javoblar ------------------------------------ */
// Qidiruv havolasi saqlanmaydi: to'yxona yoki manzil o'zgarsa, u yangisidan qayta tuziladi
function dataOf(c) {
  if (isNewYear(c)) return nydataOf(c);
  if (isBdayT(c.template)) return bdataOf(c);
  const map = isExact(c.venue) ? { googleMaps: c.venue.googleMaps || '', yandexMaps: c.venue.yandexMaps || '' } : null;
  return {
    template: c.template,
    eventType: c.eventType || 'nikoh',
    groom: c.couple?.showGroom === false ? '' : c.couple?.groom || '',
    bride: c.couple?.bride || '',
    date: c.event?.date || '',
    time: c.event?.time || '',
    venue: c.venue?.name || '',
    address: c.venue?.address || '',
    map,
    voice: c.invitedBy === 'couple' ? 'couple' : 'parents',
    hosts: c.hosts || '',
    dressText: c.dressCode?.text || '',
    programList: (c.program || []).map((p) => ({ time: p.time, title: p.title })),
    musicTrack: c.musicTrack || '',
  };
}
function bdataOf(c) {
  const map = isExact(c.venue) ? { googleMaps: c.venue.googleMaps || '', yandexMaps: c.venue.yandexMaps || '' } : null;
  const slots = BDAY_SLOTS[c.template] || [];
  return {
    kind: 'bday',
    template: c.template,
    name: c.person?.name || '',
    birthDate: c.person?.birthDate || '',
    date: c.event?.date || '',
    time: c.event?.time || '',
    venue: c.venue?.name || '',
    address: c.venue?.address || '',
    map,
    from: c.from || '',
    photos: [...slots.map((k) => c.photos?.[k]).filter(Boolean), ...(c.memories || []).map((m) => m.photo).filter(Boolean)],
    dressText: c.dressCode?.text || '',
    programList: (c.program || []).map((p) => ({ time: p.time, title: p.title })),
    musicTrack: c.musicTrack || '',
  };
}
function binputOf(d) {
  const input = { template: d.template, name: d.name, birthDate: d.birthDate || '', date: d.date };
  if (d.template === 'klassik') {
    const q = encodeURIComponent([d.venue, d.address].filter(Boolean).join(', '));
    const map = d.map || { googleMaps: `https://www.google.com/maps/search/?api=1&query=${q}`, yandexMaps: `https://yandex.uz/maps/?text=${q}` };
    Object.assign(input, { time: d.time, venue: { name: d.venue, address: d.address, googleMaps: map.googleMaps || '', yandexMaps: map.yandexMaps || '' } });
    if (d.dress !== undefined) input.dressCode = d.dress;
    if (d.program !== undefined) input.program = d.program;
  } else {
    input.from = d.from || '';
  }
  if (Array.isArray(d.photos)) input.photos = d.photos;
  if (d.musicTrack) input.musicTrack = d.musicTrack;
  return input;
}

function inputOf(d) {
  const q = encodeURIComponent([d.venue, d.address].filter(Boolean).join(', '));
  const map = d.map || { googleMaps: `https://www.google.com/maps/search/?api=1&query=${q}`, yandexMaps: `https://yandex.uz/maps/?text=${q}` };
  return {
    template: d.template,
    eventType: d.eventType,
    couple: { groom: d.groom || '', bride: d.bride || '', ...(d.eventType === 'qiz-uzatish' && !d.groom ? { showGroom: false } : {}) },
    event: { date: d.date, time: d.time },
    venue: { name: d.venue, address: d.address, googleMaps: map.googleMaps || '', yandexMaps: map.yandexMaps || '', ...(map.lat != null ? { lat: map.lat, lng: map.lng } : d.mapCleared ? { lat: null, lng: null } : {}) },
    invitedBy: d.voice,
    hosts: d.voice === 'couple' ? [d.groom, d.bride].filter(Boolean).join(' va ') : d.hosts || '',
    // Faqat shu bandlar o'zgartirilganda yuboriladi
    ...(d.dress !== undefined ? { dressCode: d.dress } : {}),
    ...(d.program !== undefined ? { program: d.program } : {}),
    ...(d.musicTrack ? { musicTrack: d.musicTrack } : {}),
  };
}

/* ------------------------------------ Oqim ------------------------------------ */
/** Yaratishdagi savollar (o'tkazib yuboriladiganlarsiz) */
const activeOrder = (w) => orderOf(w).filter((s) => !STEPS[s].skip?.(w));
/** Shu savol bilan birga yana nechta savol qolgan (0 — noma'lum, masalan birinchi "to'y yoki tug'ilgan kun" savoli) */
export function stepsLeft(w) {
  const order = activeOrder(w);
  const i = order.indexOf(w.step);
  return i < 0 ? 0 : order.length - i;
}
/** "📝 Savol 3/8" — dizayn tanlashdan keyingi savollarda; birinchi yoziladigan savolda — qancha qolgani */
function progressOf(w) {
  if (w.edit || ['kind', 'template', 'btemplate', 'nytemplate'].includes(w.step)) return ['', ''];
  const order = activeOrder(w);
  const i = order.indexOf(w.step);
  if (i < 0) return ['', ''];
  const off = order[0] === 'nytemplate' ? 1 : 0; // dizayn tanlash savol hisoblanmaydi
  const head = `📝 <i>Savol ${i + 1 - off}/${order.length - off}</i>\n`;
  const tail = ['groom', 'name', 'relation'].includes(w.step) ? `\n\n<i>Yana ${order.length - i - 1} ta qisqa savol — keyin ${w.data.kind === 'ny' ? 'tabrigingizni' : 'taklifnomangizni'} bepul ko‘rasiz 👀</i>` : '';
  return [head, tail];
}
// Dizayn savollari: rasmli, varaqlanadigan karta (server/demos.js). Rasm ketmasa — STEPS dagi oddiy ro'yxat.
const GALLERY = { template: 'toy', btemplate: 'tk', nytemplate: 'yangiyil' };
async function ask(chatId, w) {
  // Voronka: qaysi savolgacha yetib kelgani (shaxsiy chat — chatId foydalanuvchi ID si bilan bir xil)
  if (!w.edit) track(chatId, 'wz_step', { s: w.step });
  if (GALLERY[w.step]) {
    try {
      return await sendGallery(chatId, chatId, GALLERY[w.step], { mode: 'w', id: w.data.template });
    } catch (err) {
      console.log(`! dizayn kartasi (${chatId}): ${err.message}`);
    }
  }
  const [text, extra = {}] = STEPS[w.step].ask(w);
  const [head, tail] = progressOf(w);
  await send(chatId, head + text + tail, extra);
}
function nextStep(w, from) {
  const order = orderOf(w);
  const at = order.indexOf(from);
  // Ro'yxatdan olib tashlangan savolda turgan bo'lsa (masalan, yangilanishdan oldin boshlangan suhbat) — yakunlanadi
  if (at < 0) return null;
  for (let i = at + 1; i < order.length; i++) if (!STEPS[order[i]].skip?.(w)) return order[i];
  return null;
}

/** Yangi taklifnoma (tanlangan dizayn bilan — reklamadan kelganda) */
export async function startWizard(chatId, user, template = '', introExtra = {}) {
  const w = { slug: null, step: 'template', data: {}, edit: false, nyOk: nyOpen(user.id) };
  if (w.nyOk && (template === 'ny' || NYDESIGNS.some(([id]) => id === template))) {
    w.data.kind = 'ny';
    w.data.musicTrack = 'none';
    if (template === 'ny') w.step = 'nytemplate';
    else {
      w.data.template = template;
      w.step = 'relation';
      await send(chatId, `🎄 Ajoyib! Dizayn: <b>${esc(designTitle(template))}</b>
Bir necha savolga javob bering — tabrigingiz 2–3 daqiqada tayyor boʻladi.`, introExtra);
    }
    if (template === 'ny') await send(chatId, '🎄 <b>Yangi yil tabrigi</b> — bir necha savolga javob bering, 2–3 daqiqada tayyor boʻladi.', introExtra);
  } else if (DESIGNS.some(([id]) => id === template) || BDESIGNS.some(([id]) => id === template)) {
    w.data.template = template;
    w.data.kind = isBdayT(template) ? 'bday' : 'wedding';
    w.step = w.data.kind === 'bday' ? 'name' : 'eventType';
    await send(chatId, `✨ Ajoyib! Dizayn: <b>${esc(designTitle(template))}</b>\nBir necha savolga javob bering — taklifnomangiz tayyor bo‘ladi (2–3 daqiqa).`, introExtra);
  } else {
    w.step = 'kind';
    await send(chatId, '✨ Bir necha savolga javob bering — taklifnomangiz tayyor bo‘ladi (2–3 daqiqa).\nIstalgan payt keyinroq o‘zgartirish mumkin.', introExtra);
  }
  setW(user.id, w);
  track(user.id, 'wz_start', { tpl: template || '' });
  await ask(chatId, w);
}

async function advance(chatId, user, w, res) {
  // Savolda qolish (masalan, bankdan boshqa matn ko'rsatish) — xabar yuboriladi, keyingi savolga o'tilmaydi
  if (res && typeof res === 'object' && res.stay) {
    setW(user.id, w);
    if (res.send) return send(chatId, ...res.send);
    if (res.ask) return ask(chatId, w);
    return;
  }
  if (res !== true) {
    if (!w.edit) track(user.id, 'wz_err', { s: w.step });
    return send(chatId, ...[res].flat());
  }
  // Bitta maydonni o'zgartirish — darhol saqlanadi
  let next;
  if (w.step === 'kind') next = w.data.kind === 'bday' ? 'btemplate' : w.data.kind === 'ny' ? 'nytemplate' : 'template';
  else if (w.edit && w.after) {
    next = w.after;
    delete w.after;
  }
  else next = w.edit ? (w.step === 'voice' && w.data.voice === 'parents' ? 'hosts' : w.step === 'address' && !w.data.mapSent ? 'map' : null) : nextStep(w, w.step);
  // Suratlar sayt papkasiga yoziladi — undan oldin qoralama yaratiladi
  if (next === 'photos' && !w.slug) {
    try {
      const r = await saveBirthday(user, { input: binputOf({ ...w.data, photos: undefined }) });
      w.slug = r.slug;
    } catch (err) {
      track(user.id, 'wz_fail', { s: w.step, err: String(err.message).slice(0, 80) });
      setW(user.id, null);
      return send(chatId, `⚠️ ${esc(err.message)}`);
    }
  }
  if (next === 'nyphotos' && !w.slug) {
    try {
      const r = await saveNewYear(user, { input: nyinputOf({ ...w.data, photos: undefined, musicTrack: undefined }) });
      w.slug = r.slug;
    } catch (err) {
      track(user.id, 'wz_fail', { s: w.step, err: String(err.message).slice(0, 80) });
      setW(user.id, null);
      return send(chatId, `⚠️ ${esc(err.message)}`);
    }
  }
  if (next === 'photos' || (next === 'nyphotos' && !w.edit)) w.data.photos = [];
  if (next) {
    w.step = next;
    setW(user.id, w);
    return ask(chatId, w);
  }
  return finish(chatId, user, w);
}

async function finish(chatId, user, w) {
  let r;
  try {
    r =
      w.data.kind === 'ny'
        ? await saveNewYear(user, { ...(w.slug ? { slug: w.slug } : {}), input: nyinputOf(w.data) })
        : w.data.kind === 'bday'
        ? await saveBirthday(user, { ...(w.slug ? { slug: w.slug } : {}), input: binputOf(w.data) })
        : await save(user, { ...(w.slug ? { slug: w.slug } : {}), config: inputOf(w.data) });
  } catch (err) {
    if (!w.edit) track(user.id, 'wz_fail', { s: w.step, err: String(err.message).slice(0, 80) });
    setW(user.id, null);
    return send(chatId, `⚠️ ${esc(err.message)}`);
  }
  setW(user.id, null);
  if (!w.edit) track(user.id, 'wz_done', { slug: r.slug, kind: w.data.kind || 'wedding', tpl: w.data.template || '' });
  return showSummary(chatId, user, r.slug, w.edit ? '✅ Saqlandi.' : w.data.kind === 'ny' ? '🎉 <b>Tabrigingiz tayyor!</b> Koʻrib chiqing:' : '🎉 Taklifnomangiz tayyor! Ko‘rib chiqing:');
}

/** Xarita: aniq nuqta (joylashuv yoki xarita havolasi) yoki manzil bo'yicha qidiruv */
const isExact = (v) => [v?.googleMaps, v?.yandexMaps].some((u) => u && !/google\.com\/maps\/search\/|yandex\.[a-z]+\/maps\/\?text=/.test(u));
const mapLine = (c) => {
  return isExact(c.venue) ? '🗺 Xarita: aniq joy belgilangan ✅' : '🗺 Xarita: manzil bo‘yicha (aniq joyni «✏️ O‘zgartirish → 🗺 Xarita» da qo‘shish mumkin)';
};

/** Xulosa: ma'lumotlar, ko'rish havolasi va tugmalar */
export async function showSummary(chatId, user, slug, title = '') {
  const s = readSite(slug);
  if (!s || String(s.meta.owner?.id) !== String(user.id)) return send(chatId, 'Taklifnoma topilmadi.');
  if (isNewYear(s.config)) return nySummary(chatId, s, title);
  const c = s.config;
  const d = dataOf(c);
  const paid = s.meta.status === STATUS.paid;
  const ev = findEvent(c.eventType);
  const age = isBdayT(c.template) ? ageOf(c) : null;
  const lines = isBdayT(c.template)
    ? [
        title,
        '',
        `🎨 Dizayn: <b>${esc(designTitle(c.template))}</b>`,
        `🎂 ${esc(d.name)}${age ? ` — ${age} yosh` : ''}`,
        `📅 ${prettyDate(d.date)}${d.time && c.template === 'klassik' ? `, soat ${esc(d.time)}` : ''}`,
        ...(c.template === 'klassik'
          ? [
              `🏛 ${esc(d.venue)}`,
              `📍 ${esc(d.address)}`,
              mapLine(c),
              `👗 Kiyinish uslubi: ${d.dressText ? esc(d.dressText.length > 60 ? `${d.dressText.slice(0, 60)}…` : d.dressText) : 'yo‘q'}`,
              `🗓 Dastur: ${d.programList.length ? d.programList.map((p) => `${p.time} ${esc(p.title)}`).join(' · ') : 'yo‘q'}`,
            ]
          : [`✍️ Kimdan: ${d.from ? esc(d.from) : '—'}`]),
        `📷 Suratlar: ${d.photos.length || 'yo‘q'}`,
      ]
    : [
    title,
    '',
    `🎨 Dizayn: <b>${esc(designTitle(c.template))}</b>`,
    `${ev.icon} Marosim: ${esc(ev.title)}`,
    `💑 ${d.groom ? `${esc(d.groom)} & ` : ''}${esc(d.bride)}`,
    `📅 ${prettyDate(d.date)}, soat ${esc(d.time)}`,
    `🏛 ${esc(d.venue)}`,
    `📍 ${esc(d.address)}`,
    mapLine(c),
    `💌 ${d.voice === 'couple' ? 'Kelin-kuyov nomidan' : `Ota-ona nomidan${c.hosts ? ` — ${esc(c.hosts)}` : ''}`}`,
    `👗 Kiyinish uslubi: ${d.dressText ? esc(d.dressText.length > 60 ? `${d.dressText.slice(0, 60)}…` : d.dressText) : 'yo‘q'}`,
    `🗓 Dastur: ${d.programList.length ? d.programList.map((p) => `${p.time} ${esc(p.title)}`).join(' · ') : 'yo‘q'}`,
      ];
  if (c.musicTrack) lines.push(`🎵 Musiqa: ${esc(trackTitle(c.musicTrack))}`);
  const errors = validateConfig(c);
  if (errors.length && !paid) lines.push('', `⚠️ To‘ldirilmagan: ${esc(errors[0])}`);
  const disc = Math.max(0, Number(String(process.env.CHANNEL_DISCOUNT ?? '5000').replace(/\D/g, '')) || 0);
  if (!paid) {
    lines.push('', `💰 Narxi: <b>${fmtSum(s.meta.price || PRICE())}</b> — avval ko‘rib chiqing, yoqsa to‘lov qilasiz.`);
    const promo = promoOf(s);
    if (promo?.sale) lines.push(`🔥 Aksiya −${promo.percent}%: <b>${fmtSum((s.meta.price || PRICE()) - promo.amount)}</b> — ${fmtWhen(Date.parse(promo.until))} gacha`);
    else if (promo) lines.push(`🔥 Sizga maxsus chegirma: <b>−${fmtSum(promo.amount)}</b>${promo.locked ? '' : ' (24 soat)'}`);
    if (disc && !promo?.sale) lines.push(`🎁 Kanalimizga obuna bo‘lsangiz — <b>${fmtSum((s.meta.price || PRICE()) - (promo?.amount || 0) - disc)}</b>`);
  }
  const view = previewButton(paid ? '🌐 Saytni ochish' : '👀 Ko‘rib chiqish', slug, { paid });
  const rows = [];
  if (view) rows.push([view]);
  rows.push([{ text: '✏️ O‘zgartirish', callback_data: `wz:menu:${slug}` }]);
  if (!paid && s.meta.status !== STATUS.receipt) rows.push([{ text: '💳 To‘lov qilish', callback_data: `pay:${slug}` }]);
  return send(chatId, lines.join('\n').trim(), kb(rows));
}

/** Yangi yil tabrigi xulosasi */
async function nySummary(chatId, s, title) {
  const c = s.config;
  const paid = s.meta.status === STATUS.paid;
  const errors = validateConfig(c);
  const lines = [
    title,
    '',
    `🎨 Dizayn: <b>${esc(designTitle(c.template))}</b>`,
    `💌 Kimga: ${esc(findRelation(c.recipient?.relation)?.label || '—')}`,
    `✨ Ismi: <b>${esc(c.recipient?.name || '—')}</b>`,
    `🖋 Kimdan: ${c.from ? esc(c.from) : '—'}`,
    `💬 Matn: <i>${c.message ? esc(preview(c.message)) : '—'}</i>`,
    `📷 Suratlar: ${(c.photos || []).length || 'yoʻq'}`,
    `🎵 Musiqa: ${esc(c.musicTitle && c.musicTrack !== 'none' ? c.musicTitle : nyTrackTitle(c.musicTrack))}`,
  ];
  if (paid) lines.push('', `🔗 ${siteUrlOf(s.slug)}`);
  else {
    if (errors.length) lines.push('', `⚠️ Toʻldirilmagan: ${esc(errors[0])}`);
    lines.push('', `💰 Narxi: <b>${fmtSum(s.meta.price || NY_PRICE())}</b> — avval bepul koʻring, yoqsa toʻlaysiz.`, 'Toʻlovgacha saytda «NAMUNA» belgisi turadi.');
  }
  const view = previewButton(paid ? '🌐 Saytni ochish' : '👀 Koʻrib chiqish', s.slug, { paid });
  const rows = [];
  if (view) rows.push([view]);
  rows.push([{ text: '✏️ Oʻzgartirish', callback_data: `wz:menu:${s.slug}` }]);
  if (!paid && s.meta.status !== STATUS.receipt) rows.push([{ text: '💳 Toʻlov qilish', callback_data: `pay:${s.slug}` }]);
  return send(chatId, lines.join('\n').trim(), kb(rows));
}

const NYEDITABLE = [
  ['nytemplate', '🎨 Dizayn'],
  ['relation', '💌 Kimga'],
  ['nyname', '✨ Ism'],
  ['nyfrom', '🖋 Kimdan'],
  ['nymsg', '💬 Tabrik matni'],
  ['nyphotos', '📷 Suratlar'],
  ['nymusic', '🎵 Musiqa'],
];

const EDITABLE = [
  ['template', '🎨 Dizayn', true],
  ['eventType', '🎉 Marosim', true],
  ['groom', '🤵 Kuyov ismi'],
  ['bride', '👰 Kelin ismi'],
  ['date', '📅 Sana'],
  ['time', '🕰 Vaqt'],
  ['venue', '🏛 To‘yxona'],
  ['address', '📍 Manzil'],
  ['map', '🗺 Xarita'],
  ['voice', '💌 Kimning nomidan'],
  ['program', '🗓 To‘y dasturi'],
  ['dress', '👗 Kiyinish uslubi'],
  ['music', '🎵 Musiqa'],
];
const BEDITABLE = {
  klassik: [
    ['btemplate', '🎨 Dizayn', true],
    ['name', '🎉 Ism'],
    ['birthDate', '🎈 Tug‘ilgan sana'],
    ['date', '📅 Sana'],
    ['time', '🕰 Vaqt'],
    ['venue', '🏛 Bazm joyi'],
    ['address', '📍 Manzil'],
    ['map', '🗺 Xarita'],
    ['program', '🗓 Bazm dasturi'],
    ['dress', '👗 Kiyinish uslubi'],
    ['photos', '📷 Surat'],
    ['music', '🎵 Musiqa'],
  ],
  gift: [
    ['btemplate', '🎨 Dizayn', true],
    ['name', '💝 Ism'],
    ['birthDate', '🎈 Tug‘ilgan sana'],
    ['date', '📅 Sana'],
    ['from', '✍️ Kimdan'],
    ['photos', '📷 Suratlar'],
    ['music', '🎵 Musiqa'],
  ],
};
async function editMenu(chatId, user, slug) {
  const s = readSite(slug);
  if (!s || String(s.meta.owner?.id) !== String(user.id)) return;
  const paid = s.meta.status === STATUS.paid;
  const list = isNewYear(s.config) ? NYEDITABLE.filter(([f]) => f !== 'nymusic' || listNyTracks().length) : isBdayT(s.config.template) ? BEDITABLE[s.config.template === 'klassik' ? 'klassik' : 'gift'] : EDITABLE;
  // To'langan saytda dizayn va marosim turi o'zgarmaydi (sayt boshidan qayta tuziladi)
  const items = list.filter(([, , draftOnly]) => !(draftOnly && paid));
  const rows = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2).map(([f, t]) => ({ text: t, callback_data: `wz:edit:${slug}:${f}` })));
  rows.push([{ text: '⬅️ Orqaga', callback_data: `wz:show:${slug}` }]);
  return send(chatId, '✏️ <b>Nimani o‘zgartiramiz?</b>', kb(rows));
}

/* ------------------------------------ Kirish nuqtalari (bot.js) ------------------------------------ */
/** Tugma (callback "wz:…") — true qaytarsa, ishlov berildi */
export async function onWizardCallback(cb) {
  const parts = String(cb.data || '').split(':');
  if (parts[0] !== 'wz') return false;
  const user = cb.from;
  const chatId = cb.message?.chat?.id || user.id;
  await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
  const [, kind, a, b] = parts;
  if (kind === 'menu') return (await editMenu(chatId, user, a), true);
  if (kind === 'show') return (await showSummary(chatId, user, a), true);
  if (kind === 'edit') {
    const s = readSite(a);
    if (!s || String(s.meta.owner?.id) !== String(user.id) || !STEPS[b]) return true;
    const w = { slug: a, step: b, data: dataOf(s.config), edit: true };
    if (b === 'photos' || b === 'nyphotos') w.data.photos = [];
    setW(user.id, w);
    await ask(chatId, w);
    return true;
  }
  // Eslatmadagi «▶️ Davom ettirish»: to'xtagan savol qayta beriladi (suhbat yo'q yoki eskirgan bo'lsa — boshidan)
  if (kind === 'resume') {
    track(user.id, 'resume');
    const cur = getW(user.id);
    if (!cur || cur.edit || !STEPS[cur.step] || Date.now() - (cur.at || 0) > 2 * 86400e3) return (await startWizard(chatId, user), true);
    setW(user.id, cur);
    await ask(chatId, cur);
    return true;
  }
  // Qo'shiqni eshitib ko'rish (ro'yxat tugmalari o'z joyida qoladi)
  if (kind === 'music' && a === 'p') return (await sendTrackPreview(chatId, b), true);
  if (kind === 'nymusic' && a === 'p') return (await sendNyTrackPreview(chatId, b), true);
  // Savolga tugma bilan javob
  const w = getW(user.id);
  if (!w || w.step !== kind || !STEPS[kind]?.cb) return true;
  // Sana: oylar ↔ kunlar — shu xabarning tugmalari almashadi, savolda qolinadi
  if (kind === 'date' && (a === 'm' || a === 'x')) {
    if (a === 'm' && cb.message) await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: /^\d{4}-(0[1-9]|1[0-2])$/.test(b || '') ? dayRows(b) : monthRows() } }).catch(() => {});
    return true;
  }
  // Tanlangan tugmalar yana bosilmasin — tugmalar olib tashlanadi
  if (cb.message) tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
  await advance(chatId, user, w, STEPS[kind].cb(w, a || ''));
  return true;
}

/** Matn yoki joylashuv — suhbat davom etayotgan bo'lsa ishlov beradi (true) */
export async function onWizardMessage(msg) {
  const w = getW(msg.from.id);
  if (!w || !STEPS[w.step]) return false;
  // Eskirgan suhbat (2 kundan ortiq) — unutiladi
  if (Date.now() - (w.at || 0) > 2 * 86400e3) {
    if (!w.edit) track(msg.from.id, 'wz_stale', { s: w.step });
    setW(msg.from.id, null);
    return false;
  }
  const step = STEPS[w.step];
  if (msg.photo || (msg.document && /^image\//.test(msg.document.mime_type || ''))) {
    if (w.step !== 'photos' && w.step !== 'nyphotos') return false; // boshqa paytda — to'lov cheki bo'lishi mumkin
    return (await addPhoto(msg, w), true);
  }
  if (msg.location && step.location) return (await advance(msg.chat.id, msg.from, w, step.location(w, msg.location)), true);
  const text = String(msg.text || '').trim();
  if (!text) return false;
  if (!step.text) {
    if (!w.edit) track(msg.from.id, 'wz_err', { s: w.step, btn: 1 });
    await send(msg.chat.id, 'Iltimos, yuqoridagi tugmalardan birini tanlang 👆');
    return true;
  }
  await advance(msg.chat.id, msg.from, w, step.text(w, text));
  return true;
}

/** Suhbatga yuborilgan surat → sayt media papkasiga */
async function addPhoto(msg, w) {
  const ny = w.step === 'nyphotos';
  const max = ny ? NY_LIMITS.photos : MAX_BDAY_PHOTOS;
  const done = kb([[{ text: '✅ Tayyor', callback_data: `wz:${w.step}:done` }]]);
  if ((getW(msg.from.id) || w).data.photos?.length >= max) {
    if (!msg.media_group_id || msg.media_group_id !== w.lastGroup) await send(msg.chat.id, `Ko‘pi bilan ${max} ta surat. «✅ Tayyor» tugmasini bosing.`, done);
    w.lastGroup = msg.media_group_id || '';
    setW(msg.from.id, w);
    return;
  }
  try {
    const id = msg.photo ? msg.photo.at(-1).file_id : msg.document.file_id;
    const name = ny ? await saveNyPhoto(w.slug, await tgDownload(id)) : saveBotPhoto(w.slug, await tgDownload(id));
    // Albomdagi suratlar ketma-ket keladi — holat har safar yangidan o'qiladi
    const cur = getW(msg.from.id) || w;
    cur.data.photos = [...(cur.data.photos || []), name];
    const n = cur.data.photos.length;
    const sameGroup = msg.media_group_id && msg.media_group_id === cur.lastGroup;
    cur.lastGroup = msg.media_group_id || '';
    setW(msg.from.id, cur);
    if (cur.data.photos.length > max) cur.data.photos = cur.data.photos.slice(0, max);
    setW(msg.from.id, cur);
    if (!sameGroup) await send(msg.chat.id, `✅ Surat qabul qilindi${ny ? ` (${n}/${max})` : ''}. Yana yuboring yoki «✅ Tayyor».`, done);
    else if (n) {
      /* albom — bitta javob yetarli */
    }
  } catch (err) {
    await send(msg.chat.id, `⚠️ Suratni saqlab bo‘lmadi: ${esc(err.message)}. Boshqa surat yuboring.`);
  }
}

/** Barcha ochiq suhbatlar (eslatmalar uchun, faqat o'qish) */
export const wizardStates = () => load();

/** /start bosilganda — savollar to'xtatiladi (voronka uchun qaysi savolda qolgani yoziladi) */
export const cancelWizard = (userId) => {
  const w = getW(userId);
  if (w && !w.edit) track(userId, 'wz_reset', { s: w.step });
  setW(userId, null);
};
export { prettyDate };
