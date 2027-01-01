// Video qo'llanma: admin videoni botga yuboradi va tasdiqlaydi — mijozga birinchi /start dan keyin o'zi yuboriladi,
// keyingi safar /start va «Yordam» da tugma bo'lib turadi (har /start da bir xil video takrorlanmasin).
// Faylning o'zi serverga olinmaydi, faqat Telegram'dagi file_id saqlanadi (hajm chegarasi yo'q).
// <DATA_DIR>/guide.json — { video: { fileId, duration }, pending: {…} }; guide-seen.json — { [userId]: fileId }
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './data.js';
import { tg, isAdmin, adminIds } from './telegram.js';
import { track } from './funnel.js';

const file = () => path.join(DATA_DIR(), 'guide.json');
const seenFile = () => path.join(DATA_DIR(), 'guide-seen.json');
const read = (f = file()) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return {};
  }
};
function write(g, f = file()) {
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  fs.writeFileSync(`${f}.tmp`, JSON.stringify(g));
  fs.renameSync(`${f}.tmp`, f);
}
const say = (chatId, text, rows) =>
  tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...(rows ? { reply_markup: { inline_keyboard: rows } } : {}) });
const CREATE = [{ text: '✨ Bepul yaratib ko‘rish', callback_data: 'new:' }];

/** Tugma qatori: video qo'yilmagan bo'lsa — bo'sh (mijoz ishlamaydigan tugma ko'rmaydi) */
export function guideRow() {
  const v = read().video;
  if (!v) return [];
  const min = Math.round((v.duration || 0) / 60);
  return [[{ text: `🎬 Video qo‘llanma${min ? ` (${min} daqiqa)` : ''}`, callback_data: 'gd:see' }]];
}

const sendVideo = (chatId, v, caption, rows) =>
  tg('sendVideo', { chat_id: chatId, video: v.fileId, caption, parse_mode: 'HTML', supports_streaming: true, reply_markup: { inline_keyboard: rows } });

/** /start dan keyin: shu videoni hali ko'rmagan mijozga o'zi yuboriladi */
export async function autoGuide(chatId) {
  const v = read().video;
  if (!v || read(seenFile())[chatId] === v.fileId) return;
  await show(chatId, { auto: true });
}
/** Mijozga video hali o'zi yuborilmaganmi (shunda /start da tugmasi ortiqcha) */
export const guideDue = (chatId) => {
  const v = read().video;
  return Boolean(v) && read(seenFile())[chatId] !== v.fileId;
};

async function show(chatId, { auto = false } = {}) {
  const v = read().video;
  if (!v) return say(chatId, 'Taklifnoma yaratish uchun tugmani bosing 👇', [CREATE]);
  track(chatId, 'guide', auto ? { auto: 1 } : {});
  try {
    await sendVideo(chatId, v, '🎬 <b>Video qo‘llanma</b>\nTaklifnoma qanday yaratilishini ko‘ring va o‘zingiznikini boshlang 👇', [CREATE]);
    write({ ...read(seenFile()), [chatId]: v.fileId }, seenFile());
  } catch (err) {
    if (!auto) await say(chatId, 'Video hozir ochilmadi. Taklifnomani bemalol boshlayvering, bot har qadamda yordam beradi 👇', [CREATE]);
    for (const id of adminIds()) await say(id, `⚠️ Video qo‘llanma mijozga yuborilmadi: ${String(err.message).replace(/[<>&]/g, '')}\nVideoni shu chatga qaytadan yuboring.`).catch(() => {});
  }
}

/** /qollanma — adminga holati va almashtirish yo'li, mijozga — videoning o'zi */
export async function guideMenu(chatId) {
  if (!isAdmin(chatId)) return show(chatId);
  const on = Boolean(read().video);
  return say(
    chatId,
    `🎬 <b>Video qo‘llanma</b>\n\nHozir: ${on ? 'qo‘yilgan ✅ — mijozga birinchi /start dan keyin o‘zi yuboriladi' : 'qo‘yilmagan, mijozlarga hech narsa yuborilmaydi'}\n\n${on ? 'Almashtirish' : 'Qo‘yish'} uchun videoni shu chatga yuboring (fayl emas, <b>video</b> qilib).`,
    on ? [[{ text: '👀 Ko‘rish', callback_data: 'gd:see' }, { text: '🗑 Olib tashlash', callback_data: 'gd:del' }]] : undefined,
  );
}

/** Admin yuborgan video — darhol mijozlarga chiqmaydi, avval tasdiq so'raladi. true — ishlov berildi */
export async function onAdminGuideVideo(msg) {
  if (/^video\//.test(msg.document?.mime_type || '')) {
    await say(msg.chat.id, '⚠️ Bu <b>fayl</b> bo‘lib keldi, mijozda video bo‘lib ochilmaydi. Qaytadan yuboring: kompyuterda «Compress video» (Videoni siqish) belgisi yoqilgan bo‘lsin, telefonda galereyadan tanlang.');
    return true;
  }
  if (!msg.video) return false;
  const { file_id: fileId, duration, width, height } = msg.video;
  write({ ...read(), pending: { fileId, duration, width, height } });
  await say(msg.chat.id, '🎬 Shu videoni <b>qo‘llanma</b> qilib qo‘yaymi? U mijozga /start dan keyin o‘zi yuboriladi.', [
    [{ text: '✅ Ha, qo‘yilsin', callback_data: 'gd:ok' }, { text: '❌ Yo‘q', callback_data: 'gd:no' }],
  ]);
  return true;
}

/** "gd:…" tugmalari */
export async function onGuideCallback(cb, action) {
  const id = cb.from.id;
  await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
  if (action === 'see') return show(id);
  if (!isAdmin(id)) return;
  const { video, pending } = read();
  if (cb.message) await tg('editMessageReplyMarkup', { chat_id: id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
  if (action === 'ok') {
    if (!pending) return say(id, 'Video topilmadi — qaytadan yuboring.');
    write({ video: pending });
    return say(id, '✅ Video qo‘llanma qo‘yildi. U har bir mijozga birinchi /start dan keyin o‘zi yuboriladi, keyin /start va «Yordam» da tugmasi turadi.\nAlmashtirish yoki olib tashlash: /qollanma', [[{ text: '👀 Mijoz ko‘radigan holatda ochish', callback_data: 'gd:see' }]]);
  }
  if (action === 'no') return write({ ...(video ? { video } : {}) }), say(id, 'Bekor qilindi, hech narsa o‘zgarmadi.');
  if (action === 'del') return write({}), say(id, '🗑 Video qo‘llanma olib tashlandi, mijozlarga endi yuborilmaydi.');
}
