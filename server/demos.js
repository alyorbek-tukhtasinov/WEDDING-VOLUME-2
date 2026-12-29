// «👀 Namunalar»: dizaynlar ro'yxati (bitta joyda) va ularni botda rasm + havola bilan ko'rsatish.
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
  { id: 'volume5', group: 'toy', title: '💃 Our Story (raqsdagi juftlik)', slug: 'demo-volume5', about: 'Konvert ochiladi, fonarlar ostida raqsga tushayotgan juftlik chiqadi.' },
  { id: 'volume3', group: 'toy', title: '🌿 Yashil bog‘', slug: 'demo-volume3', about: 'Akvarel oq gullar, yorug‘ va nafis.' },
  { id: 'volume4', group: 'toy', title: '🌸 Pushti bog‘', slug: 'demo-volume4', about: 'Pushti gullar, mayin va romantik.' },
  { id: 'osmon', group: 'toy', title: '🌌 To‘y kechasining osmoni', slug: 'demo-osmon', about: 'To‘y kechasidagi haqiqiy yulduzli osmon, ismlar yulduzlardan yoziladi.' },
  { id: 'volume2', group: 'toy', title: '🕊 Klassik (oq-oltin)', slug: 'demo', about: 'Oq konvert, qizil muhr bosiladi va taklifnoma ochiladi.' },
  { id: 'suzani', group: 'toy', title: '🪡 Suzani', slug: 'demo-suzani', about: 'O‘zbek suzanisi ko‘z oldingizda tikiladi; milliy uslub.' },
  { id: 'chimildiq', group: 'toy', title: '🎀 Chimildiq (atlas parda)', slug: 'demo-chimildiq', about: 'Atlas parda barmoq bilan ochiladi, ismlar atlas iplaridan to‘qiladi.' },
  { id: 'saroy', group: 'toy', title: '👑 Saroy (zarhal zal)', slug: 'demo-saroy', about: 'Zarhal eshik ochiladi, qandilli zalda ismlar oltin ramkada chiqadi.' },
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

async function sendCard(chatId, d) {
  const url = demoUrl(d);
  const caption = `<b>${esc(d.title)}</b>\n${esc(d.about)}\n\n🔗 ${url.replace(/^https:\/\//, '')}`;
  const extra = {
    chat_id: chatId,
    parse_mode: 'HTML',
    disable_notification: true,
    reply_markup: { inline_keyboard: [[{ text: '👀 Saytni ochish', url }], [{ text: '✨ Shu dizaynda yaratish', callback_data: `new:${d.id}` }]] },
  };
  const file = shotFile(d.id);
  if (!fs.existsSync(file)) return tg('sendMessage', { ...extra, text: caption, disable_web_page_preview: true });
  const key = `${d.id}:${crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 12)}`;
  const known = fileIds()[key];
  if (known) {
    try {
      return await tg('sendPhoto', { ...extra, caption, photo: known });
    } catch (err) {
      // Faqat file_id yaroqsiz bo'lsa (masalan, bot tokeni almashgan) qayta yuklaymiz
      if (err.code !== 400) throw err;
    }
  }
  const m = await tgUpload('sendPhoto', { ...extra, caption }, { field: 'photo', path: file, name: `${d.id}.jpg` });
  const id = m?.photo?.at(-1)?.file_id;
  if (id) remember(key, id);
  return m;
}

/** «👀 Namunalar» bosilganda: avval qaysi tadbir */
export function demosMenu(chatId, userId) {
  return tg('sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: '👀 <b>Namunalar</b>\n\nQaysi biri kerak? Tanlang — har bir dizaynning rasmi va havolasini yuboraman:',
    reply_markup: { inline_keyboard: [...groupButtons(openGroups(userId)), CREATE] },
  });
}

const sending = new Set(); // tugma ikki marta bosilsa, ro'yxat takror ketmasin
/** Bo'limdagi har dizayn — alohida rasm, ostida havola va "shu dizaynda yaratish" */
export async function sendDemos(chatId, userId, group, { log = () => {} } = {}) {
  const groups = openGroups(userId);
  if (!groups.some(([g]) => g === group)) return demosMenu(chatId, userId);
  if (sending.has(chatId)) return;
  sending.add(chatId);
  try {
    for (const d of DEMOS.filter((x) => x.group === group)) {
      try {
        await sendCard(chatId, d);
      } catch (err) {
        if (err.code === 403) return; // bot bloklangan
        log(`! namuna yuborilmadi (${chatId}, ${d.id}): ${err.message}`);
        if (err.retryAfter) {
          await new Promise((r) => setTimeout(r, Math.min(err.retryAfter, 30) * 1000));
          await sendCard(chatId, d).catch(() => {});
        }
      }
    }
    await tg('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `☝️ Yoqqan dizayn ostidagi <b>«✨ Shu dizaynda yaratish»</b> tugmasini bosing. Avval bepul ko‘rasiz, yoqsa to‘laysiz: <b>${fmtSum(group === NY ? NY_PRICE() : PRICE())}</b>.${group === 'toy' ? `\n\n${saleLine()}` : ''}`,
      reply_markup: { inline_keyboard: groupButtons(groups.filter(([g]) => g !== group)) },
    });
  } catch (err) {
    log(`! namunalar (${chatId}): ${err.message}`);
  } finally {
    sending.delete(chatId);
  }
}
