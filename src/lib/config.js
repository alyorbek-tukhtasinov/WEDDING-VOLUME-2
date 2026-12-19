import { findTrack } from './music.js';
import { TEMPLATES, isBirthday } from './templates.js';
import { isNewYear, validateNewYear, deriveNewYear } from './newyear.js';
import { EVENT_IDS, findEvent } from './events.js';
import { NAME_FONTS } from './fonts.js';

// Konfiguratsiyani tekshirish va undan hosila qiymatlarni hisoblash.
// Bu fayl ham brauzerda, ham build vaqtida (Node) ishlatiladi — DOM ishlatmang.

export const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
];
export const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
export const WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
export const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const TZ_RE = /^[+-](0\d|1[0-4]):[0-5]\d$/;
const MEDIA_RE = /^[\w.\-]+$/;

export function isValidDate(str) {
  const m = DATE_RE.exec(str || '');
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function isUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Xatolar ro'yxatini qaytaradi (bo'sh bo'lsa hammasi joyida). */
export function validateConfig(c, mediaFiles = null) {
  const errors = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  const checkMedia = (name, field) => {
    if (!name) return;
    if (!MEDIA_RE.test(name)) {
      errors.push(`${field}: "${name}" — faqat fayl nomi yozing (lotin harflari, raqam, - _ .), papka yo'lisiz`);
    } else if (mediaFiles && !mediaFiles.includes(name)) {
      errors.push(`${field}: "${name}" fayli media/ papkasida topilmadi`);
    }
  };

  need(c && typeof c === 'object', 'config obyekt emas');
  if (!c || typeof c !== 'object') return errors;

  need(!c.template || TEMPLATES.some((t) => t.id === c.template), `template noma'lum: "${c.template}" (${TEMPLATES.map((t) => t.id).join(', ')})`);
  need(c.demo == null || typeof c.demo === 'boolean', 'demo faqat true yoki false bo\'lishi mumkin');
  need(c.invitedBy == null || ['parents', 'couple'].includes(c.invitedBy), `invitedBy noma'lum: "${c.invitedBy}" (parents, couple)`);
  need(c.autoScroll == null || ['off', 'button', 'auto'].includes(c.autoScroll), `autoScroll noma'lum: "${c.autoScroll}" (off, button, auto)`);
  need(c.autoScrollSpeed == null || (typeof c.autoScrollSpeed === 'number' && c.autoScrollSpeed >= 0.5 && c.autoScrollSpeed <= 3), 'autoScrollSpeed 0.5 dan 3 gacha son bo\'lishi kerak');
  need(!c.nameFont || c.nameFont in NAME_FONTS, `nameFont noma'lum: "${c.nameFont}" (${Object.keys(NAME_FONTS).join(', ')})`);
  need(c.largeText == null || typeof c.largeText === 'boolean', 'largeText faqat true yoki false bo\'lishi mumkin');
  need(c.paused == null || typeof c.paused === 'boolean', 'paused faqat true yoki false bo\'lishi mumkin');
  need(c.watermark == null || typeof c.watermark === 'boolean', 'watermark faqat true yoki false bo\'lishi mumkin');
  need(c.palette == null || ['green', 'pink'].includes(c.palette), `palette noma'lum: "${c.palette}" (green, pink)`);
  need(c.eventType == null || EVENT_IDS.includes(c.eventType), `eventType noma'lum: "${c.eventType}" (${EVENT_IDS.join(', ')})`);
  // Yangi yil tabrigi — o'z qoidalari (src/lib/newyear.js)
  if (isNewYear(c)) {
    need(isValidDate(c.event?.date), `event.date noto'g'ri: "${c.event?.date}" (format: YYYY-MM-DD)`);
    validateNewYear(c, need, checkMedia);
    return errors;
  }
  const bday = isBirthday(c);
  if (bday) {
    validateBirthday(c, need, checkMedia);
  } else {
    // Qiz uzatishda kuyov ismi ko'rsatilmasligi mumkin (couple.showGroom: false) — unda ism shart emas
    const solo = c.couple?.showGroom === false;
    need(c.couple?.showGroom == null || typeof c.couple.showGroom === 'boolean', 'couple.showGroom faqat true yoki false bo\'lishi mumkin');
    // Boshqa marosimda — faqat taklif matni o'zi yozilgan bo'lsa (masalan, kuyovning kelinga shaxsiy taklifi)
    need(!solo || c.eventType === 'qiz-uzatish' || c.texts?.invitation?.trim(), 'Kuyov ismini yashirish faqat qiz uzatish to‘yida (yoki o‘z taklif matni bilan) mumkin');
    need(solo || c.couple?.groom?.trim(), 'couple.groom (kuyov ismi) kiritilmagan');
    need(c.couple?.bride?.trim(), 'couple.bride (kelin ismi) kiritilmagan');
  }
  need(isValidDate(c.event?.date), `event.date noto'g'ri: "${c.event?.date}" (format: YYYY-MM-DD)`);
  // Tug'ilgan kun tabrigida vaqt shart emas (yozilmasa — kun boshidan)
  need((bday && !c.event?.time) || TIME_RE.test(c.event?.time || ''), `event.time noto'g'ri: "${c.event?.time}" (format: HH:MM)`);
  need(!c.event?.timezone || TZ_RE.test(c.event.timezone), `event.timezone noto'g'ri: "${c.event?.timezone}" (masalan: +05:00)`);
  if (!bday) {
    need(c.venue?.name?.trim(), 'venue.name (to\'yxona nomi) kiritilmagan');
    need(c.venue?.address?.trim(), 'venue.address (manzil) kiritilmagan');
  }
  for (const key of ['googleMaps', 'yandexMaps']) {
    const v = c.venue?.[key];
    need(!v || isUrl(v), `venue.${key} to'g'ri havola emas: "${v}"`);
  }
  checkMedia(c.venue?.image, 'venue.image');
  checkMedia(c.venue?.image2, 'venue.image2');
  checkMedia(c.music, 'music');
  checkMedia(c.introVideo, 'introVideo');
  need(!c.introVideo || /\.mp4$/i.test(c.introVideo), 'introVideo: faqat .mp4 fayl bo\'lishi mumkin');
  need(!c.musicTrack || c.musicTrack === 'none' || findTrack(c.musicTrack), `musicTrack: to'plamda "${c.musicTrack}" qo'shig'i yo'q`);
  checkMedia(c.backgroundImage, 'backgroundImage');
  if (c.backgroundOverlay != null) {
    const o = Number(c.backgroundOverlay);
    need(Number.isFinite(o) && o >= 0 && o <= 1, 'backgroundOverlay 0 dan 1 gacha son bo\'lishi kerak (masalan 0.84)');
  }
  need(!c.music || /\.(mp3|m4a|aac|ogg)$/i.test(c.music), 'music: faqat .mp3, .m4a, .aac yoki .ogg fayl bo\'lishi mumkin');
  checkMedia(c.seo?.ogImage, 'seo.ogImage');
  (c.gallery || []).forEach((g, i) => checkMedia(g, `gallery[${i}]`));
  need(!c.galleryStyle || ['grid', 'garland'].includes(c.galleryStyle), `galleryStyle faqat 'grid' yoki 'garland' bo'lishi mumkin: "${c.galleryStyle}"`);

  (c.program || []).forEach((p, i) => {
    need(TIME_RE.test(p?.time || ''), `program[${i}].time noto'g'ri: "${p?.time}"`);
    need(p?.title?.trim(), `program[${i}].title kiritilmagan`);
  });

  if (c.rsvp?.enabled) {
    need(!c.rsvp.deadline || isValidDate(c.rsvp.deadline), `rsvp.deadline noto'g'ri: "${c.rsvp.deadline}"`);
    if (c.rsvp.deadline && isValidDate(c.rsvp.deadline) && isValidDate(c.event?.date)) {
      need(c.rsvp.deadline <= c.event.date, 'rsvp.deadline to\'y sanasidan keyin bo\'lishi mumkin emas');
    }
    const mg = c.rsvp.maxGuests ?? 5;
    need(Number.isInteger(mg) && mg >= 1 && mg <= 20, 'rsvp.maxGuests 1 dan 20 gacha butun son bo\'lishi kerak');
  }

  if (c.giftNote) {
    need(typeof c.giftNote === 'object', 'giftNote obyekt bo\'lishi kerak: { eyebrow, title, text }');
    for (const k of ['eyebrow', 'title', 'text']) {
      const v = c.giftNote?.[k];
      need(v == null || typeof v === 'string', `giftNote.${k} matn bo'lishi kerak`);
    }
  }

  // Ixtiyoriy bo'limlar (volume2): kecha mehmoni va muhim iltimoslar
  if (c.specialGuest != null) {
    need(typeof c.specialGuest === 'object' && typeof c.specialGuest.name === 'string' && c.specialGuest.name.trim(), 'specialGuest.name (mehmon nomi) matn bo\'lishi kerak');
    for (const k of ['eyebrow', 'text']) need(c.specialGuest?.[k] == null || typeof c.specialGuest[k] === 'string', `specialGuest.${k} matn bo'lishi kerak`);
  }
  if (c.notices != null) {
    need(Array.isArray(c.notices?.items), 'notices.items ro\'yxat bo\'lishi kerak: [{ icon, title, text }]');
    (c.notices?.items || []).forEach((it, i) => {
      need(typeof it?.title === 'string' && it.title.trim(), `notices.items[${i}].title kiritilmagan`);
      need(typeof it?.text === 'string' && it.text.trim(), `notices.items[${i}].text kiritilmagan`);
      need(it?.icon == null || ['no-alcohol', 'no-camera', 'heart'].includes(it.icon), `notices.items[${i}].icon: no-alcohol, no-camera yoki heart`);
    });
  }

  // "Volume 5": bo'limlar suratlari (yuklanmasa — shablonning o'z surati)
  if (c.template === 'volume5') {
    const PHOTO_KEYS = ['venue', 'details', 'countdown'];
    for (const [k, v] of Object.entries(c.photos || {})) {
      need(PHOTO_KEYS.includes(k), `photos.${k} — noma'lum bo'lim (${PHOTO_KEYS.join(', ')})`);
      checkMedia(v, `photos.${k}`);
    }
  }

  // "Yusuf & Zulayho" (yz) shabloni maydonlari
  if (c.template === 'yz') {
    const PHOTO_KEYS = ['hero', 'invitation', 'details', 'countdown', 'map', 'gift'];
    for (const [k, v] of Object.entries(c.photos || {})) {
      need(PHOTO_KEYS.includes(k), `photos.${k} — noma'lum bo'lim (${PHOTO_KEYS.join(', ')})`);
      checkMedia(v, `photos.${k}`);
    }
    if (c.giftCard?.number) {
      need(/^\d{16}$/.test(String(c.giftCard.number).replace(/[\s-]/g, '')), `giftCard.number 16 xonali karta raqami bo'lishi kerak: "${c.giftCard.number}"`);
    }
    for (const k of ['holder', 'holderRu', 'bank', 'expiry']) {
      need(c.giftCard?.[k] == null || typeof c.giftCard[k] === 'string', `giftCard.${k} matn bo'lishi kerak`);
    }
    for (const lang of ['uz', 'ru']) {
      for (const [k, v] of Object.entries(c.texts?.[lang] || {})) need(typeof v === 'string', `texts.${lang}.${k} matn bo'lishi kerak`);
    }
    for (const k of ['groom', 'bride', 'venueName', 'address']) {
      need(c.ru?.[k] == null || typeof c.ru[k] === 'string', `ru.${k} matn bo'lishi kerak`);
    }
  }
  // "To'y kechasining osmoni" (osmon): osmon qaysi joydan ko'rsatiladi (yozilmasa — to'yxona xaritasidan)
  if (c.sky != null) {
    need(typeof c.sky === 'object', 'sky obyekt bo\'lishi kerak: { city, lat, lng }');
    const hasLat = c.sky?.lat != null && c.sky.lat !== '';
    const hasLng = c.sky?.lng != null && c.sky.lng !== '';
    need(hasLat === hasLng, 'sky.lat va sky.lng birga yozilishi kerak');
    if (hasLat) need(Number.isFinite(Number(c.sky.lat)) && Math.abs(Number(c.sky.lat)) <= 90, `sky.lat noto'g'ri: "${c.sky.lat}"`);
    if (hasLng) need(Number.isFinite(Number(c.sky.lng)) && Math.abs(Number(c.sky.lng)) <= 180, `sky.lng noto'g'ri: "${c.sky.lng}"`);
    need(c.sky?.city == null || typeof c.sky.city === 'string', 'sky.city matn bo\'lishi kerak');
  }
  // Sahifaga joylanadigan xarita — faqat Google yoki Yandex manzili (boshqa saytni iframe'ga qo'yib bo'lmaydi)
  if (c.venue?.mapEmbed) {
    let ok = false;
    try {
      const u = new URL(c.venue.mapEmbed);
      ok = u.protocol === 'https:' && (/(^|\.)google\.com$/.test(u.hostname) && u.pathname.startsWith('/maps/embed') || /(^|\.)yandex\.(uz|ru|com)$/.test(u.hostname) && u.pathname.startsWith('/map-widget/'));
    } catch {
      ok = false;
    }
    need(ok, `venue.mapEmbed faqat Google (maps/embed) yoki Yandex (map-widget) manzili bo'lishi mumkin`);
  }

  (c.contacts || []).forEach((ct, i) => {
    need(ct?.name?.trim(), `contacts[${i}].name kiritilmagan`);
    need(/^\+?\d[\d\s()-]{6,}$/.test(ct?.phone || ''), `contacts[${i}].phone noto'g'ri: "${ct?.phone}"`);
  });

  (c.dressCode?.colors || []).forEach((col, i) => {
    need(/^#[0-9a-f]{3,8}$/i.test(col), `dressCode.colors[${i}] rang kodi noto'g'ri: "${col}"`);
  });
  for (const [k, v] of Object.entries(c.theme || {})) {
    need(['navy', 'gold', 'cream', 'wine'].includes(k), `theme.${k} — noma'lum kalit (navy, gold, cream, wine)`);
    need(/^#[0-9a-f]{3,8}$/i.test(v), `theme.${k} rang kodi noto'g'ri: "${v}" (masalan: #0b2545)`);
  }

  return errors;
}

// Tug'ilgan kun shablonlari (tort, sevgi): kelin-kuyov va to'yxona o'rniga
//   person: { name, birthDate?, age? }, from?, venue? (bo'lsa — bazmga taklif), memories[], wishes[], gift
function validateBirthday(c, need, checkMedia) {
  const p = c.person;
  need(p && typeof p === 'object', 'person (tug‘ilgan kun egasi) kiritilmagan: { "name": "Madina" }');
  need(typeof p?.name === 'string' && p.name.trim() && p.name.trim().length <= 40, 'person.name (ism) kiritilmagan yoki juda uzun (40 belgigacha)');
  need(p?.birthDate == null || p.birthDate === '' || isValidDate(p.birthDate), `person.birthDate noto'g'ri: "${p?.birthDate}" (format: YYYY-MM-DD)`);
  if (isValidDate(p?.birthDate) && isValidDate(c.event?.date)) need(p.birthDate < c.event.date, 'person.birthDate bayram sanasidan oldin bo‘lishi kerak');
  need(p?.age == null || (Number.isInteger(p.age) && p.age >= 1 && p.age <= 120), 'person.age 1 dan 120 gacha butun son bo‘lishi kerak');
  need(c.from == null || typeof c.from === 'string', 'from (kimdan) matn bo‘lishi kerak');
  need(c.voice == null || ['sen', 'siz'].includes(c.voice), `voice noma'lum: "${c.voice}" (sen, siz)`);
  need(c.together == null || c.together === '' || isValidDate(c.together), `together (tanishgan kun) noto'g'ri: "${c.together}" (format: YYYY-MM-DD)`);
  if (c.venue != null) {
    need(typeof c.venue === 'object', 'venue obyekt bo‘lishi kerak: { name, address, googleMaps, yandexMaps }');
    const any = ['name', 'address', 'googleMaps', 'yandexMaps'].some((k) => c.venue?.[k]);
    need(!any || c.venue?.name?.trim(), 'venue.name (bazm joyi nomi) kiritilmagan');
  }
  const PHOTO_KEYS = { tort: ['hero', 'letter', 'gift', 'finale'], sevgi: ['cover', 'first', 'funny', 'gratitude', 'journey', 'wishes', 'gift'], yulduz: ['portrait'], klassik: ['cover', 'venue'] }[c.template] || [];
  for (const [k, v] of Object.entries(c.photos || {})) {
    need(PHOTO_KEYS.includes(k), `photos.${k} — noma'lum bo'lim (${PHOTO_KEYS.join(', ')})`);
    checkMedia(v, `photos.${k}`);
  }
  need(c.memories == null || Array.isArray(c.memories), 'memories ro‘yxat bo‘lishi kerak: [{ photo, title, text, year }]');
  (Array.isArray(c.memories) ? c.memories : []).forEach((m, i) => {
    need(m && typeof m === 'object', `memories[${i}] obyekt bo'lishi kerak`);
    checkMedia(m?.photo, `memories[${i}].photo`);
    for (const k of ['title', 'text', 'year']) need(m?.[k] == null || typeof m[k] === 'string', `memories[${i}].${k} matn bo'lishi kerak`);
  });
  need(c.wishes == null || (Array.isArray(c.wishes) && c.wishes.every((w) => typeof w === 'string' && w.trim())), 'wishes — matnlar ro‘yxati bo‘lishi kerak');
  need(!Array.isArray(c.wishes) || c.wishes.length <= 12, 'wishes — ko‘pi bilan 12 ta tilak');
  if (c.gift != null) {
    need(typeof c.gift === 'object', 'gift obyekt bo‘lishi kerak: { title, text, card, holder, bank, link }');
    for (const k of ['title', 'text', 'holder', 'bank', 'linkLabel']) need(c.gift?.[k] == null || typeof c.gift[k] === 'string', `gift.${k} matn bo'lishi kerak`);
    if (c.gift?.card) need(/^\d{16}$/.test(String(c.gift.card).replace(/[\s-]/g, '')), `gift.card 16 xonali karta raqami bo'lishi kerak: "${c.gift.card}"`);
    need(!c.gift?.link || isUrl(c.gift.link), `gift.link to'g'ri havola emas: "${c.gift?.link}"`);
  }
  for (const [k, v] of Object.entries(c.texts || {})) need(typeof v === 'string', `texts.${k} matn bo'lishi kerak`);
}

/** Tug'ilgan kun egasining yoshi: person.age yoki tug'ilgan sana va bayram kunidan. */
export function ageOf(c) {
  if (Number.isInteger(c.person?.age)) return c.person.age;
  if (!isValidDate(c.person?.birthDate) || !isValidDate(c.event?.date)) return null;
  const [by, bm, bd] = c.person.birthDate.split('-').map(Number);
  const [y, m, d] = c.event.date.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

function initialsOf(name) {
  return (name || '').trim().charAt(0).toUpperCase();
}

const dayNum = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};
const fromDayNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

/**
 * Admin sahifasidan o'zgartirilgan sozlamalarni config ustiga qo'yadi:
 *   date/time — to'y sanasi va vaqti (javob muddati ham shuncha kunga suriladi)
 *   music     — to'plamdagi qo'shiq id si yoki 'none' (musiqasiz)
 */
export function applyOverrides(c, s) {
  if (!s || typeof s !== 'object') return c;
  let out = c;

  if (s.music === 'none') {
    out = { ...out, music: '', musicUrl: '' };
  } else if (s.music) {
    const track = findTrack(s.music);
    if (track) out = { ...out, musicUrl: track.file };
  }

  const date = isValidDate(s.date) ? s.date : c.event.date;
  const time = TIME_RE.test(s.time || '') ? s.time : c.event.time;
  if (date !== c.event.date || time !== c.event.time) {
    let rsvp = c.rsvp;
    if (rsvp?.deadline && isValidDate(rsvp.deadline) && date !== c.event.date) {
      rsvp = { ...rsvp, deadline: fromDayNum(dayNum(rsvp.deadline) + dayNum(date) - dayNum(c.event.date)) };
    }
    // originalDate — mehmonning brauzerdagi javobi sana o'zgarganda yo'qolmasligi uchun
    out = { ...out, event: { ...c.event, date, time, originalDate: c.event.date }, rsvp };
    // Boshlanish vaqti o'zgarsa, to'y dasturi ham shuncha suriladi (panel tahriridagidek)
    if (time !== c.event.time && Array.isArray(c.program)) out.program = shiftTimes(c.program, c.event.time, time);
  }
  return out;
}

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fromMin = (m) => {
  const v = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};
/** Dastur bandlarini vaqt farqiga surish (yarim tundan o'tsa — keyingi kun soati). */
export function shiftTimes(program, from, to) {
  if (!TIME_RE.test(from || '') || !TIME_RE.test(to || '')) return program;
  const delta = toMin(to) - toMin(from);
  return program.map((p) => (p && TIME_RE.test(p.time || '') ? { ...p, time: fromMin(toMin(p.time) + delta) } : p));
}

// Boshqaruv panelidagi jonli ko'rinish yuklangan (hali saqlanmagan) rasmlarni shu ilgak orqali ko'rsatadi
export const mediaUrl = (name) => {
  if (!name) return '';
  const hook = globalThis.__TAKLIFNOMA_MEDIA__;
  return typeof hook === 'function' ? hook(name) : `/media/${name}`;
};

/**
 * Fon musiqasi manzili. Ustunlik tartibi: admin sahifasidagi tanlov (musicUrl, '' — musiqasiz)
 * → config'dagi to'plam qo'shig'i (musicTrack) → mijozning o'z fayli (music).
 */
export function musicUrlOf(c) {
  if (c.musicUrl !== undefined) return c.musicUrl;
  if (c.musicTrack === 'none') return '';
  const track = c.musicTrack ? findTrack(c.musicTrack) : null;
  return track ? track.file : mediaUrl(c.music);
}

/** Konfiguratsiyadan sahifa uchun kerakli barcha qiymatlarni hisoblaydi. */
export function deriveConfig(c) {
  const [y, m, d] = c.event.date.split('-').map(Number);
  const tz = c.event.timezone || '+05:00';
  const start = new Date(`${c.event.date}T${c.event.time || '00:00'}:00${tz}`);
  const durationH = Number(c.event.durationHours) > 0 ? Number(c.event.durationHours) : 5;
  const end = new Date(start.getTime() + durationH * 3600e3);
  // Hafta kuni UTC bo'yicha hisoblanadi — foydalanuvchi vaqt zonasi ta'sir qilmaydi.
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  if (isNewYear(c)) return deriveNewYear(c, { y, m, d, start, end, weekday, tz, MONTHS, WEEKDAYS });
  if (isBirthday(c)) return deriveBirthday(c, { y, m, d, start, end, weekday, tz });

  // Kuyov ismi yashirilgan (qiz uzatish): hamma joyda faqat kelin ismi
  const solo = c.couple.showGroom === false;
  const groom = solo ? '' : (c.couple.groom || '').trim();
  const bride = c.couple.bride.trim();
  const names = solo ? bride : `${groom} & ${bride}`;
  const dateText = `${y}-yil ${d}-${MONTHS[m - 1]}`;
  const title = c.seo?.title?.trim() || `${names} — Taklifnoma`;
  // Nikoh to'yidan boshqa marosimlar uchun tavsif o'sha marosim nomi bilan (eski saytlarda matn o'zgarmaydi)
  const ev = c.eventType && c.eventType !== 'nikoh' && c.eventType !== 'nikoh-kunduzgi' ? findEvent(c.eventType) : null;
  const description =
    c.seo?.description?.trim() ||
    (ev
      ? `${ev.uz.heroCaption}: ${solo ? bride : `${groom} va ${bride}`}. ${dateText}, soat ${c.event.time} da ${c.venue.name.trim()}da sizni kutamiz.`
      : `${groom} va ${bride}ning to‘y taklifnomasi. ${dateText}, soat ${c.event.time} da ${c.venue.name.trim()}da sizni kutamiz.`);

  const rsvpOpen = !!c.rsvp?.enabled;
  let rsvpClosesAt = null;
  if (rsvpOpen && c.rsvp.deadline) {
    // Muddat kuni oxirigacha (mahalliy vaqt bo'yicha) ochiq
    rsvpClosesAt = new Date(`${c.rsvp.deadline}T23:59:59${tz}`);
  }

  return {
    groom,
    bride,
    names,
    solo,
    initials: c.couple.initials?.trim() || (solo ? initialsOf(bride) : `${initialsOf(groom)}&${initialsOf(bride)}`),
    start,
    end,
    year: y,
    month: m,
    day: d,
    weekday,
    weekdayName: WEEKDAYS[weekday],
    monthName: MONTHS[m - 1],
    dateText,
    title,
    description,
    rsvpOpen,
    rsvpClosesAt,
    maxGuests: c.rsvp?.maxGuests ?? 5,
  };
}

function deriveBirthday(c, { y, m, d, start, end, weekday, tz }) {
  const name = c.person.name.trim();
  const age = ageOf(c);
  const dateText = `${y}-yil ${d}-${MONTHS[m - 1]}`;
  const party = !!c.venue?.name?.trim();
  const title = c.seo?.title?.trim() || `${name} — tug‘ilgan kun${age ? ` · ${age} yosh` : ''}`;
  const description =
    c.seo?.description?.trim() ||
    (party
      ? `${name}ning tug‘ilgan kuni${age ? ` (${age} yosh)` : ''}. ${dateText}${c.event.time ? `, soat ${c.event.time} da` : ''} ${c.venue.name.trim()}da sizni kutamiz.`
      : `${name}, tug‘ilgan kuningiz muborak! 🎂 Siz uchun maxsus tayyorlangan tabrik.`);
  const rsvpOpen = party && !!c.rsvp?.enabled;
  return {
    birthday: true,
    party,
    age,
    groom: '',
    bride: name,
    name,
    names: name,
    solo: true,
    initials: initialsOf(name),
    start,
    end,
    year: y,
    month: m,
    day: d,
    weekday,
    weekdayName: WEEKDAYS[weekday],
    monthName: MONTHS[m - 1],
    dateText,
    title,
    description,
    rsvpOpen,
    rsvpClosesAt: rsvpOpen && c.rsvp.deadline ? new Date(`${c.rsvp.deadline}T23:59:59${tz}`) : null,
    maxGuests: c.rsvp?.maxGuests ?? 5,
  };
}
