// Dizaynlar ro'yxati (bitta joyda) va ularni botda ko'rsatish: bitta rasmli karta, ◀️ ▶️ bilan shu xabarning o'zida
// varaqlanadi. «👀 Namunalar» da ham, taklifnoma yaratishda dizayn tanlashda ham (bot-wizard.js) shu karta ishlaydi.
// Yangi dizayn qo'shish: DEMOS ga qator (Yangi yil shablonlari o'zi qo'shiladi: src/lib/newyear.js, ready: true),
// keyin rasmini yasash: node server/demo-shots.js <id>. Rasmi yo'q dizayn matn va havola bilan chiqadi.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tg, tgUpload, siteDomain, nyOpen, NY_PRICE, PRICE, fmtSum } from './telegram.js';
import { DATA_DIR, saleLine } from './data.js';
import { NY_TEMPLATES } from '../src/lib/newyear.js';

const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo-shots');
export const shotFile = (id) => path.join(SHOTS, `${id}.jpg`);

const NY = 'yangiyil';
/** id — shablon, slug — namuna sayti (subdomen), group — botdagi bo'lim */
export const DEMOS = [
  // Varaqlanadigan kartalar shu tartibda: boshida eng zo'r uchtasi
  { id: 'saroy', group: 'toy', title: '👑 Saroy (zarhal zal)', slug: 'demo-saroy', about: 'Zarhal eshik ochiladi, qandilli zalda ismlar oltin ramkada chiqadi.' },
  { id: 'chimildiq', group: 'toy', title: '🎀 Chimildiq (atlas parda)', slug: 'demo-chimildiq', about: 'Atlas parda barmoq bilan ochiladi, ismlar atlas iplaridan to‘qiladi.' },
  { id: 'osmon', group: 'toy', title: '🌌 To‘y kechasining osmoni', slug: 'demo-osmon', about: 'To‘y kechasidagi haqiqiy yulduzli osmon, ismlar yulduzlardan yoziladi.' },
  { id: 'volume5', group: 'toy', title: '💃 Our Story (raqsdagi juftlik)', slug: 'demo-volume5', about: 'Konvert ochiladi, fonarlar ostida raqsga tushayotgan juftlik chiqadi.' },
  { id: 'volume3', group: 'toy', title: '🌿 Yashil bog‘', slug: 'demo-volume3', about: 'Akvarel oq gullar, yorug‘ va nafis.' },
  { id: 'volume4', group: 'toy', title: '🌸 Pushti bog‘', slug: 'demo-volume4', about: 'Pushti gullar, mayin va romantik.' },
  { id: 'volume2', group: 'toy', title: '🕊 Klassik (oq-oltin)', slug: 'demo', about: 'Oq konvert, qizil muhr bosiladi va taklifnoma ochiladi.' },
  { id: 'suzani', group: 'toy', title: '🪡 Suzani', slug: 'demo-suzani', about: 'O‘zbek suzanisi ko‘z oldingizda tikiladi; milliy uslub.' },
  { id: 'bulut', group: 'toy', title: '✈️ Bulutlar ustida', slug: 'demo-bulut', about: 'Samolyot chiptasi ko‘rinishidagi taklifnoma.' },
  { id: 'kitob', group: 'toy', title: '📖 3D sehrli kitob', slug: 'demo-kitob', about: 'Varaqlanadigan 3D kitob, har sahifada yangi sahna.' },
  { id: 'yz', group: 'toy', title: '🎬 Kino uslubida', slug: 'demo-yz', about: 'Qora-tilla ranglar, katta suratlar, kino afishasi kabi.' },
  { id: 'klassik', group: 'tk', title: '🎩 Tug‘ilgan kun: klassik bazm', slug: 'demo-klassik', about: 'Mehmonlarni bazmga chaqirish uchun: sana, dastur, manzil.' },
  { id: 'tort', group: 'tk', title: '🎂 Tug‘ilgan kun: sehrli tort', slug: 'demo-tort', about: 'Suratli tabrik: tortdagi shamlar puflab o‘chiriladi.' },
  { id: 'yulduz', group: 'tk', title: '✨ Tug‘ilgan kun: yulduzlardan', slug: 'demo-yulduz', about: 'Qizga tabrik: surati minglab yulduzlardan yig‘iladi.' },
  { id: 'sevgi', group: 'tk', title: '💌 Tug‘ilgan kun: sevgi kundaligi', slug: 'demo-sevgi', about: 'Sevgilingizga: birgalikdagi suratlar, xotiralar va tilaklar.' },
  ...NY_TEMPLATES.filter((t) => t.ready).map((t) => ({ id: t.id, group: NY, title: `${t.emoji} Yangi yil: ${t.title}`, slug: t.demo, about: `${t.about[0].toUpperCase()}${t.about.slice(1)}.` })),
];
const GROUPS = [
  [NY, '🎄 Yangi yil tabriklari'],
  ['toy', '💍 To‘y taklifnomalari'],
  ['tk', '🎂 Tug‘ilgan kun'],
];
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export const demoUrl = (d) => (siteDomain() ? `https://${d.slug}.${siteDomain()}` : 'https://t.me');
export const findDemo = (id) => DEMOS.find((d) => d.id === id) || null;

const openGroups = (userId) => GROUPS.filter(([g]) => (g !== NY || nyOpen(userId)) && DEMOS.some((d) => d.group === g));
const groupButtons = (groups) => groups.map(([g, title]) => [{ text: `${title} (${DEMOS.filter((d) => d.group === g).length})`, callback_data: `demos:${g}` }]);
const CREATE = [{ text: '✨ Bepul yaratib ko‘rish', callback_data: 'new:' }];

/* Telegram'ga bir marta yuklangan rasm keyin file_id bilan darhol ketadi (rasm o'zgarsa — qayta yuklanadi) */
const cacheFile = () => path.join(DATA_DIR(), 'demo-photos.json');
let cache = null;
function fileIds() {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile(), 'utf8'));
  } catch {
    cache = {};
  }
  return cache;
}
function remember(key, fileId) {
  fileIds()[key] = fileId;
  try {
    fs.mkdirSync(DATA_DIR(), { recursive: true });
    fs.writeFileSync(`${cacheFile()}.tmp`, JSON.stringify(cache));
    fs.renameSync(`${cacheFile()}.tmp`, cacheFile());
  } catch {
    /* kesh yozilmasa ham rasm ketaveradi */
  }
}

/* ------------------------------------ Varaqlanadigan karta ------------------------------------ */
// Rejim: d — «👀 Namunalar» (tanlansa shu dizaynda yaratish boshlanadi), w — yaratish savoli (tanlansa keyingi savolga o'tadi)
const PICK = { toy: 'template', tk: 'btemplate', [NY]: 'nytemplate' }; // bo'lim → bot-wizard.js dagi savol
const HEAD = {
  toy: '🎨 <b>Dizaynni tanlang</b>',
  tk: '🎂 <b>Tug‘ilgan kun dizaynini tanlang</b>',
  [NY]: '🎄 <b>Yangi yil tabrigi — dizaynni tanlang</b>',
};
const priceLine = (group) => `Avval bepul ko‘rasiz, yoqsa to‘laysiz: <b>${fmtSum(group === NY ? NY_PRICE() : PRICE())}</b>`;

function cardOf(mode, group, i, userId) {
  const list = DEMOS.filter((d) => d.group === group);
  const n = list.length;
  const at = Number.isInteger(i) && i >= 0 && i < n ? i : 0;
  const d = list[at];
  const go = (k) => `g:${mode}:${group}:${(k + n) % n}`;
  const tail = mode === 'd' ? `\n\n${priceLine(group)}${group === 'toy' && saleLine() ? `\n${saleLine().trim()}` : ''}` : group === NY ? `\n\n${priceLine(group)}` : '';
  return {
    d,
    caption: `${HEAD[group]}\n<i>◀️ ▶️ bilan varaqlang</i>\n\n<b>${esc(d.title)}</b>\n${esc(d.about)}${tail}`,
    reply_markup: {
      inline_keyboard: [
        [{ text: '◀️', callback_data: go(at - 1) }, { text: `${at + 1}/${n}`, callback_data: 'noop' }, { text: '▶️', callback_data: go(at + 1) }],
        [{ text: '👀 Jonli ochib ko‘rish', url: demoUrl(d) }],
        [mode === 'w' ? { text: '✅ Shu dizaynni tanlash', callback_data: `wz:${PICK[group]}:${d.id}` } : { text: '✨ Shu dizaynda yaratish', callback_data: `new:${d.id}` }],
        ...(mode === 'd' ? groupButtons(openGroups(userId).filter(([g]) => g !== group)) : []),
      ],
    },
  };
}

/** Kartani yuborish yoki (messageId bo'lsa) shu xabarning o'zida almashtirish */
async function putCard(chatId, { d, caption, reply_markup }, messageId) {
  const method = messageId ? 'editMessageMedia' : 'sendPhoto';
  const body = (photo) =>
    messageId
      ? { chat_id: chatId, message_id: messageId, media: { type: 'photo', media: photo, caption, parse_mode: 'HTML' }, reply_markup }
      : { chat_id: chatId, photo, caption, parse_mode: 'HTML', reply_markup };
  const file = shotFile(d.id);
  const key = `${d.id}:${crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 12)}`;
  const known = fileIds()[key];
  if (known) {
    try {
      return await tg(method, body(known));
    } catch (err) {
      // Faqat file_id yaroqsiz bo'lsa (masalan, bot tokeni almashgan) qayta yuklaymiz
      if (!/file|media/i.test(err.message)) throw err;
    }
  }
  const { photo, ...rest } = body('attach://photo');
  const m = await tgUpload(method, rest, { field: 'photo', path: file, name: `${d.id}.jpg` }, { timeoutMs: 30e3 });
  const id = m?.photo?.at(-1)?.file_id;
  if (id) remember(key, id);
  return m;
}

/** Bo'lim kartasi (yangi xabar); id — qaysi dizayndan boshlansin */
export const sendGallery = (chatId, userId, group, { mode = 'd', id = '' } = {}) =>
  putCard(chatId, cardOf(mode, group, DEMOS.filter((d) => d.group === group).findIndex((d) => d.id === id), userId));

/** ◀️ ▶️ tugmasi: "g:<rejim>:<bo'lim>:<tartib>" */
export async function onGalleryPage(cb) {
  const [, mode, group, i] = String(cb.data).split(':');
  const chatId = cb.message?.chat?.id || cb.from.id;
  if (!PICK[group] || !['d', 'w'].includes(mode)) return;
  if (mode === 'd' && !openGroups(cb.from.id).some(([g]) => g === group)) return demosMenu(chatId, cb.from.id);
  const card = cardOf(mode, group, Number(i), cb.from.id);
  try {
    await putCard(chatId, card, cb.message?.message_id);
  } catch (err) {
    if (/not modified/.test(err.message)) return; // bir tugma ikki marta bosilgan
    if (err.code !== 400) throw err;
    await putCard(chatId, card); // eski xabarni tahrirlab bo'lmadi
  }
}

/** «👀 Namunalar» bosilganda: avval qaysi tadbir */
export function demosMenu(chatId, userId) {
  return tg('sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: '👀 <b>Namunalar</b>\n\nQaysi biri kerak? Tanlang — dizaynlarni rasmi bilan ko‘rsataman:',
    reply_markup: { inline_keyboard: [...groupButtons(openGroups(userId)), CREATE] },
  });
}

/** Bo'lim tanlandi → birinchi karta */
export async function sendDemos(chatId, userId, group, { log = () => {} } = {}) {
  if (!openGroups(userId).some(([g]) => g === group)) return demosMenu(chatId, userId);
  try {
    await sendGallery(chatId, userId, group);
  } catch (err) {
    log(`! namunalar (${chatId}): ${err.message}`);
  }
}
