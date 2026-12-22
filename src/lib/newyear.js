// «🎄 Yangi yil tabrigi» — shaxsiy tabrik saytlari (taklifnoma emas): umumiy qoidalar.
// Brauzerda ham (shablonlar), Node'da ham (bot, API, build) ishlatiladi — DOM ishlatmang.
//
// config.json:
//   { kind: 'newyear', template: 'tutun', recipient: { name, relation }, from, message,
//     messageSource: 'bank' | 'custom', bankId?, photos: [fayl], musicTrack: 'ny-…' | 'none',
//     music?: 'music.mp3' (media/ ichida), event: { date: 'YYYY-01-01', timezone: '+05:00' } }

/** Shablonlar. ready: false — botda ko'rinmaydi (tayyor emas yoki o'rniga yangisi chiqqan; avval yaratilgan saytlar ishlayveradi). */
export const NY_TEMPLATES = [
  { id: 'nyosmon', title: 'Yangi yil osmoni', emoji: '🌌', demo: 'demo-nyosmon', ready: true, about: '1-yanvar soat 00:00 dagi haqiqiy osmon: archa yonadi, ism yulduzlardan yoziladi, salyut otiladi; matn, tilak va yulduz shakli «Kimga?» tanloviga mos' },
  { id: 'globus', title: 'Qor globusi', emoji: '🔮', demo: 'demo-globus', ready: true, about: 'kamin yonidagi 3D shisha shar: silkitsa qor yogʻadi, uycha va archa jonlanadi, ism oltin harflarda chiqadi; shar ichi, matn va tilaklar «Kimga?» tanloviga mos' },
  { id: 'sovga', title: 'Sovgʻa qutisi', emoji: '🎁', demo: 'demo-sovga', ready: true, about: 'katta 3D sovgʻa: lentasi yechiladi, quti ochiladi, ism folga sharlardan yoziladi, konfetti sochiladi; ichida yana oltita tilakli quti' },
  { id: 'milliy', title: 'Milliy qish', emoji: '🕌', demo: 'demo-milliy', ready: true, about: 'koshinkor darvoza ortidagi qorli hovli: xurmo daraxti, dasturxon va moviy gumbaz; tilaklar xurmolardan chiqadi — ota-ona va buvi-bobolar uchun ayniqsa mos' },
  { id: 'tutun', title: 'Tutun yozgan ism', emoji: '🏔️', demo: 'demo-tutun', ready: false, about: 'uy chirogʻi yonadi, moʻridan chiqqan tutun osmonda ismni yozadi, tabrik yulduzlar orasida chiqadi' },
  { id: 'qorli', title: 'Qorli kecha', emoji: '❄️', demo: 'demo-qorli', ready: false, about: 'qor yogʻadi, archa chiroqlari birin-ketin yonadi, ism qorga iz boʻlib yoziladi' },
  { id: 'romantik', title: 'Romantik kecha', emoji: '💞', demo: 'demo-romantik', ready: false, about: 'shamlar, yulduzli osmon, suratlar va «Seni sevaman»' },
  { id: 'salyut', title: 'Salyut', emoji: '🎆', demo: 'demo-salyut', ready: false, about: 'salyut uchqunlari ismni osmonga yozadi, 00:00 gacha sanoq' },
];
export const NY_IDS = NY_TEMPLATES.map((t) => t.id);
export const findNyTemplate = (id) => NY_TEMPLATES.find((t) => t.id === id) || null;

/** «Kimga?» — tabriklar banki shu toifalar bo'yicha */
export const RELATIONS = [
  { id: 'sevgilim', label: 'Sevgilimga', tone: 'romantik' },
  { id: 'jufti', label: 'Turmush oʻrtogʻimga', tone: 'iliq va minnatdor' },
  { id: 'onam', label: 'Onamga', tone: 'hurmat, duo, minnatdorlik' },
  { id: 'otam', label: 'Otamga', tone: 'hurmat, duo, minnatdorlik' },
  { id: 'otaona', label: 'Ota-onamga', tone: 'hurmat, duo, minnatdorlik' },
  { id: 'buvibobo', label: 'Buvi-bobomga', tone: 'hurmat, duo, minnatdorlik' },
  { id: 'akauka', label: 'Aka/ukamga', tone: 'samimiy, biroz hazil bilan' },
  { id: 'opasingil', label: 'Opa/singlimga', tone: 'samimiy, biroz hazil bilan' },
  { id: 'qarindosh', label: 'Qarindoshlarga', tone: 'umumiy va iliq' },
  { id: 'dost', label: 'Doʻstimga/Qadrdonimga', tone: 'quvnoq' },
  { id: 'hamkasb', label: 'Hamkasbimga/Rahbarimga', tone: 'rasmiy-samimiy' },
];
export const RELATION_IDS = RELATIONS.map((r) => r.id);
export const findRelation = (id) => RELATIONS.find((r) => r.id === id) || null;

export const NY_LIMITS = { name: 30, from: 40, message: 600, photos: 6 };

/* ------------------------------------ Matn ------------------------------------ */
const LETTER = 'A-Za-zÀ-ÿĀ-žА-яЁёҚқҒғҲҳЎў';
/**
 * O'zbek lotinidagi tutuq belgilari: oʻ/gʻ (U+02BB) va boshqa joydagi tutuq ʼ (U+02BC).
 * Kirishda ' ‘ ’ ` ʻ ʼ — hammasi bir xil qabul qilinadi.
 */
export function uzApostrophes(s) {
  return String(s ?? '')
    .replace(new RegExp(`([OoGg])['‘’\`ʻʼ](?=[${LETTER}]|$|[\\s.,!?;:)\\-])`, 'g'), '$1ʻ')
    .replace(new RegExp(`(?<=[${LETTER}])['‘’\`](?=[${LETTER}])`, 'g'), 'ʼ');
}

/**
 * Foydalanuvchi matnini tozalash: HTML teglar, boshqaruv belgilari va ortiqcha bo'shliqlar olib tashlanadi;
 * emoji va qator bo'linishlari (ko'pi bilan ikkitasi ketma-ket) saqlanadi.
 */
export function cleanText(s, { multiline = false } = {}) {
  let t = String(s ?? '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    // boshqaruv va ko'rinmas yo'nalish belgilari (emoji uchun ZWJ va variation selector qoladi)
    // eslint-disable-next-line no-control-regex -- boshqaruv belgilarini olib tashlash aynan maqsad
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
  t = multiline
    ? t
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
    : t.replace(/\s+/g, ' ');
  return uzApostrophes(t.trim());
}

/** Belgilar soni (emoji bitta belgi sifatida) */
export const charCount = (s) => [...String(s ?? '')].length;

/** Ism: bosh harflar katta, 2–30 belgi, raqam va maxsus belgilarsiz. Noto'g'ri bo'lsa — null. */
export function parseRecipientName(s) {
  const t = cleanText(s);
  if (charCount(t) < 2 || charCount(t) > NY_LIMITS.name || /[0-9@#/\\{}[\]_=+*|~^$%]/.test(t)) return null;
  return t
    .split(' ')
    .map((w) => w.charAt(0).toLocaleUpperCase('uz') + w.slice(1))
    .join(' ');
}

/**
 * Qo'shimchalar (o'zbek tili): -ga/-ka/-qa (k → ka, q → qa), -ning, -ni, -dan.
 * Ism o'zgarmaydi, faqat qo'shimcha qo'shiladi: Malik → Malikka, Tohiq → Tohiqqa, Madina → Madinaga.
 */
export function withSuffix(name, suffix) {
  const n = String(name || '').trim();
  if (!n) return '';
  const last = n.slice(-1).toLowerCase();
  if (suffix === 'ga') return n + (last === 'k' ? 'ka' : last === 'q' ? 'qa' : 'ga');
  return n + suffix;
}

/**
 * Bank matnini to'ldirish. O'rinbosarlar: {ism}, {ismga}, {ismning}, {ismni}, {ismdan}, {kimdan}.
 * {kimdan} bo'sh bo'lsa — o'sha qator olib tashlanadi.
 */
export function fillGreeting(text, { name = '', from = '' } = {}) {
  const map = {
    ism: name,
    ismga: withSuffix(name, 'ga'),
    ismning: withSuffix(name, 'ning'),
    ismni: withSuffix(name, 'ni'),
    ismdan: withSuffix(name, 'dan'),
    kimdan: from,
  };
  return String(text || '')
    .split('\n')
    .filter((line) => !(line.includes('{kimdan}') && !from))
    .join('\n')
    .replace(/\{(ism|ismga|ismning|ismni|ismdan|kimdan)\}/g, (_, k) => map[k])
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Bankdan matn: toifa bo'yicha, avvalgisidan boshqasi (exclude — oldin ko'rsatilganlar) */
export function pickGreeting(bank, relation, { exclude = [], random = Math.random } = {}) {
  const list = (bank?.[relation] || []).filter((g) => g && g.id && g.text);
  if (!list.length) return null;
  const fresh = list.filter((g) => !exclude.includes(g.id));
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(random() * pool.length)];
}

/* ------------------------------------ Config ------------------------------------ */
export const isNewYear = (c) => c?.kind === 'newyear' || NY_IDS.includes(c?.template);

/** Yangi yil sanasi: dekabrda — keyingi yilning 1-yanvari, yanvarda — shu yilniki */
export function newYearDate(now = new Date()) {
  const t = new Date(now.getTime() + 5 * 3600e3); // Toshkent
  const y = t.getUTCMonth() === 0 ? t.getUTCFullYear() : t.getUTCFullYear() + 1;
  return `${y}-01-01`;
}

/** validateConfig() dan chaqiriladi */
export function validateNewYear(c, need, checkMedia) {
  need(NY_IDS.includes(c.template), `template noma'lum: "${c.template}" (${NY_IDS.join(', ')})`);
  const r = c.recipient;
  need(r && typeof r === 'object', 'recipient (kimga) kiritilmagan');
  need(typeof r?.name === 'string' && charCount(r.name.trim()) >= 2 && charCount(r.name.trim()) <= NY_LIMITS.name, `recipient.name (ism) 2–${NY_LIMITS.name} belgi boʻlishi kerak`);
  need(RELATION_IDS.includes(r?.relation), `recipient.relation noma'lum: "${r?.relation}"`);
  need(c.from == null || (typeof c.from === 'string' && charCount(c.from) <= NY_LIMITS.from), `from (kimdan) ${NY_LIMITS.from} belgigacha boʻlishi kerak`);
  need(typeof c.message === 'string' && c.message.trim().length > 0, 'message (tabrik matni) kiritilmagan');
  need(typeof c.message !== 'string' || charCount(c.message) <= 1000, 'message (tabrik matni) juda uzun');
  need(c.messageSource == null || ['bank', 'custom'].includes(c.messageSource), 'messageSource: bank yoki custom');
  need(c.photos == null || (Array.isArray(c.photos) && c.photos.length <= NY_LIMITS.photos), `photos: koʻpi bilan ${NY_LIMITS.photos} ta surat`);
  for (const p of Array.isArray(c.photos) ? c.photos : []) checkMedia(p, 'photos');
  if (c.music) checkMedia(c.music, 'music');
}

export function deriveNewYear(c, { y, m, d, start, end, weekday, tz, MONTHS, WEEKDAYS }) {
  const name = c.recipient.name.trim();
  const tpl = findNyTemplate(c.template);
  const title = c.seo?.title?.trim() || `${name}, Yangi yilingiz bilan! 🎄`;
  const description = c.seo?.description?.trim() || `${withSuffix(name, 'ga')} maxsus Yangi yil tabrigi${c.from ? ` — ${c.from}` : ''}. Ochib koʻring ✨`;
  return {
    newyear: true,
    template: tpl,
    name,
    names: name,
    groom: '',
    bride: name,
    solo: true,
    initials: name.charAt(0),
    start,
    end,
    year: y,
    month: m,
    day: d,
    weekday,
    weekdayName: WEEKDAYS[weekday],
    monthName: MONTHS[m - 1],
    dateText: `${y}-yil ${d}-${MONTHS[m - 1]}`,
    tz,
    title,
    description,
    rsvpOpen: false,
    rsvpClosesAt: null,
  };
}

/** Bot va panel ro'yxatlari uchun: belgi va nom */
export const nyLabel = (c) => `${c?.recipient?.name || ''} — Yangi yil tabrigi`;
