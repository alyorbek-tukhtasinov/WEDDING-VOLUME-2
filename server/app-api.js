// Telegram Mini App API (boshqaruv.<domen>/api/panel/app/*): mijoz o'z taklifnomasini yaratadi va tahrirlaydi.
// Kirish — Telegram imzosi (X-Telegram-Init-Data); mijoz faqat o'z saytlarini ko'radi va o'zgartiradi.
//
//   GET  /api/panel/app/me            — foydalanuvchi, uning saytlari, narx, shablonlar
//   GET  /api/panel/app/site?slug=…   — bitta sayt sozlamalari (faqat egasi)
//   POST /api/panel/app/save          — { slug?, config } → yangi qoralama yoki tahrir (to'langan bo'lsa — qayta yig'iladi)
//   POST /api/panel/app/pay           — { slug } → bot to'lov ma'lumotlarini yuboradi, chek kutiladi
//   POST /api/panel/app/remove        — { slug } → to'lanmagan qoralamani o'chirish
//   POST /api/panel/app/video         — { slug } → Instagram uchun video (to'langan saytga; tayyor bo'lsa — qayta yuboradi)
//   POST /api/panel/app/upload        — { slug, field, data: base64 } → rasm (src/lib/photo-slots.js dagi joylarga)
//   POST /api/panel/app/unmedia       — { slug, field, name } → rasmni olib tashlash
//   GET  /api/panel/app/media?slug=&name= — qoralama rasmini ko'rish (faqat egasi; sayt hali ochiq emas)
//
// Mijozdan kelgan sozlamalar ruxsat etilgan maydonlar bo'yicha qabul qilinadi (demo, paused, musicUrl kabi
// ichki maydonlarni o'zgartira olmaydi).
import { validateConfig, isValidDate, TIME_RE, shiftTimes } from '../src/lib/config.js';
import { EVENT_IDS, eventTexts } from '../src/lib/events.js';
import { MUSIC_LIBRARY, findTrack } from '../src/lib/music.js';
import { suggestProgramPreset, buildProgram } from '../src/lib/presets.js';
import { defaultConfig, addDays } from '../src/lib/starter.js';
import { birthdayConfig, cleanBirthday } from '../panel/birthday.js';
import { verifyInitData, BOT_TOKEN, PRICE, NY_PRICE, VIDEO_PRICE, siteUrlOf, siteDomain, mediaKey, isAdmin, PREVIEW_TTL } from './telegram.js';
import { NY_IDS, NY_LIMITS, RELATION_IDS, cleanText, charCount, parseRecipientName, newYearDate, isNewYear } from '../src/lib/newyear.js';
import { findNyTrack, nyTrackPath, NY_AUDIO } from './ny-music.js';
import { readSite, writeSite, sitesOf, removeSite, enqueue, STATUS, mediaFiles, isSlug, leadSource, readSale, percentOff } from './data.js';
import { takenSlugs } from './panel.js';
import { firstFree } from './address.js';
import { findSlot, getField, setField, usedMedia } from '../src/lib/photo-slots.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { siteDir } from './data.js';

export const APP_TEMPLATES = ['volume5', 'volume3', 'volume4', 'osmon', 'volume2', 'suzani', 'chimildiq', 'saroy', 'bulut', 'kitob', 'yz'];
const MAX_DRAFTS = 3;
const MAX_BODY = 256 * 1024;
const MAX_UPLOAD = 8 * 1024 * 1024; // brauzerda siqilgan rasm odatda 200–600 KB

class UserError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readJson(req, limit = MAX_BODY) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new UserError('too_large', 'Rasm juda katta — boshqa rasm tanlang');
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new UserError('bad_request', 'So‘rov noto‘g‘ri');
  }
}

/* ------------------------------- Matnlarni tozalash ------------------------------- */
const clean = (v, max = 200) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max);
const cleanUrl = (v) => {
  const s = clean(v, 600);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? s : '';
  } catch {
    return '';
  }
};

/**
 * Mijozdan kelgan sozlamalarni joriy config ustiga qo'llash (faqat ruxsat etilgan maydonlar).
 * isNew — shablon va marosim turini tanlash faqat yangi saytda.
 */
export function applyInput(base, input, { isNew }) {
  const c = structuredClone(base);
  const i = input && typeof input === 'object' ? input : {};
  const prevTime = c.event?.time;
  // Avtomatik taklif matni (ismlar bilan) — mijoz o'zi yozmagan bo'lsa, ismlar o'zgarganda yangilanadi
  const autoOf = (x) =>
    eventTexts(x.eventType, x.couple?.showGroom === false ? false : x.couple?.groom, x.couple?.bride, 'uz', x.invitedBy === 'couple' ? 'couple' : 'parents').invitation;
  const wasAuto = !c.texts?.invitation || c.texts.invitation === autoOf(c) || c.texts.invitation === eventTexts(c.eventType, '', '').invitation;

  c.couple = { ...c.couple };
  if ('groom' in (i.couple || {})) c.couple.groom = clean(i.couple.groom, 40);
  if ('bride' in (i.couple || {})) c.couple.bride = clean(i.couple.bride, 40);
  // Qiz uzatishda kuyov ismi ko'rsatilmasligi mumkin (ism bo'sh qoldirilsa ham shunday)
  if (c.eventType !== 'qiz-uzatish') delete c.couple.showGroom;
  else if (i.couple && typeof i.couple === 'object') {
    if (i.couple.showGroom === false || !c.couple.groom) c.couple.showGroom = false;
    else delete c.couple.showGroom;
  }
  c.couple.initials = '';

  if (i.invitedBy === 'couple' || i.invitedBy === 'parents') c.invitedBy = i.invitedBy;
  if (['volume3', 'volume4'].includes(c.template) && ['green', 'pink'].includes(i.palette)) c.palette = i.palette;

  c.event = { ...c.event };
  if (isValidDate(i.event?.date)) c.event.date = i.event.date;
  if (TIME_RE.test(i.event?.time || '')) c.event.time = i.event.time;

  if (i.venue && typeof i.venue === 'object') {
    c.venue = { ...c.venue, name: clean(i.venue.name, 120), address: clean(i.venue.address, 200) };
    if ('googleMaps' in i.venue) c.venue.googleMaps = cleanUrl(i.venue.googleMaps);
    if ('yandexMaps' in i.venue) c.venue.yandexMaps = cleanUrl(i.venue.yandexMaps);
    if (i.venue.lat === null) {
      if (c.sky) c.sky = { ...c.sky, lat: '', lng: '' };
    } else if (c.template === 'osmon' && Number.isFinite(Number(i.venue.lat)) && Number.isFinite(Number(i.venue.lng)) && i.venue.lat !== '' && i.venue.lng !== '') {
      c.sky = { ...(c.sky || {}), lat: Number(i.venue.lat), lng: Number(i.venue.lng) };
    }
  }
  if ('hosts' in i && c.template !== 'yz') c.hosts = clean(i.hosts, 120);

  if (i.texts && typeof i.texts === 'object' && c.template !== 'yz') {
    c.texts = { ...c.texts };
    for (const [k, max] of [['heroCaption', 80], ['greeting', 80], ['invitation', 1200], ['closing', 200]]) {
      if (k in i.texts) c.texts[k] = clean(i.texts[k], max);
    }
  }

  if (c.texts && c.template !== 'yz' && wasAuto && !String(i.texts?.invitation || '').trim()) c.texts.invitation = autoOf(c);

  // Kiyinish uslubi: null — olib tashlash, 'default' — marosimning standart matni, { text } — o'z matni
  if (i.dressCode === null) c.dressCode = { text: '', colors: [] };
  else if (i.dressCode === 'default') c.dressCode = structuredClone(defaultConfig(c.template, c.eventType).dressCode || { text: '', colors: [] });
  else if (i.dressCode && typeof i.dressCode === 'object' && 'text' in i.dressCode) c.dressCode = { ...(c.dressCode || { colors: [] }), text: clean(i.dressCode.text, 300) };

  // To'y dasturi: [] — olib tashlash, 'default' — standart, [{ time, title }] — mijozning o'z dasturi
  if (i.program === 'default') {
    delete c.programCustom;
    c.program = buildProgram(suggestProgramPreset(c.event.time, c.eventType), c.event.time);
  } else if (Array.isArray(i.program)) {
    c.program = i.program
      .filter((p) => p && TIME_RE.test(p.time || '') && clean(p.title, 100))
      .slice(0, 15)
      .map((p) => ({ time: p.time, title: clean(p.title, 100) }));
    c.programCustom = true;
  }

  if (i.musicTrack === 'none' || findTrack(i.musicTrack)) c.musicTrack = i.musicTrack;
  if (['off', 'button', 'auto'].includes(i.autoScroll)) c.autoScroll = i.autoScroll;

  if (i.rsvp && typeof i.rsvp === 'object') {
    c.rsvp = { ...c.rsvp, enabled: i.rsvp.enabled !== false };
    if ('showWishes' in i.rsvp && c.template !== 'yz') c.rsvp.showWishes = i.rsvp.showWishes !== false;
  }
  // Javob muddati — to'ydan bir kun oldin
  if (c.rsvp && isValidDate(c.event.date)) c.rsvp.deadline = addDays(c.event.date, -1);

  // Vaqt o'zgarsa — dastur ham shu vaqtdan boshlanadi
  // (mijoz o'zi yozgan dastur — o'chirilmaydi, shuncha vaqtga suriladi)
  if (Array.isArray(c.program) && c.program.length && c.event.time !== prevTime && TIME_RE.test(c.event.time) && !Array.isArray(i.program)) {
    c.program = c.programCustom ? shiftTimes(c.program, prevTime, c.event.time) : buildProgram(suggestProgramPreset(c.event.time, c.eventType), c.event.time);
  }
  if (isNew) c.autoScroll ||= 'auto';
  return c;
}

/* ------------------------------- Sayt manzili ------------------------------- */
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
export const toSlug = (...parts) =>
  parts
    .join('-')
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, (ch) => CYR[ch] ?? '')
    .replace(/[‘’ʻʼ'`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);

const numbered = (base) => Array.from({ length: 198 }, (_, i) => `${base}-${i + 2}`);

async function newSlug(c) {
  const taken = await takenSlugs();
  const base =
    (c.couple.showGroom === false ? toSlug(c.couple.bride, 'qiz-uzatish') : toSlug(c.couple.groom, c.couple.bride)) || 'taklifnoma';
  const ev = { 'nikoh-kunduzgi': 'nikoh', 'qiz-uzatish': 'qiz-uzatish', 'nahorgi-osh': 'osh', fotiha: 'fotiha', 'kelin-salom': 'kelin-salom' }[c.eventType] || 'nikoh';
  const cands = [base, `${base}-${ev}`, `${base}-${c.event.date.slice(0, 4)}`].map((x) => toSlug(x));
  return (await firstFree([...cands, ...numbered(base)], taken)) || `${base}-${Date.now().toString(36)}`;
}

/* ------------------------------- Javoblar ------------------------------- */
const summary = (s) => ({
  slug: s.slug,
  template: s.config.template || 'volume2',
  eventType: s.config.eventType || 'nikoh',
  groom: s.config.couple?.showGroom === false ? '' : s.config.couple?.groom || '',
  bride: s.config.couple?.bride || '',
  date: s.config.event?.date || '',
  status: s.meta.status,
  paused: s.config.paused === true,
  url: s.meta.status === STATUS.paid ? siteUrlOf(s.slug) : '',
  video: s.meta.video?.status || '',
});

function ownSite(user, slug) {
  if (!isSlug(slug)) throw new UserError('not_found', 'Sayt topilmadi');
  const s = readSite(slug);
  if (!s || String(s.meta.owner?.id) !== String(user.id)) throw new UserError('not_found', 'Sayt topilmadi');
  return s;
}

/* ------------------------------- Tug'ilgan kun (bot suhbati) ------------------------------- */
// klassik — bazmga taklifnoma (joy, vaqt, dastur, javob); tort, yulduz, sevgi — sevgan insonga suratli tabrik
export const BDAY_TEMPLATES = ['klassik', 'tort', 'yulduz', 'sevgi'];
// Bot chatiga yuborilgan suratlar tartib bo'yicha shu joylarga, ortganlari — xotiralar (memories) ga
export const BDAY_SLOTS = { tort: ['hero', 'letter', 'gift', 'finale'], sevgi: ['cover', 'first', 'funny', 'gratitude', 'journey', 'wishes', 'gift'], yulduz: ['portrait'], klassik: ['cover'] };
export const MAX_BDAY_PHOTOS = 12;

/** Botga yuborilgan surat → sayt media papkasiga ("b-…" — Mini App tozalashi tegmaydi). Fayl nomini qaytaradi. */
export function saveBotPhoto(slug, buf) {
  const ext = sniffImage(buf);
  if (!buf?.length || !ext) throw new UserError('bad_media', 'Faqat JPG, PNG yoki WEBP surat');
  if (buf.length > MAX_UPLOAD) throw new UserError('too_large', 'Surat juda katta');
  const name = `b-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}.${ext}`;
  fs.mkdirSync(mediaDirOf(slug), { recursive: true });
  fs.writeFileSync(path.join(mediaDirOf(slug), name), buf);
  return name;
}

/**
 * Tug'ilgan kun saytini saqlash. input: { template, name, birthDate, date, time?, venue?, from?, photos?: [fayl],
 * program?, dressCode? } — faqat berilgan maydonlar o'zgaradi.
 */
export async function saveBirthday(user, { slug, input = {} }) {
  let current;
  let isNew = false;
  if (slug) {
    current = ownSite(user, slug);
    if (!BDAY_TEMPLATES.includes(current.config.template)) throw new UserError('bad_request', 'Bu tug‘ilgan kun sayti emas');
    // To'lanmagan qoralamada dizaynni almashtirish mumkin
    if (input.template && input.template !== current.config.template && BDAY_TEMPLATES.includes(input.template) && current.meta.status !== STATUS.paid) {
      current = { ...current, config: birthdayConfig(input.template) };
    }
  } else {
    isNew = true;
    const open = sitesOf(user.id).filter((x) => x.meta.status !== STATUS.paid);
    if (open.length >= MAX_DRAFTS) throw new UserError('limit', `Bir vaqtda ${MAX_DRAFTS} tadan ortiq tugallanmagan taklifnoma ochib bo‘lmaydi. Avvalgilarini yakunlang yoki o‘chiring.`);
    current = { config: birthdayConfig(BDAY_TEMPLATES.includes(input.template) ? input.template : 'klassik'), meta: null };
  }
  const c = structuredClone(current.config);
  const party = c.template === 'klassik';
  const prevTime = c.event?.time;
  c.person = { ...c.person };
  c.event = { ...c.event };
  if ('name' in input) c.person.name = clean(input.name, 40);
  if ('birthDate' in input) c.person.birthDate = isValidDate(input.birthDate) ? input.birthDate : '';
  if (isValidDate(input.date)) c.event.date = input.date;
  if (party) {
    if (TIME_RE.test(input.time || '')) c.event.time = input.time;
    if (input.venue && typeof input.venue === 'object') {
      c.venue = { ...c.venue, name: clean(input.venue.name, 120), address: clean(input.venue.address, 200) };
      if ('googleMaps' in input.venue) c.venue.googleMaps = cleanUrl(input.venue.googleMaps);
      if ('yandexMaps' in input.venue) c.venue.yandexMaps = cleanUrl(input.venue.yandexMaps);
    }
    if (input.dressCode === null) c.dressCode = { text: '', colors: [] };
    else if (input.dressCode === 'default') c.dressCode = structuredClone(birthdayConfig(c.template).dressCode);
    else if (input.dressCode && typeof input.dressCode === 'object' && 'text' in input.dressCode) c.dressCode = { ...(c.dressCode || { colors: [] }), text: clean(input.dressCode.text, 300) };
    if (input.program === 'default') {
      delete c.programCustom;
      c.program = shiftTimes(birthdayConfig(c.template).program, '19:00', c.event.time);
    } else if (Array.isArray(input.program)) {
      c.program = input.program.filter((p) => p && TIME_RE.test(p.time || '') && clean(p.title, 100)).slice(0, 15).map((p) => ({ time: p.time, title: clean(p.title, 100) }));
      c.programCustom = true;
    } else if (Array.isArray(c.program) && c.program.length && prevTime && c.event.time !== prevTime) {
      c.program = shiftTimes(c.program, prevTime, c.event.time);
    }
    if (c.rsvp && isValidDate(c.event.date)) c.rsvp.deadline = addDays(c.event.date, -1);
  } else if ('from' in input) {
    c.from = clean(input.from, 60);
  }
  if (Array.isArray(input.photos)) {
    const files = input.photos.filter((n) => typeof n === 'string' && /^b-[\w.-]+$/.test(n)).slice(0, MAX_BDAY_PHOTOS);
    const slots = BDAY_SLOTS[c.template] || [];
    c.photos = {};
    slots.forEach((k, i) => files[i] && (c.photos[k] = files[i]));
    if (!party) c.memories = files.slice(slots.length).map((photo) => ({ photo }));
  }
  if (input.musicTrack === 'none' || findTrack(input.musicTrack)) c.musicTrack = input.musicTrack;
  cleanBirthday(c);
  if (isNew) {
    const taken = await takenSlugs();
    const base = toSlug(c.person.name, 'tugilgan-kun') || 'tugilgan-kun';
    slug = (await firstFree([base, `${base}-${c.event.date.slice(0, 4)}`, ...numbered(base)], taken)) || `${base}-${Date.now().toString(36)}`;
  }
  const errors = validateConfig(c, mediaFiles(slug));
  if (!isNew && current.meta?.status !== STATUS.draft && errors.length) throw new UserError('incomplete', `Saqlab bo‘lmadi: ${errors[0]}`);
  const meta = current.meta || {
    owner: { id: user.id, name: [user.first_name, user.last_name].filter(Boolean).join(' '), username: user.username || '' },
    status: STATUS.draft,
    createdAt: new Date().toISOString(),
    price: PRICE(),
    source: leadSource(user.id) || 'organik',
  };
  writeSite(slug, { config: c, meta });
  // Endi ishlatilmayotgan bot suratlari o'chiriladi
  const used = new Set([...Object.values(c.photos || {}), ...(c.memories || []).map((m) => m.photo)]);
  const dir = mediaDirOf(slug);
  for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (n.startsWith('b-') && !used.has(n) && !(input.keepFiles || []).includes(n)) fs.rmSync(path.join(dir, n), { force: true });
  if (meta.status === STATUS.paid) enqueue({ type: 'build', slug, reason: 'edit' });
  return { slug, status: meta.status, errors };
}

/* ------------------------------- Yangi yil tabrigi ------------------------------- */
let sharpMod = null;
const loadSharp = async () => (sharpMod ||= (await import('sharp')).default);

/**
 * Tabrik surati: WebP ga siqiladi (eng uzun tomoni 1600 px), EXIF burilishi qo'llanadi va barcha
 * metadata (EXIF, GPS) olib tashlanadi. Fayl nomi "n-…webp".
 */
export async function saveNyPhoto(slug, buf) {
  if (!buf?.length || !sniffImage(buf)) throw new UserError('bad_media', 'Faqat JPG, PNG yoki WEBP surat');
  if (buf.length > MAX_UPLOAD * 2) throw new UserError('too_large', 'Surat juda katta (16 MB gacha)');
  const sharp = await loadSharp();
  let out;
  try {
    out = await sharp(buf, { limitInputPixels: 50e6, failOn: 'error' })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();
  } catch {
    throw new UserError('bad_media', 'Suratni ochib boʻlmadi — boshqa surat yuboring');
  }
  const name = `n-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}.webp`;
  fs.mkdirSync(mediaDirOf(slug), { recursive: true });
  fs.writeFileSync(path.join(mediaDirOf(slug), name), out);
  return name;
}

/** Taxmin qilib bo'lmaydigan manzil: <ism>-<6 belgi> (masalan madina-q7k2xm) */
export async function nySlug(name, taken = null) {
  const t = taken || (await takenSlugs());
  const base = toSlug(name).slice(0, 30) || 'tabrik';
  for (let i = 0; i < 20; i++) {
    const s = `${base}-${crypto.randomBytes(4).readUInt32BE(0).toString(36).padStart(6, '0').slice(-6)}`;
    if (!t[s] && !fs.existsSync(siteDir(s))) return s;
  }
  throw new UserError('slug', 'Manzil yaratib boʻlmadi, qayta urinib koʻring');
}

/**
 * Yangi yil tabrigini saqlash (bot suhbati). input: { template, relation, name, from, message, messageSource,
 * bankId, photos?: [fayl], musicTrack? } — faqat berilgan maydonlar o'zgaradi.
 */
export async function saveNewYear(user, { slug, input = {} }) {
  let current;
  let isNew = false;
  if (slug) {
    current = ownSite(user, slug);
    if (!isNewYear(current.config)) throw new UserError('bad_request', 'Bu Yangi yil tabrigi emas');
  } else {
    isNew = true;
    const open = sitesOf(user.id).filter((x) => x.meta.status !== STATUS.paid);
    if (open.length >= MAX_DRAFTS) throw new UserError('limit', `Bir vaqtda ${MAX_DRAFTS} tadan ortiq tugallanmagan sayt ochib boʻlmaydi. Avvalgilarini yakunlang yoki oʻchiring.`);
    current = {
      config: { kind: 'newyear', template: 'tutun', recipient: { name: '', relation: 'dost' }, from: '', message: '', messageSource: 'bank', photos: [], musicTrack: 'none', event: { date: newYearDate(), timezone: '+05:00' } },
      meta: null,
    };
  }
  const c = structuredClone(current.config);
  const paid = current.meta?.status === STATUS.paid;
  if (NY_IDS.includes(input.template)) c.template = input.template;
  if (RELATION_IDS.includes(input.relation)) c.recipient = { ...c.recipient, relation: input.relation };
  if ('name' in input) {
    const n = parseRecipientName(input.name);
    if (!n) throw new UserError('bad_name', `Ism 2–${NY_LIMITS.name} harf boʻlsin, raqamsiz`);
    c.recipient = { ...c.recipient, name: n };
  }
  if ('from' in input) {
    const f = cleanText(input.from);
    if (charCount(f) > NY_LIMITS.from) throw new UserError('too_long', `«Kimdan» ${NY_LIMITS.from} belgigacha boʻlsin`);
    c.from = f;
  }
  if ('message' in input) {
    const m = cleanText(input.message, { multiline: true });
    if (!m) throw new UserError('empty', 'Tabrik matni boʻsh');
    if (input.messageSource !== 'bank' && charCount(m) > NY_LIMITS.message) throw new UserError('too_long', `Tabrik ${NY_LIMITS.message} belgigacha boʻlsin`);
    c.message = m;
    c.messageSource = input.messageSource === 'bank' ? 'bank' : 'custom';
    if (c.messageSource === 'bank' && /^[\w-]{1,40}$/.test(input.bankId || '')) c.bankId = input.bankId;
    else delete c.bankId;
  }
  if (Array.isArray(input.photos)) c.photos = input.photos.filter((n) => typeof n === 'string' && /^n-[\w.-]+$/.test(n)).slice(0, NY_LIMITS.photos);
  if ('musicTrack' in input) {
    if (input.musicTrack === 'none') {
      c.musicTrack = 'none';
      delete c.music;
    } else {
      const t = findNyTrack(input.musicTrack);
      if (!t) throw new UserError('bad_music', 'Bu qoʻshiq roʻyxatda yoʻq');
      c.musicTrack = t.id;
      c.musicTitle = t.title;
      c.music = `music${path.extname(t.file)}`;
    }
  }
  if (isNew) slug = await nySlug(c.recipient.name || 'tabrik');
  // Tanlangan trek sayt media papkasiga (hardlink — diskda qo'shimcha joy olmaydi)
  if ('musicTrack' in input && c.music) {
    const t = findNyTrack(c.musicTrack);
    const dir = mediaDirOf(slug);
    fs.mkdirSync(dir, { recursive: true });
    for (const n of fs.readdirSync(dir)) if (/^music\./.test(n)) fs.rmSync(path.join(dir, n), { force: true });
    try {
      fs.linkSync(nyTrackPath(t), path.join(dir, c.music));
    } catch {
      fs.copyFileSync(nyTrackPath(t), path.join(dir, c.music));
    }
  }
  const errors = validateConfig(c, mediaFiles(slug));
  if (!isNew && current.meta?.status !== STATUS.draft && errors.length) throw new UserError('incomplete', `Saqlab boʻlmadi: ${errors[0]}`);
  const meta = current.meta || {
    owner: { id: user.id, name: [user.first_name, user.last_name].filter(Boolean).join(' '), username: user.username || '' },
    status: STATUS.draft,
    createdAt: new Date().toISOString(),
    price: NY_PRICE(),
    kind: 'newyear',
    noDiscount: true,
    source: leadSource(user.id) || 'organik',
  };
  writeSite(slug, { config: c, meta });
  // Ishlatilmay qolgan suratlar
  const used = new Set([...(c.photos || []), c.music].filter(Boolean));
  const dir = mediaDirOf(slug);
  for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if ((n.startsWith('n-') || /^music\./.test(n)) && !used.has(n) && !(input.keepFiles || []).includes(n)) fs.rmSync(path.join(dir, n), { force: true });
  if (paid) enqueue({ type: 'build', slug, reason: 'edit' });
  return { slug, status: meta.status, errors };
}

/** Saqlash (Mini App va bot suhbati — bir xil qoidalar). */
export async function save(user, body) {
  const input = body?.config;
  if (!input || typeof input !== 'object') throw new UserError('bad_request', 'Ma’lumot yo‘q');
  let slug = body.slug;
  let current;
  let isNew = false;
  if (slug) {
    current = ownSite(user, slug);
    // To'lanmagan qoralamada dizayn yoki marosim turini almashtirish mumkin — boshlang'ich sozlamalar yangilanadi
    const tpl = APP_TEMPLATES.includes(input.template) ? input.template : current.config.template;
    const ev = EVENT_IDS.includes(input.eventType) ? input.eventType : current.config.eventType;
    if (current.meta.status !== STATUS.paid && (tpl !== current.config.template || ev !== current.config.eventType)) {
      current = { ...current, config: defaultConfig(tpl, ev) };
    }
  } else {
    isNew = true;
    const open = sitesOf(user.id).filter((s) => s.meta.status !== STATUS.paid);
    if (open.length >= MAX_DRAFTS) throw new UserError('limit', `Bir vaqtda ${MAX_DRAFTS} tadan ortiq tugallanmagan taklifnoma ochib bo‘lmaydi. Avvalgilarini yakunlang yoki o‘chiring.`);
    const template = APP_TEMPLATES.includes(input.template) ? input.template : 'volume3';
    const eventType = EVENT_IDS.includes(input.eventType) ? input.eventType : 'nikoh';
    current = { config: defaultConfig(template, eventType), meta: null };
  }
  const config = applyInput(current.config, input, { isNew });
  const errors = validateConfig(config, slug ? mediaFiles(slug) : []);
  // To'lovga yuborilgan yoki to'langan sayt chala holatga tushmasin
  if (!isNew && current.meta?.status !== STATUS.draft && errors.length) {
    throw new UserError('incomplete', `Saqlab bo‘lmadi — avval to‘ldiring: ${errors[0]}`);
  }
  // Qoralama to'liq bo'lmasa ham saqlanadi — faqat to'lovga o'tishda hammasi to'liq bo'lishi shart
  if (isNew) slug = await newSlug(config);
  const now = new Date().toISOString();
  const meta = current.meta || {
    owner: { id: user.id, name: [user.first_name, user.last_name].filter(Boolean).join(' '), username: user.username || '' },
    status: STATUS.draft,
    createdAt: now,
    price: PRICE(),
    source: leadSource(user.id) || 'organik', // qaysi reklama/havoladan kelgan (bot /start)
  };
  writeSite(slug, { config, meta });
  pruneMedia(slug, config);
  if (meta.status === STATUS.paid) enqueue({ type: 'build', slug, reason: 'edit' });
  return { slug, status: meta.status, errors, url: meta.status === STATUS.paid ? siteUrlOf(slug) : '' };
}

function pay(user, body) {
  const s = ownSite(user, body?.slug);
  if (s.meta.status === STATUS.paid) return { status: s.meta.status, url: siteUrlOf(s.slug) };
  const errors = validateConfig(s.config, mediaFiles(s.slug));
  if (errors.length) throw new UserError('incomplete', `Avval barcha maydonlarni to‘ldiring: ${errors[0]}`);
  const meta = { ...s.meta };
  if (meta.status !== STATUS.receipt) meta.status = STATUS.awaiting;
  meta.price ||= PRICE();
  // Instagram uchun video — sayt bilan birga buyurtma (narxga qo'shiladi, sayt tasdiqlangach tayyorlanadi)
  if (body?.video === true && !['paid', 'rendering', 'done'].includes(meta.video?.status)) {
    meta.video = { status: 'with-site', price: VIDEO_PRICE(), orderedAt: new Date().toISOString() };
  } else if (body?.video === false && meta.video?.status === 'with-site') {
    delete meta.video;
  }
  writeSite(s.slug, { meta });
  enqueue({ type: 'pay', slug: s.slug, chatId: user.id });
  return { status: meta.status };
}

/** To'langan saytga video buyurtma: to'lov ko'rsatmasi botda; tayyor bo'lsa — qayta yuboriladi. */
function orderVideo(user, body) {
  const s = ownSite(user, body?.slug);
  if (s.meta.status !== STATUS.paid) throw new UserError('not_paid', 'Video sayt to‘lovi tasdiqlangandan keyin tayyorlanadi');
  if (s.config.paused) throw new UserError('paused', 'Sayt to‘xtatilgan — video tayyorlab bo‘lmaydi');
  const v = s.meta.video;
  if (v?.status === 'done') {
    enqueue({ type: 'videosend', slug: s.slug, chatId: user.id });
    return { video: 'done' };
  }
  if (['paid', 'rendering', 'receipt'].includes(v?.status)) return { video: v.status };
  writeSite(s.slug, { meta: { ...s.meta, video: { status: 'awaiting', price: VIDEO_PRICE(), orderedAt: new Date().toISOString() } } });
  enqueue({ type: 'videopay', slug: s.slug, chatId: user.id });
  return { video: 'awaiting' };
}

/* ------------------------------- Rasmlar ------------------------------- */
const mediaDirOf = (slug) => path.join(siteDir(slug), 'media');
const IMG = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ...NY_AUDIO };
function sniffImage(buf) {
  const hex = buf.subarray(0, 12).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex.startsWith('89504e47')) return 'png';
  if (hex.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
/** Sozlamada ishlatilmay qolgan fayllarni o'chirish (dizayn almashganda, rasm almashtirilganda) */
function pruneMedia(slug, config) {
  const dir = mediaDirOf(slug);
  if (!fs.existsSync(dir)) return;
  const used = usedMedia(config);
  // Mijoz yuklamagan (masalan, admin panel orqali qo'shilgan) fayllar — tegilmaydi: faqat "m-" bilan boshlanganlar
  for (const n of fs.readdirSync(dir)) if (n.startsWith('m-') && !used.has(n)) fs.rmSync(path.join(dir, n), { force: true });
}

function upload(user, body) {
  const s = ownSite(user, body?.slug);
  const slot = findSlot(s.config.template, String(body?.field || ''));
  if (!slot) throw new UserError('bad_field', 'Bu shablonda bunday rasm joyi yo‘q');
  const buf = Buffer.from(String(body?.data || ''), 'base64');
  const ext = sniffImage(buf);
  if (!buf.length || !ext) throw new UserError('bad_media', 'Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
  if (buf.length > MAX_UPLOAD) throw new UserError('too_large', 'Rasm juda katta');
  const config = structuredClone(s.config);
  const cur = getField(config, slot.field);
  if (slot.multi && Array.isArray(cur) && cur.length >= slot.multi) throw new UserError('limit', `Ko‘pi bilan ${slot.multi} ta rasm`);
  const name = `m-${slot.field.replace(/\W+/g, '-')}-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}.${ext}`;
  fs.mkdirSync(mediaDirOf(s.slug), { recursive: true });
  fs.writeFileSync(path.join(mediaDirOf(s.slug), name), buf);
  if (slot.multi) setField(config, slot.field, [...(Array.isArray(cur) ? cur : []), name]);
  else setField(config, slot.field, name);
  // Volume 2: suratli fon ustida matn o'qilishi uchun och parda
  if (slot.field === 'backgroundImage' && (config.template || 'volume2') === 'volume2') config.backgroundOverlay ??= 0.84;
  writeSite(s.slug, { config });
  pruneMedia(s.slug, config);
  if (s.meta.status === STATUS.paid) enqueue({ type: 'build', slug: s.slug, reason: 'photo' });
  return { name, field: slot.field, value: getField(config, slot.field) };
}

function unmedia(user, body) {
  const s = ownSite(user, body?.slug);
  const slot = findSlot(s.config.template, String(body?.field || ''));
  if (!slot) throw new UserError('bad_field', 'Bu shablonda bunday rasm joyi yo‘q');
  const config = structuredClone(s.config);
  const cur = getField(config, slot.field);
  if (slot.multi) setField(config, slot.field, (Array.isArray(cur) ? cur : []).filter((n) => n !== body?.name));
  else setField(config, slot.field, undefined);
  if (slot.field === 'backgroundImage') delete config.backgroundOverlay;
  writeSite(s.slug, { config });
  pruneMedia(s.slug, config);
  if (s.meta.status === STATUS.paid) enqueue({ type: 'build', slug: s.slug, reason: 'photo' });
  return { field: slot.field, value: getField(config, slot.field) ?? null };
}

function sendMedia(user, url, res) {
  const s = ownSite(user, url.searchParams.get('slug') || '');
  const name = url.searchParams.get('name') || '';
  if (!/^[\w.-]{1,120}$/.test(name)) throw new UserError('not_found', 'Rasm topilmadi');
  const file = path.join(mediaDirOf(s.slug), name);
  if (!fs.existsSync(file)) throw new UserError('not_found', 'Rasm topilmadi');
  res.statusCode = 200;
  res.setHeader('Content-Type', IMG[path.extname(name).slice(1)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  fs.createReadStream(file).pipe(res);
}

function remove(user, body) {
  const s = ownSite(user, body?.slug);
  if (s.meta.status === STATUS.paid) throw new UserError('paid', 'To‘langan saytni o‘chirib bo‘lmaydi — yordam uchun adminga yozing.');
  removeSite(s.slug);
  return { slug: s.slug };
}

const sameKey = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Qoralamani ko'rish (korinish.html?s=…) — faqat bot ichidagi Mini App tugmasi orqali: Telegram imzosi
 * (X-Telegram-Init-Data, PREVIEW_TTL ichida) va foydalanuvchi — sayt egasi yoki admin. Havolani nusxalab
 * boshqaga yuborsa ham ochilmaydi (to'lovsiz tarqatishning oldini olish).
 */
function draftPreview(url, initData) {
  const slug = url.searchParams.get('s') || '';
  const auth = verifyInitData(initData, BOT_TOKEN(), PREVIEW_TTL());
  if (!auth) throw new UserError('unauthorized', 'Taklifnomani faqat Telegram botimiz ichida, «👀 Ko‘rib chiqish» tugmasi orqali ko‘rish mumkin.');
  const s = isSlug(slug) ? readSite(slug) : null;
  if (!s || (String(s.meta.owner?.id) !== String(auth.user.id) && !isAdmin(auth.user.id))) throw new UserError('not_found', 'Taklifnoma topilmadi');
  // To'lanmagan bo'lsa — "NAMUNA" belgisi bilan
  const config = { ...s.config, watermark: s.meta.status !== STATUS.paid };
  delete config.paused;
  const exp = Math.floor(Date.now() / 1000) + 3 * 3600;
  const mediaBase = `/api/panel/app/dmedia?s=${encodeURIComponent(slug)}&e=${exp}&k=${mediaKey(slug, exp)}&f=`;
  return { slug, template: config.template || 'volume2', config, mediaBase, paid: s.meta.status === STATUS.paid, url: s.meta.status === STATUS.paid ? siteUrlOf(slug) : '' };
}

/** Ko'rinish sahifasi uchun qoralama suratlari (o'sha imzo bilan) */
function draftMedia(url, res) {
  const slug = url.searchParams.get('s') || '';
  const key = url.searchParams.get('k') || '';
  const name = url.searchParams.get('f') || '';
  const exp = Number(url.searchParams.get('e')) || 0;
  const fresh = exp > Date.now() / 1000;
  if (!isSlug(slug) || !fresh || !sameKey(key, mediaKey(slug, exp)) || !/^[\w.-]{1,120}$/.test(name)) throw new UserError('not_found', 'Topilmadi');
  const file = path.join(mediaDirOf(slug), name);
  if (!fs.existsSync(file)) throw new UserError('not_found', 'Topilmadi');
  res.statusCode = 200;
  res.setHeader('Content-Type', IMG[path.extname(name).slice(1)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  fs.createReadStream(file).pipe(res);
}

export async function appHandler(req, res, name) {
  if (!BOT_TOKEN()) return send(res, 503, { ok: false, error: 'no_bot', message: 'Bot sozlanmagan' });
  if (req.method === 'GET' && name === 'dmedia') {
    try {
      return draftMedia(new URL(req.url, 'http://localhost'), res);
    } catch (err) {
      return send(res, 404, { ok: false, error: 'not_found', message: err.message });
    }
  }
  if (req.method === 'GET' && name === 'draft') {
    try {
      return send(res, 200, { ok: true, ...draftPreview(new URL(req.url, 'http://localhost'), String(req.headers['x-telegram-init-data'] || '')) });
    } catch (err) {
      return send(res, err.code === 'unauthorized' ? 401 : 404, { ok: false, error: err.code || 'not_found', message: err.message });
    }
  }
  const auth = verifyInitData(String(req.headers['x-telegram-init-data'] || ''));
  if (!auth) return send(res, 401, { ok: false, error: 'unauthorized', message: 'Iltimos, taklifnomani Telegram bot orqali oching' });
  const { user } = auth;
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && name === 'me') {
      return send(res, 200, {
        ok: true,
        user: { id: user.id, name: user.first_name || '' },
        sites: sitesOf(user.id).map(summary).sort((a, b) => (a.date < b.date ? 1 : -1)),
        price: PRICE() - percentOff(PRICE(), readSale()?.percent || 0), // ilovada faqat to'y taklifnomalari
        videoPrice: VIDEO_PRICE(),
        domain: siteDomain(),
        templates: APP_TEMPLATES,
        music: MUSIC_LIBRARY.map((t) => ({ id: t.id, title: t.title, file: t.file })),
        maxDrafts: MAX_DRAFTS,
      });
    }
    if (req.method === 'GET' && name === 'site') {
      const s = ownSite(user, url.searchParams.get('slug') || '');
      return send(res, 200, { ok: true, slug: s.slug, config: s.config, status: s.meta.status, url: s.meta.status === STATUS.paid ? siteUrlOf(s.slug) : '', video: s.meta.video?.status || '' });
    }
    if (req.method === 'POST' && name === 'save') return send(res, 200, { ok: true, ...(await save(user, await readJson(req))) });
    if (req.method === 'POST' && name === 'pay') return send(res, 200, { ok: true, ...pay(user, await readJson(req)) });
    if (req.method === 'POST' && name === 'video') return send(res, 200, { ok: true, ...orderVideo(user, await readJson(req)) });
    if (req.method === 'POST' && name === 'upload') return send(res, 200, { ok: true, ...upload(user, await readJson(req, MAX_UPLOAD * 1.4)) });
    if (req.method === 'POST' && name === 'unmedia') return send(res, 200, { ok: true, ...unmedia(user, await readJson(req)) });
    if (req.method === 'GET' && name === 'media') return sendMedia(user, url, res);
    if (req.method === 'POST' && name === 'remove') return send(res, 200, { ok: true, ...remove(user, await readJson(req)) });
    return send(res, 404, { ok: false, error: 'not_found' });
  } catch (err) {
    if (err instanceof UserError) return send(res, 422, { ok: false, error: err.code, message: err.message });
    console.error('Mini App xatosi:', err);
    return send(res, 500, { ok: false, error: 'server_error', message: 'Serverda xato — birozdan keyin urinib ko‘ring' });
  }
}
