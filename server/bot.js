// Telegram bot (@taklifim): mijoz o'z taklifnomasini Mini App'da yaratadi, karta orqali to'laydi, chek yuboradi;
// admin bir tugma bilan tasdiqlaydi → sayt yig'iladi va mijozga havola yuboriladi.
//
// Alohida xizmat: taklifnoma-bot.service (node server/bot.js). Telegram'ga o'zi ulanadi (long polling) —
// webhook/nginx sozlamasi kerak emas. API bilan DATA_DIR orqali gaplashadi (server/data.js navbati).
//
// Muhit o'zgaruvchilari (/etc/taklifnoma/env): BOT_TOKEN, ADMIN_TG_IDS, PAY_CARD, PAY_CARD_HOLDER, PRICE,
// SUPPORT_CONTACT, (ixtiyoriy) PAY_NOTE, BOT_APP_URL, DRAFT_DAYS, MAIN_CHANNEL, REVIEWS_CHANNEL.
//
// Reklama havolalari: t.me/<bot>?start=<manba> — masalan ?start=ig_volume2 (manba + dizayn). Manba /admin'da
// statistikada ko'rinadi; oxiri shablon nomi bo'lsa (…_volume2), mijozga darhol shu dizayn ko'rsatiladi.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tg, tgUpload, tgDownload, BOT_TOKEN, adminIds, isAdmin, appUrl, siteUrlOf, siteDomain, PRICE, VIDEO_PRICE, NY_PRICE, nyOpen, fmtSum, fmtWhen } from './telegram.js';
import { isNewYear, NY_TEMPLATES, findNyTemplate } from '../src/lib/newyear.js';
import { listNyTracks, addNyTrack, removeNyTrack, NY_AUDIO } from './ny-music.js';
import { DATA_DIR, ensureDirs, listSites, readSite, writeSite, updateMeta, removeSite, takeQueue, sitesOf, STATUS, enqueue, recordLead, readLeads, touchLead, promoAmount, promoOf, ownPromo, sealedPromo, saleLine, channelDiscount } from './data.js';
import { DEMOS, findDemo, demoUrl, demosMenu, sendDemos, onGalleryPage } from './demos.js';
import { startWizard, onWizardCallback, onWizardMessage, cancelWizard, showSummary } from './bot-wizard.js';
import { validateConfig } from '../src/lib/config.js';
import { channelMenu, onChannelCallback, maybeAutoDraft, setBotName } from './channel.js';
import { setupCrm, onCrmCallback, onCrmAdminMessage, runFollowups, sweepExpired } from './bot-crm.js';
import { requestContext } from '../api/_lib/context.js';
import { storeConfigured, storeReady, getFinance, setFinance, listEntries } from '../api/_lib/store.js';
import { findEvent } from '../src/lib/events.js';
import { track, buildFunnel, funnelText, splitText } from './funnel.js';
import { MONTHS } from '../src/lib/config.js';
import { isOurPage } from './address.js';
import { guideRow, guideDue, autoGuide, guideMenu, onAdminGuideVideo, onGuideCallback } from './guide.js';
import { autoPay, acceptNotice, settle, readPayments, notifyBot } from './payments.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = (k, d = '') => (process.env[k] || d).trim();
const SITES_DIR = () => path.resolve(env('SITES_DIR', path.join(ROOT, 'sites')));
const STATE_FILE = () => path.join(DATA_DIR(), 'bot-state.json');
const DRAFT_DAYS = () => Number(env('DRAFT_DAYS', '10')) || 10;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

/* ------------------------------------ Matnlar ------------------------------------ */
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const prettyDate = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? `${d}-${MONTHS[m - 1]} ${y}` : '';
};
const namesOf = (c) =>
  isNewYear(c)
    ? `${c.recipient?.name || ''} — Yangi yil tabrigi`
    : c.person?.name ? `${c.person.name} — tug‘ilgan kun` : c.couple?.showGroom === false || !c.couple?.groom ? c.couple?.bride || '' : `${c.couple.groom} & ${c.couple.bride}`;
/** Ro'yxatlar uchun belgi va tur nomi */
const kindOf = (c) => (isNewYear(c) ? { icon: '🎄', title: 'Yangi yil tabrigi' } : c.person ? { icon: '🎂', title: 'Tug‘ilgan kun' } : findEvent(c.eventType));
const STATUS_TEXT = {
  draft: '📝 Tayyorlanmoqda',
  awaiting: '💳 To‘lov kutilmoqda',
  receipt: '🧾 Chek tekshirilmoqda',
  paid: '✅ Faol',
  rejected: '⚠️ Chek tasdiqlanmadi',
};

const VIDEO_TEXT = {
  'with-site': 'sayt bilan birga buyurtma qilingan',
  awaiting: 'to‘lov kutilmoqda',
  receipt: 'chek tekshirilmoqda',
  paid: 'navbatda',
  rendering: 'tayyorlanmoqda ⏳',
  done: 'tayyor ✅',
  failed: 'tayyorlashda muammo — admin tekshiryapti',
  rejected: 'chek tasdiqlanmadi',
};

// Telegram kanallar: asosiy va otzivlar (bot ikkalasida ham admin bo'lishi kerak — otzivlarni o'zi joylaydi)
const MAIN_CHANNEL = () => env('MAIN_CHANNEL', '@Taklifim_rasmiy');
const REVIEWS_CHANNEL = () => env('REVIEWS_CHANNEL', '@taklifimuzotziv');
const channelUrl = (c) => `https://t.me/${String(c).replace(/^@/, '')}`;
let BOT_USERNAME = '';

const BTN = {
  create: '✨ Taklifnoma yaratish',
  ny: '🎄 Yangi yil tabrigi',
  mine: '📂 Mening taklifnomalarim',
  demos: '👀 Namunalar',
  help: '💬 Yordam',
};
const mainKeyboard = (uid) => ({
  // Taklifnoma oddiy suhbat orqali yaratiladi (Mini App mijozlarga tushunarsiz edi) — server/bot-wizard.js
  // «🎄 Yangi yil tabrigi» — mavsumda (nyOpen) birinchi qatorda
  keyboard: [...(uid && nyOpen(uid) ? [[{ text: BTN.ny }]] : []), [{ text: BTN.create }], [{ text: BTN.mine }, { text: BTN.demos }], [{ text: BTN.help }]],
  resize_keyboard: true,
  is_persistent: true,
});

const isNyDemo = (id) => NY_TEMPLATES.some((t) => t.id === id);

/* ------------------------------------ Holat ------------------------------------ */
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
  } catch {
    return { offset: 0, lastCleanup: 0 };
  }
}
function saveState(st) {
  fs.writeFileSync(`${STATE_FILE()}.tmp`, JSON.stringify(st));
  fs.renameSync(`${STATE_FILE()}.tmp`, STATE_FILE());
}

async function send(chatId, text, extra = {}) {
  try {
    return await tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  } catch (err) {
    log(`! xabar yuborilmadi (${chatId}): ${err.message}`);
    return null;
  }
}
const toAdmins = (text, extra) => Promise.all(adminIds().map((id) => send(id, text, extra)));

/* ------------------------------------ Bo'limlar ------------------------------------ */
// "/start ig_volume2" → manba yoziladi; oxiri shablon nomi bo'lsa — o'sha dizayn
function templateOfPayload(p) {
  if (!p) return null;
  const ids = DEMOS.map((d) => d.id);
  return ids.find((id) => p === id || p.endsWith(`_${id}`) || p.endsWith(`-${id}`)) || null;
}

/* ------------------------------------ Majburiy obuna ------------------------------------ */
// O'chirilgan (standart): REQUIRE_SUB=1 qo'yilsa, yangi foydalanuvchi botdan oldin MAIN_CHANNEL ga obuna bo'ladi.
// Mijozlar (taklifnomasi bor) va adminlar tekshirilmaydi; tekshirib bo'lmasa (bot kanalda admin emas) — o'tkaziladi.
// O'rniga — to'lov sahifasida kanalga obuna uchun chegirma (CHANNEL_DISCOUNT, payInstructions).
const REQUIRE_SUB = () => env('REQUIRE_SUB', '0') === '1';
const subOk = new Map(); // userId → shu vaqtgacha obuna deb hisoblanadi (har xabarda Telegram'dan so'ramaslik uchun)
const pendingStart = new Map(); // obunagacha bosilgan /start <manba> — obunadan keyin davom ettiriladi

async function isSubscribed(userId) {
  if ((subOk.get(String(userId)) || 0) > Date.now()) return true;
  try {
    const m = await tg('getChatMember', { chat_id: MAIN_CHANNEL(), user_id: userId });
    const ok = ['member', 'administrator', 'creator'].includes(m?.status) || (m?.status === 'restricted' && m.is_member);
    if (ok) subOk.set(String(userId), Date.now() + 30 * 60e3);
    return ok;
  } catch (err) {
    log(`! obunani tekshirib bo'lmadi (${MAIN_CHANNEL()}): ${err.message}`);
    return true;
  }
}
async function needsSub(user) {
  if (!REQUIRE_SUB() || !user?.id || isAdmin(user.id) || sitesOf(user.id).length) return false;
  return !(await isSubscribed(user.id));
}
async function askSub(chatId) {
  await send(
    chatId,
    `👋 Assalomu alaykum!\n\nBotdan foydalanish uchun avval kanalimizga obuna bo‘ling — u yerda barcha dizaynlar, namunalar va mijozlarimiz fikrlari bor 💌\n\n` +
      `Obuna bo‘lgach, <b>«✅ Obuna bo‘ldim»</b> tugmasini bosing.`,
    { reply_markup: { inline_keyboard: [[{ text: '📢 Kanalga o‘tish', url: channelUrl(MAIN_CHANNEL()) }], [{ text: '✅ Obuna bo‘ldim', callback_data: 'sub:check' }]] } },
  );
}

/** Kanal a'zoligi: true / false; tekshirib bo'lmasa (bot kanalda admin emas) — null */
async function channelMember(userId) {
  try {
    const m = await tg('getChatMember', { chat_id: MAIN_CHANNEL(), user_id: Number(userId) });
    return ['member', 'administrator', 'creator'].includes(m?.status) || (m?.status === 'restricted' && !!m.is_member);
  } catch (err) {
    log(`! a'zolikni tekshirib bo'lmadi (${MAIN_CHANNEL()}): ${err.message}`);
    return null;
  }
}

// Salomlashish ostidagi tugmalar (pastdagi menyu ko'p telefonda yopiq turadi — voronka: 70% yaratishni boshlamagan edi)
const startButtons = (uid) => ({ inline_keyboard: [...(uid && nyOpen(uid) ? [[{ text: `🎄 Yangi yil tabrigi — ${fmtSum(NY_PRICE())}`, callback_data: 'new:ny' }]] : []), [{ text: '✨ Bepul yaratib ko‘rish', callback_data: 'new:' }], ...(guideDue(uid) ? [] : guideRow()), [{ text: BTN.demos, callback_data: 'demos' }]] });

async function start(msg) {
  const payload = String(msg.text || '').split(/\s+/)[1] || '';
  if (recordLead(msg.from.id, payload, msg.from) && payload) log(`➕ yangi mijoz: ${msg.from.id} (${payload})`);
  const name = esc(msg.from?.first_name || '');
  const t0 = templateOfPayload(payload.toLowerCase());
  // Yangi yil dizayni — faqat mavsumda (yopiq bo'lsa oddiy salomlashish)
  const t = t0 && isNyDemo(t0) && !nyOpen(msg.from.id) ? null : t0;
  await send(
    msg.chat.id,
    `Assalomu alaykum${name ? `, ${name}` : ''}! 🌸\n\n` +
      `To‘y yoki tug‘ilgan kun uchun <b>onlayn taklifnoma</b> — musiqa, sana, xarita va mehmonlar javobi bilan chiroyli sayt.\n\n` +
      `✨ Ismlar va sanani yozasiz — <b>2–3 daqiqada</b> taklifnomangizni <b>bepul ko‘rasiz</b>. Yoqsa, to‘laysiz: <b>${fmtSum(PRICE())}</b>.\n${saleLine()}\n` +
      `⭐ Mijozlar fikri: ${REVIEWS_CHANNEL()}\n📢 Kanalimiz: ${MAIN_CHANNEL()}`,
    // Reklamadagi dizayn bilan kelganda — tugma keyingi xabarda (showDesign), bu yerda menyu
    { reply_markup: t ? mainKeyboard(msg.from.id) : startButtons(msg.from.id) },
  );
  await autoGuide(msg.chat.id);
  if (t) await showDesign(msg.chat.id, t);
}

/** Reklamada ko'rgan dizayn: namunani ochish va shu dizaynda bepul yaratish */
async function showDesign(chatId, id) {
  const demo = findDemo(id);
  if (!demo) return;
  const rows = [[{ text: '👀 Namunani ochish', url: demoUrl(demo) }]];
  rows.push([{ text: '✨ Shu dizaynda bepul yaratish', callback_data: `new:${id}` }]);
  if (isNyDemo(id))
    return send(chatId, `🎄 Siz koʻrgan Yangi yil tabrigi: <b>${esc(findNyTemplate(id).title)}</b>\n\nAvval namunani ochib koʻring. Yaqiningizning ismi va tabrikingizni kiritsangiz — oʻz tabrigingizni <b>bepul koʻrasiz</b>, yoqsa toʻlaysiz: <b>${fmtSum(NY_PRICE())}</b>.`, {
      reply_markup: { inline_keyboard: rows },
    });
  await send(chatId, `Siz ko‘rgan dizayn: <b>${esc(demo.title)}</b>\n\nAvval namunani ochib ko‘ring. Ismlar, sana va to‘yxonangizni kiritsangiz — o‘z taklifnomangizni <b>bepul ko‘rib chiqasiz</b>, yoqsa to‘laysiz.`, {
    reply_markup: { inline_keyboard: rows },
  });
}

async function help(msg) {
  const contact = env('SUPPORT_CONTACT');
  await send(
    msg.chat.id,
    `💬 <b>Yordam</b>\n\n` +
      `• Taklifnoma yaratish: «${BTN.create}» tugmasi\n` +
      `• Tayyor taklifnomani o‘zgartirish: «${BTN.mine}» → «✏️ O‘zgartirish» — o‘zgarishlar 1 daqiqada saytda bo‘ladi\n` +
      `• Mehmonlar javoblari: «${BTN.mine}» → «📊 Javoblar»\n\n` +
      (contact ? `Savol bo‘lsa, yozing: ${esc(contact)}` : 'Savol bo‘lsa, shu yerga yozing — javob beramiz.'),
    { reply_markup: mainKeyboard(msg.from?.id) },
  );
  if (guideRow().length) await send(msg.chat.id, 'Taklifnoma qanday yaratilishini videoda ko‘ring 👇', { reply_markup: { inline_keyboard: guideRow() } });
}

function siteButtons(s) {
  const rows = [];
  if (s.meta.status === STATUS.paid) {
    rows.push([{ text: '🌐 Ochish', url: siteUrlOf(s.slug) }, { text: '✏️ O‘zgartirish', callback_data: `wz:menu:${s.slug}` }]);
    // Yangi yil tabrigi: javoblar va video yo'q
    if (isNewYear(s.config)) return { inline_keyboard: rows };
    rows.push([{ text: '📊 Javoblar', callback_data: `rsvp:${s.slug}` }]);
    const v = s.meta.video?.status;
    if (v === 'done') rows.push([{ text: '🎬 Videoni olish', callback_data: `vget:${s.slug}` }]);
    else if (!['paid', 'rendering', 'receipt'].includes(v) && !s.config.paused) rows.push([{ text: `🎬 Instagram uchun video — ${fmtSum(VIDEO_PRICE())}`, callback_data: `vbuy:${s.slug}` }]);
  } else {
    rows.push([{ text: '👀 Ko‘rish / ✏️ Davom ettirish', callback_data: `wz:show:${s.slug}` }]);
    if (s.meta.status !== STATUS.receipt) rows.push([{ text: '💳 To‘lov qilish', callback_data: `pay:${s.slug}` }]);
  }
  return { inline_keyboard: rows };
}

async function mine(msg) {
  const list = sitesOf(msg.from.id).sort((a, b) => (a.meta.createdAt < b.meta.createdAt ? 1 : -1));
  if (!list.length) {
    return send(msg.chat.id, 'Sizda hali taklifnoma yo‘q. Keling, birinchisini yaratamiz! 👇', {
      reply_markup: { inline_keyboard: [[{ text: BTN.create, callback_data: 'new:' }]] },
    });
  }
  for (const s of list) {
    const ev = kindOf(s.config);
    await send(
      msg.chat.id,
      (isNewYear(s.config)
        ? `🎄 <b>${esc(s.config.recipient?.name || '')}</b>\nYangi yil tabrigi\n`
        : `${ev.icon} <b>${esc(namesOf(s.config))}</b>\n${esc(ev.title)} · ${prettyDate(s.config.event?.date)}${s.config.event?.time ? `, ${s.config.event.time}` : ''}\n`) +
        `Holat: ${STATUS_TEXT[s.meta.status] || s.meta.status}${s.config.paused ? ' (to‘xtatilgan)' : ''}` +
        (s.meta.status === STATUS.paid ? `\n🔗 ${siteUrlOf(s.slug)}` : '') +
        (VIDEO_TEXT[s.meta.video?.status] ? `\n🎬 Video: ${VIDEO_TEXT[s.meta.video.status]}` : ''),
      { reply_markup: siteButtons(s) },
    );
  }
}

/* ------------------------------------ To'lov ------------------------------------ */
// Kanalga obuna uchun chegirma (so'm); 0 — o'chirilgan
const CHANNEL_DISCOUNT = () => Math.max(0, Number(env('CHANNEL_DISCOUNT', '5000').replace(/\D/g, '')) || 0);
/** To'lanadigan summa: sayt + (video) − kanal chegirmasi − maxsus chegirma (eslatma/admin) */
const siteTotal = (s) =>
  s.meta.noDiscount
    ? s.meta.price || PRICE()
    : (s.meta.price || PRICE()) + (s.meta.video?.status === 'with-site' ? s.meta.video.price || VIDEO_PRICE() : 0) - channelDiscount(s) - promoAmount(s);

async function payInstructions(chatId, slug) {
  let s = readSite(slug);
  if (!s) return;
  if (s.meta.status === STATUS.paid) return send(chatId, `Bu taklifnoma allaqachon faol ✅\n🔗 ${siteUrlOf(slug)}`);
  track(s.meta.owner?.id || chatId, 'pay', { slug });
  if (s.meta.status !== STATUS.receipt) updateMeta(slug, (m) => ({ ...m, status: STATUS.awaiting, awaitingAt: new Date().toISOString(), payAt: m.payAt || new Date().toISOString() }));
  // Kanalga obuna bo'lsa — chegirma; obunani bekor qilgan bo'lsa — olib tashlanadi (chek yuborilgach o'zgarmaydi)
  let member = null;
  if (!CHANNEL_DISCOUNT()) log(`💳 to'lov sahifasi: ${slug} · kanal chegirmasi o'chirilgan (CHANNEL_DISCOUNT=0)`);
  if (CHANNEL_DISCOUNT() && s.meta.status !== STATUS.receipt && !s.meta.noDiscount && !promoOf(s)?.sale) {
    member = await channelMember(s.meta.owner?.id || chatId);
    log(`💳 to'lov sahifasi: ${slug} · kanal a'zoligi (${MAIN_CHANNEL()}): ${member === null ? 'tekshirib bo‘lmadi' : member ? 'a’zo' : 'a’zo emas'}`);
    if (member === true && !s.meta.discount) updateMeta(slug, (m) => ({ ...m, discount: { amount: CHANNEL_DISCOUNT(), reason: 'kanal', at: new Date().toISOString() } }));
    if (member === false && s.meta.discount?.reason === 'kanal') updateMeta(slug, (m) => ({ ...m, discount: undefined }));
    s = readSite(slug);
  }
  // Maxsus chegirma muddati ichida to'lov sahifasi ochilsa — keyin ham amal qiladi (mijoz kechroq to'lasa ham)
  if (!s.meta.noDiscount && ownPromo(s.meta) && !s.meta.promo.locked && s.meta.status !== STATUS.receipt) {
    updateMeta(slug, (m) => ({ ...m, promo: { ...m.promo, locked: true } }));
    s = readSite(slug);
  }
  const special = s.meta.noDiscount ? null : promoOf(s);
  const promo = special?.amount || 0;
  const card = env('PAY_CARD');
  const holder = env('PAY_CARD_HOLDER');
  const note = env('PAY_NOTE');
  const price = s.meta.price || PRICE();
  const withVideo = s.meta.video?.status === 'with-site';
  const disc = s.meta.noDiscount ? 0 : channelDiscount(s);
  const total = siteTotal(s);
  const offer = member === false && !disc;
  await send(
    chatId,
    `💳 <b>To‘lov</b> — ${esc(namesOf(s.config))}\n\n` +
      (withVideo || disc || promo ? `Taklifnoma: ${fmtSum(price)}\n` : '') +
      (withVideo ? `🎬 Instagram video: ${fmtSum(s.meta.video.price || VIDEO_PRICE())}\n` : '') +
      (disc ? `📢 Kanalimizga obuna bo‘lganingiz uchun chegirma: <b>−${fmtSum(disc)}</b> 🎁\n` : '') +
      (promo ? `🎁 ${special.sale ? `Aksiya −${special.percent}% (${fmtWhen(Date.parse(special.until))} gacha)` : 'Maxsus chegirma'}: <b>−${fmtSum(promo)}</b>\n` : '') +
      `Summa: <b>${fmtSum(total)}</b>\n` +
      (offer
        ? `\n🎁 <b>${fmtSum(CHANNEL_DISCOUNT())} chegirma oling!</b> ${esc(MAIN_CHANNEL())} kanalimizga obuna bo‘ling — summa <b>${fmtSum(total - CHANNEL_DISCOUNT())}</b> bo‘ladi. ` +
          `Obuna bo‘lgach, «✅ Obuna bo‘ldim» tugmasini bosing.\n`
        : '') +
      (card ? `Karta: <code>${esc(card)}</code>\n` : '') +
      (holder ? `Egasi: ${esc(holder)}\n` : '') +
      (note ? `\n${esc(note)}\n` : '') +
      `\nTo‘lov qilganingizdan keyin <b>chek rasmini (skrinshot) shu chatga yuboring</b> 📸\n` +
      `Tasdiqlangach, saytingiz havolasi darhol shu yerga keladi.`,
    {
      reply_markup: offer
        ? { inline_keyboard: [[{ text: '📢 Kanalga obuna bo‘lish', url: channelUrl(MAIN_CHANNEL()) }], [{ text: `✅ Obuna bo‘ldim — ${fmtSum(CHANNEL_DISCOUNT())} chegirma`, callback_data: `paysub:${slug}` }]] }
        : mainKeyboard(chatId),
    },
  );
}

/** Instagram video (to'langan saytga alohida xizmat) — to'lov ko'rsatmasi */
async function videoPayInstructions(chatId, slug) {
  const s = readSite(slug);
  if (!s || s.meta.status !== STATUS.paid) return;
  const v = s.meta.video || {};
  if (['paid', 'rendering'].includes(v.status)) return send(chatId, '🎬 Videongiz tayyorlanmoqda — tayyor bo‘lishi bilan shu yerga yuboramiz.');
  if (v.status === 'done') return sendVideoTo(chatId, slug);
  updateMeta(slug, (m) => ({ ...m, video: { ...(m.video || {}), status: 'awaiting', price: m.video?.price || VIDEO_PRICE(), orderedAt: m.video?.orderedAt || new Date().toISOString(), awaitingAt: new Date().toISOString(), payAt: m.video?.payAt || new Date().toISOString() } }));
  const card = env('PAY_CARD');
  const holder = env('PAY_CARD_HOLDER');
  await send(
    chatId,
    `🎬 <b>Instagram uchun video</b> — ${esc(namesOf(s.config))}\n\n` +
      `Saytingiz musiqa bilan boshidan oxirigacha o‘zi aylanadigan video (1080×1920, Reels/Stories uchun tayyor).\n\n` +
      `Summa: <b>${fmtSum(VIDEO_PRICE())}</b>\n` +
      (card ? `Karta: <code>${esc(card)}</code>\n` : '') +
      (holder ? `Egasi: ${esc(holder)}\n` : '') +
      `\nTo‘lov qilib, <b>chek rasmini shu chatga yuboring</b> 📸 — tasdiqlangach video 10–20 daqiqada tayyor bo‘ladi.`,
    { reply_markup: mainKeyboard(chatId) },
  );
}

async function onReceipt(msg) {
  const userId = msg.from.id;
  // Kutilayotgan to'lovlar: sayt yoki video — eng oxirgi so'ralgani
  const waiting = [];
  for (const s of sitesOf(userId)) {
    if ([STATUS.awaiting, STATUS.rejected, STATUS.receipt].includes(s.meta.status)) waiting.push({ s, kind: 'site', at: s.meta.awaitingAt || s.meta.updatedAt });
    if (['awaiting', 'rejected', 'receipt'].includes(s.meta.video?.status) && s.meta.status === STATUS.paid) waiting.push({ s, kind: 'video', at: s.meta.video.awaitingAt || s.meta.video.orderedAt });
  }
  waiting.sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!waiting.length) {
    const auto = sitesOf(userId).some((s) => [s.meta, s.meta.video].some((x) => x?.approvedBy === 'auto' && Date.now() - Date.parse(x.paidAt) < 86400e3));
    if (auto) return send(msg.chat.id, '✅ To‘lovingiz allaqachon avtomatik tasdiqlangan — chek kerak emas. Rahmat!', { reply_markup: mainKeyboard(userId) });
    return send(msg.chat.id, 'Hozir to‘lov kutilayotgan taklifnoma yo‘q. Avval taklifnomani yarating va «💳 To‘lov qilish»ni bosing 🙂', { reply_markup: mainKeyboard(userId) });
  }
  let { s, kind } = waiting[0];
  const photo = msg.photo?.at(-1)?.file_id;
  const doc = msg.document?.file_id;
  const receipt = { fileId: photo || doc, kind: photo ? 'photo' : 'document', at: new Date().toISOString(), messageId: msg.message_id };
  if (kind === 'video') return onVideoReceipt(msg, s, receipt);
  const promo = sealedPromo(s);
  s = updateAndRead(s.slug, (m) => ({ ...m, status: STATUS.receipt, receipt, promo }));
  track(userId, 'receipt', { slug: s.slug });
  await send(msg.chat.id, '🧾 Chek qabul qilindi! Tekshirib, tez orada tasdiqlaymiz. Odatda bu bir necha daqiqa oladi ⏳', { reply_markup: mainKeyboard(userId) });

  const ev = kindOf(s.config);
  const owner = s.meta.owner || {};
  const caption =
    `🧾 <b>Yangi to‘lov cheki</b>\n\n` +
    `${ev.icon} ${esc(namesOf(s.config))} — ${esc(ev.title)}\n` +
    `📅 ${prettyDate(s.config.event?.date)} · ${esc(s.config.venue?.name || '')}\n` +
    `💰 ${fmtSum(siteTotal(s))}` +
    (s.meta.video?.status === 'with-site' ? ' (sayt + 🎬 video)' : '') +
    (channelDiscount(s) ? `\n📢 Kanalga obuna bo‘lgani uchun <b>${fmtSum(channelDiscount(s))}</b> chegirma berilgan` : '') +
    (promoAmount(s) ? `\n🎁 Maxsus chegirma <b>${fmtSum(promoAmount(s))}</b> berilgan` : '') +
    (channelDiscount(s) || promoAmount(s) ? ` (to‘liq narx: ${fmtSum(siteTotal(s) + channelDiscount(s) + promoAmount(s))})` : '') +
    `\n👤 ${esc(owner.name || '')}${owner.username ? ` (@${esc(owner.username)})` : ''} · ID <code>${owner.id}</code>\n` +
    `🔗 ${s.slug}.${siteDomain()}`;
  const keyboard = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `ok:${s.slug}` }, { text: '❌ Rad etish', callback_data: `no:${s.slug}` }]] };
  for (const id of adminIds()) {
    try {
      if (receipt.kind === 'photo') await tg('sendPhoto', { chat_id: id, photo: receipt.fileId, caption, parse_mode: 'HTML', reply_markup: keyboard });
      else await tg('sendDocument', { chat_id: id, document: receipt.fileId, caption, parse_mode: 'HTML', reply_markup: keyboard });
    } catch (err) {
      log(`! adminga chek yuborilmadi (${id}): ${err.message}`);
    }
  }
  await autoApprove(); // pul chekdan oldin tushgan bo'lishi mumkin
}

async function onVideoReceipt(msg, s, receipt) {
  updateMeta(s.slug, (m) => ({ ...m, video: { ...m.video, status: 'receipt', receipt } }));
  await send(msg.chat.id, '🧾 Video uchun chek qabul qilindi! Tasdiqlangach, video tayyorlanadi ⏳', { reply_markup: mainKeyboard(msg.from.id) });
  const owner = s.meta.owner || {};
  const caption =
    `🧾 <b>🎬 Video uchun chek</b>\n\n${esc(namesOf(s.config))}\n💰 ${fmtSum(s.meta.video?.price || VIDEO_PRICE())}\n` +
    `👤 ${esc(owner.name || '')}${owner.username ? ` (@${esc(owner.username)})` : ''} · ID <code>${owner.id}</code>\n🔗 ${siteUrlOf(s.slug)}`;
  const keyboard = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `vok:${s.slug}` }, { text: '❌ Rad etish', callback_data: `vno:${s.slug}` }]] };
  for (const id of adminIds()) {
    try {
      if (receipt.kind === 'photo') await tg('sendPhoto', { chat_id: id, photo: receipt.fileId, caption, parse_mode: 'HTML', reply_markup: keyboard });
      else await tg('sendDocument', { chat_id: id, document: receipt.fileId, caption, parse_mode: 'HTML', reply_markup: keyboard });
    } catch (err) {
      log(`! adminga video cheki yuborilmadi (${id}): ${err.message}`);
    }
  }
  await autoApprove();
}

/** Video to'lovini tasdiqlash: by — admin ID'si yoki 'auto' (pul tushgani haqidagi xabar) */
async function approveVideo(slug, by) {
  const { meta } = updateAndRead(slug, (m) => ({ ...m, video: { ...m.video, status: 'paid', paidAt: new Date().toISOString(), approvedBy: by } }));
  await recordFinance(slug, (meta.price || PRICE()) + (meta.video.price || VIDEO_PRICE()), '+ video');
  enqueue({ type: 'video', slug, notify: true });
  await send(meta.owner.id, '✅ To‘lov tasdiqlandi! 🎬 Videongiz tayyorlanmoqda — odatda 10–20 daqiqa. Tayyor bo‘lishi bilan shu yerga yuboramiz.');
}
const updateAndRead = (slug, fn) => {
  updateMeta(slug, fn);
  return readSite(slug);
};

async function onVideoDecision(cb, ok, slug) {
  const s = readSite(slug);
  const answer = (text, alert = false) => tg('answerCallbackQuery', { callback_query_id: cb.id, text, show_alert: alert }).catch(() => {});
  if (!s) return answer('Sayt topilmadi', true);
  const caption = `${cb.message?.caption || cb.message?.text || ''}\n\n${ok ? '✅ Tasdiqlandi' : '❌ Rad etildi'} — ${esc(cb.from.first_name || 'admin')}`;
  const mark = () =>
    (cb.message?.caption != null
      ? tg('editMessageCaption', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, caption, parse_mode: 'HTML' })
      : tg('editMessageText', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, text: caption, parse_mode: 'HTML' })
    ).catch(() => {});
  if (ok) {
    if (['paid', 'rendering', 'done'].includes(s.meta.video?.status)) return answer('Allaqachon tasdiqlangan');
    await approveVideo(slug, cb.from.id);
    await mark();
    await answer('Tasdiqlandi — video tayyorlanmoqda');
  } else {
    if (s.meta.video?.approvedBy === 'auto') return answer('Pul kartaga tushgan — avtomatik tasdiqlangan', true);
    updateMeta(slug, (m) => ({ ...m, video: { ...m.video, status: 'rejected' } }));
    await mark();
    await answer('Rad etildi');
    await send(s.meta.owner.id, '⚠️ Video uchun chekni tasdiqlay olmadik. Summa va kartani tekshirib, <b>to‘g‘ri chekni qayta yuboring</b>.');
  }
}

async function recordFinance(slug, amount, noteExtra = '') {
  if (!storeConfigured()) return;
  try {
    await requestContext.run({ slug: 'boshqaruv', adminPassword: '' }, async () => {
      const cur = (await getFinance())?.items || {};
      const note = cur[slug]?.note || 'Telegram bot';
      const items = { ...cur, [slug]: { ...(cur[slug] || {}), amount, paid: true, note: noteExtra && !note.includes(noteExtra) ? `${note} ${noteExtra}` : note } };
      await setFinance({ items, updatedAt: new Date().toISOString() });
    });
  } catch (err) {
    log(`! daromad yozilmadi: ${err.message}`);
  }
}

/** Sayt to'lovini tasdiqlash: by — admin ID'si yoki 'auto' (pul tushgani haqidagi xabar) */
async function approveSite(slug, by) {
  const s = readSite(slug);
  const withVideo = s.meta.video?.status === 'with-site';
  const paidAt = new Date().toISOString();
  updateMeta(slug, (m) => ({ ...m, status: STATUS.paid, paidAt, paidAmount: siteTotal(s), approvedBy: by, promo: sealedPromo(s), ...(withVideo ? { video: { ...m.video, status: 'paid', paidAt } } : {}) }));
  await recordFinance(slug, siteTotal(s), [withVideo ? '+ video' : '', channelDiscount(s) ? `(kanal chegirmasi −${channelDiscount(s)})` : '', promoAmount(s) ? `(maxsus chegirma −${promoAmount(s)})` : ''].filter(Boolean).join(' '));
  enqueue({ type: 'build', slug, reason: 'paid', notify: true });
  track(s.meta.owner?.id, 'paid', { slug });
  await send(s.meta.owner.id, '✅ To‘lovingiz tasdiqlandi! Saytingiz tayyorlanmoqda — 1–2 daqiqada havolani yuboramiz 🎉');
}

/* ------------------------------------ Avtomatik tasdiqlash ------------------------------------ */
const RESULT_TEXT = {
  income: '➕ pul tushdi',
  expense: '↗️ chiqim',
  unknown: '⚠️ matn tushunarsiz',
  card: '💳 boshqa karta',
  duplicate: '♻️ takroriy xabar',
};

/** Tushumga bog'lanadigan buyurtmalar: chek yuborganlar va so'nggi sutkada qo'lda tasdiqlanganlar (server/payments.js) */
function payOrders() {
  const out = [];
  const add = (slug, kind, amount, m) => {
    const paid = m.status !== STATUS.receipt;
    const ref = m.receipt?.at || m.paidAt;
    if (paid && !(Date.now() - Date.parse(m.paidAt) < 86400e3)) return;
    if (ref) out.push({ key: `${slug}:${kind}`, amount, openedAt: Date.parse(m.payAt || m.awaitingAt || ref), receiptAt: Date.parse(ref), paid });
  };
  for (const s of listSites()) {
    const v = s.meta.video;
    // Tasdiqlangach "sayt bilan birga" video holati o'zgaradi va siteTotal uni qo'shmaydi — to'langan summa alohida saqlanadi
    if ([STATUS.receipt, STATUS.paid].includes(s.meta.status)) add(s.slug, 'site', (s.meta.status === STATUS.paid && s.meta.paidAmount) || siteTotal(s), s.meta);
    if (v?.payAt && ['receipt', 'paid', 'rendering', 'done', 'failed'].includes(v.status)) add(s.slug, 'video', v.price || VIDEO_PRICE(), v);
  }
  return out;
}

/** Yangi tushum, yangi chek yoki admin qaroridan keyin: puli tushgan cheklar tasdiqlanadi */
async function autoApprove() {
  if (!autoPay()) return;
  const { approve, unclear } = settle(payOrders());
  const order = (key) => {
    const [slug, kind] = key.split(':');
    return { slug, kind, s: readSite(slug) };
  };
  for (const { slug, kind, s } of approve.map(order)) {
    const amount = kind === 'video' ? s.meta.video.price || VIDEO_PRICE() : siteTotal(s);
    log(`⚡️ avtomatik tasdiqlandi: ${slug} (${kind}) ${amount}`);
    if (kind === 'video') await approveVideo(slug, 'auto');
    else await approveSite(slug, 'auto');
    const o = s.meta.owner || {};
    await toAdmins(`⚡️ <b>Avtomatik tasdiqlandi</b>${kind === 'video' ? ' (🎬 video)' : ''}\n\n${esc(namesOf(s.config))}\n💰 ${fmtSum(amount)}\n👤 ${esc(o.name || '')} · ID <code>${o.id}</code>`);
  }
  for (const u of unclear) {
    await toAdmins(`❔ Kartaga <b>${fmtSum(u.amount)}</b> dan ${u.count} ta to‘lov tushdi, chek esa ${u.keys.length} ta. Kim to‘laganini cheklardan tekshiring:`, {
      reply_markup: {
        inline_keyboard: u.keys.slice(0, 10).map(order).map(({ slug, kind, s }) => [
          { text: `✅ ${kind === 'video' ? '🎬 ' : ''}${namesOf(s.config)} · ${s.meta.owner?.name || ''}`.slice(0, 60), callback_data: `${kind === 'video' ? 'vok' : 'ok'}:${slug}` },
          { text: '❌', callback_data: `${kind === 'video' ? 'vno' : 'no'}:${slug}` },
        ]),
      },
    });
  }
}

/** Kartadagi harakat haqidagi xabar (humocardbot yoki SMS) */
async function onPayment(notice) {
  const p = acceptNotice(notice);
  log(`💰 to'lov xabari (${notice.source}): ${p.amount} → ${p.result}`);
  if (p.result === 'income') await autoApprove();
  return p;
}

// Bot admin akkauntiga ulangan bo'lsa (Telegram → Sozlamalar → Chat Automation), humocardbot xabarlari o'zi keladi.
// Botni istalgan odam o'z akkauntiga ulay oladi — faqat ADMIN_TG_IDS dagilarniki hisobga olinadi.
const connections = new Map(); // ulanish ID → egasi admin va ulanish faolmi
const trusted = (c) => !!c?.is_enabled && isAdmin(c.user?.id);
async function onBusinessConnection(c) {
  connections.set(c.id, trusted(c));
  if (isAdmin(c.user?.id)) await send(c.user.id, c.is_enabled ? `🔗 Bot akkauntingizga ulandi. @${esc(notifyBot())} xabarlari kelsa — /tolovlar da ko‘rinadi.` : '🔌 Bot akkauntingizdan uzildi.');
}
async function onBusinessMessage(msg) {
  const id = msg.business_connection_id;
  if (!msg.from?.is_bot || String(msg.from.username || '').toLowerCase() !== notifyBot()) return;
  if (!connections.has(id)) connections.set(id, trusted(await tg('getBusinessConnection', { business_connection_id: id })));
  if (connections.get(id)) await onPayment({ source: 'bot', text: msg.text || msg.caption || '', sentAt: msg.date * 1000 });
}

/** Admin humocardbot xabarini botga "forward" qilsa (manbani Telegram o'zi tasdiqlaydi) — xuddi o'zi kelgandek qabul qilinadi */
const isForwardedNotice = (msg) => isAdmin(msg.from.id) && String(msg.forward_origin?.sender_user?.username || '').toLowerCase() === notifyBot();
async function onForwardedNotice(msg) {
  const p = await onPayment({ source: 'forward', text: msg.text || msg.caption || '', sentAt: msg.forward_origin.date * 1000 });
  await send(msg.chat.id, `Xabardan o‘qildi:\n💰 ${p.amount ? fmtSum(p.amount) : 'summa topilmadi'}${p.card ? ` · karta *${p.card}` : ''}\nNatija: ${RESULT_TEXT[p.result]}${autoPay() ? '' : '\n\n<i>Avtomatik tasdiqlash hozir o‘chiq (AUTOPAY=1 emas).</i>'}`);
}

/** /tolovlar — oxirgi to'lov xabarlari va ular bo'yicha qaror (faqat admin) */
async function paymentsReport(chatId) {
  const when = (at) => new Date(at + 5 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
  const rows = readPayments().slice(-10).reverse().map((p) => `<b>${p.amount ? fmtSum(p.amount) : '?'}</b> · ${when(p.at)} · ${esc(p.source)}\n${RESULT_TEXT[p.result]}${p.order ? ` → ${esc(p.order.split(':')[0])}` : ''}${p.result === 'unknown' ? `\n<i>${esc(p.text)}</i>` : ''}`);
  await send(chatId, `💰 <b>Oxirgi to‘lov xabarlari</b>\nAvtomatik tasdiqlash: ${autoPay() ? '✅ yoqilgan' : '⏸ o‘chiq'}\n\n${rows.join('\n\n') || 'Hali xabar kelmagan.'}`);
}

async function onAdminDecision(cb, ok, slug) {
  const s = readSite(slug);
  const who = esc(cb.from.first_name || 'admin');
  const mark = async (line) => {
    const caption = `${cb.message?.caption || cb.message?.text || ''}\n\n${line}`;
    try {
      if (cb.message?.caption != null) await tg('editMessageCaption', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, caption, parse_mode: 'HTML' });
      else await tg('editMessageText', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, text: caption, parse_mode: 'HTML' });
    } catch {
      /* xabar o'zgarmagan bo'lishi mumkin */
    }
  };
  if (!s) {
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Sayt topilmadi (o‘chirilgan bo‘lishi mumkin)', show_alert: true });
    return;
  }
  if (ok) {
    if (s.meta.status === STATUS.paid) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Allaqachon tasdiqlangan' });
      return;
    }
    await approveSite(slug, cb.from.id);
    await mark(`✅ Tasdiqlandi — ${who}`);
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Tasdiqlandi — sayt yig‘ilmoqda' });
  } else {
    if (s.meta.approvedBy === 'auto') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Pul kartaga tushgan — avtomatik tasdiqlangan', show_alert: true });
      return;
    }
    updateMeta(slug, (m) => ({ ...m, status: STATUS.rejected, rejectedAt: new Date().toISOString() }));
    track(s.meta.owner?.id, 'rejected', { slug });
    await mark(`❌ Rad etildi — ${who}`);
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Rad etildi' });
    const contact = env('SUPPORT_CONTACT');
    await send(
      s.meta.owner.id,
      '⚠️ Afsuski, chekni tasdiqlay olmadik. Iltimos, to‘lov summasi va kartani tekshirib, <b>to‘g‘ri chekni qayta yuboring</b>.' +
        (contact ? `\nSavol bo‘lsa: ${esc(contact)}` : ''),
    );
  }
}

/* ------------------------------------ Javoblar (RSVP) ------------------------------------ */
async function rsvpSummary(chatId, slug, userId) {
  const s = readSite(slug);
  if (!s || (String(s.meta.owner?.id) !== String(userId) && !isAdmin(userId))) return send(chatId, 'Sayt topilmadi');
  if (!storeConfigured()) return send(chatId, 'Javoblar bazasi ulanmagan.');
  const entries = await requestContext.run({ slug, adminPassword: '' }, async () => (storeReady() ? listEntries() : [])).catch(() => []);
  const yes = entries.filter((e) => e.attending === 'yes');
  const no = entries.filter((e) => e.attending === 'no');
  const guests = yes.reduce((n, e) => n + (e.guests || 1), 0);
  const wishes = entries.filter((e) => e.message?.trim()).slice(-8).reverse();
  await send(
    chatId,
    `📊 <b>${esc(namesOf(s.config))}</b> — mehmonlar javoblari\n\n` +
      `✅ Keladi: <b>${yes.length}</b> ta javob (${guests} kishi)\n` +
      `❌ Kela olmaydi: <b>${no.length}</b>\n` +
      (yes.length ? `\n<b>Keladiganlar:</b>\n${yes.slice(-30).map((e) => `• ${esc(e.name)}${e.guests > 1 ? ` (+${e.guests - 1})` : ''}`).join('\n')}\n` : '') +
      (wishes.length ? `\n💌 <b>Oxirgi tilaklar:</b>\n${wishes.map((e) => `— <i>${esc(e.message.slice(0, 200))}</i> (${esc(e.name)})`).join('\n')}` : ''),
  );
}

/* ------------------------------------ Yig'ish navbati ------------------------------------ */
function runBuild(slug) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'build-one.js'), slug], {
      cwd: ROOT,
      env: { ...process.env, SITE_DOMAIN: siteDomain(), NODE_OPTIONS: '--max-old-space-size=512' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => p.kill('SIGKILL'), 240e3);
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, out: out.trim().slice(-1500) });
    });
  });
}

/** Ishlab turgan versiyadagi sites/<nom> → yig'ilgan bot sayti (yangi sayt darhol ochilishi uchun). */
function linkLive(slug) {
  const link = path.join(SITES_DIR(), slug);
  try {
    if (fs.existsSync(path.join(link, 'index.html'))) return;
    fs.rmSync(link, { recursive: true, force: true });
    fs.symlinkSync(path.join(DATA_DIR(), 'built', slug), link);
    // HTTPS sertifikati yangi manzilga ham olinsin (deploy taymeri web.sh ni darhol ishga tushiradi)
    const trigger = env('DEPLOY_TRIGGER');
    if (trigger) fs.writeFileSync(trigger, `${Date.now()}\n`);
  } catch (err) {
    log(`! sites/${slug} ulanmadi: ${err.message}`);
  }
}

/**
 * Sayt HTTPS'da haqiqatan ochilguncha kutish (sertifikat 1–3 daqiqa, deploy ketayotgan bo'lsa ko'proq) —
 * ko'pi bilan ~12 daqiqa. Har urinishda havola qayta tekshiriladi: shu payt deploy yangi versiyaga
 * o'tgan bo'lsa, sayt yangi versiya papkasiga qayta ulanadi (aks holda nginx 404 beradi).
 */
async function waitLive(url, slug) {
  if (env('BOT_SKIP_WAIT') === '1') return true; // sinovlar uchun
  for (let i = 0; i < 48; i++) {
    if (slug) linkLive(slug);
    try {
      // Shunchaki "ochildi" yetmaydi: manzilda boshqa (eski demo) sayt turgan bo'lishi mumkin
      if (await isOurPage(url, path.join(SITES_DIR(), slug, 'index.html'))) return true;
    } catch {
      /* hali tayyor emas */
    }
    await new Promise((r) => setTimeout(r, 15e3));
  }
  return false;
}

/** To'langan bot saytlari joriy versiyada ulanganmi — deploy'dan keyin tushib qolganlari qayta ulanadi (har daqiqada). */
function relinkAll(st) {
  if (Date.now() - (st.lastRelink || 0) < 60e3) return;
  st.lastRelink = Date.now();
  for (const s of listSites()) {
    if (s.meta.status !== STATUS.paid) continue;
    if (!fs.existsSync(path.join(DATA_DIR(), 'built', s.slug, 'index.html'))) continue;
    if (fs.existsSync(path.join(SITES_DIR(), s.slug, 'index.html'))) continue;
    linkLive(s.slug);
    log(`↺ ${s.slug} joriy versiyaga qayta ulandi`);
  }
}

let busy = false;
const pending = [];
async function processQueue() {
  for (const evt of takeQueue()) {
    // To'lov xabari sayt yig'ilishini (4 daqiqagacha) kutib turmaydi
    if (evt.type === 'payment') onPayment(evt).catch((err) => log(`! to'lov xabari: ${err.message}`));
    else pending.push(evt);
  }
  if (busy) return;
  busy = true;
  try {
    while (pending.length) {
      const evt = pending.shift();
      try {
        if (evt.type === 'pay') await payInstructions(evt.chatId, evt.slug);
        else if (evt.type === 'videopay') await videoPayInstructions(evt.chatId, evt.slug);
        else if (evt.type === 'videosend') await sendVideoTo(evt.chatId, evt.slug);
        else if (evt.type === 'video') queueVideo(evt);
        else if (evt.type === 'build') await handleBuild(evt);
        else if (evt.type === 'notify' && evt.chatId) await send(evt.chatId, evt.text);
      } catch (err) {
        log(`! navbat (${evt.type} ${evt.slug || ''}): ${err.message}`);
      }
    }
  } finally {
    busy = false;
  }
}

async function handleBuild(evt) {
  // Bir sayt uchun ketma-ket kelgan yig'ish so'rovlari bittaga qisqaradi
  for (let i = pending.length - 1; i >= 0; i--) {
    if (pending[i].type === 'build' && pending[i].slug === evt.slug) {
      evt.notify ||= pending[i].notify;
      pending.splice(i, 1);
    }
  }
  const s = readSite(evt.slug);
  if (!s || s.meta.status !== STATUS.paid) return;
  const t0 = Date.now();
  const r = await runBuild(evt.slug);
  if (!r.ok) {
    log(`✖ ${evt.slug} yig'ilmadi: ${r.out}`);
    await toAdmins(`⚠️ <b>${esc(evt.slug)}</b> yig‘ilmadi:\n<code>${esc(r.out.slice(-800))}</code>`);
    if (evt.notify) await send(s.meta.owner.id, 'Saytni tayyorlashda kichik muammo chiqdi — admin tekshiryapti, tez orada havolani yuboramiz 🙏');
    return;
  }
  log(`✔ ${evt.slug} yig'ildi (${((Date.now() - t0) / 1000).toFixed(1)} s, ${evt.reason || ''})`);
  linkLive(evt.slug);
  // Muqova sayt ochilishini kutish paytida chiziladi (qo'shimcha kutish yo'q); video navbati uni kutadi
  const cover = evt.notify ? makeCover(evt.slug) : null;
  // Sayt bilan birga buyurtma qilingan video — sayt tayyor bo'lgach
  if (readSite(evt.slug)?.meta.video?.status === 'paid') queueVideo({ type: 'video', slug: evt.slug, notify: true });
  if (evt.notify) {
    const url = siteUrlOf(evt.slug);
    // Havola faqat sayt haqiqatan ochilgandan keyin yuboriladi (mijozga ham, adminga ham).
    // Sertifikat kutilayotganda boshqa xabarlar to'xtab qolmasin — alohida kutiladi.
    await toAdmins(`⏳ ${esc(evt.slug)} yig‘ildi — sayt ochilishi tekshirilmoqda…`);
    waitLive(url, evt.slug).then(async (live) => {
      if (!live) {
        await toAdmins(`⚠️ ${esc(evt.slug)} 12 daqiqada ham ochilmadi: ${url}\nTekshiring: <code>journalctl -u taklifnoma-deploy -n 50</code>`);
        await send(s.meta.owner.id, 'Saytingiz deyarli tayyor — texnik tekshiruv ketmoqda, havolani tez orada yuboramiz 🙏');
        return;
      }
      await sendReady(readSite(evt.slug) || s, await cover);
      await toAdmins(`🎉 ${esc(evt.slug)} ochildi: ${url}`);
      await askReviewNow(evt.slug);
    });
  }
}

/* ------------------------------------ «Taklifnomangiz tayyor» ------------------------------------ */
let coverJob = Promise.resolve(); // Chromium bittadan: 1 GB RAMli serverda muqova va video birga sig'maydi
/** Mijoz saytining o'zidan olingan rasm (scripts/cover.js) → fayl yo'li; chiqmasa — '' (xabar rasmsiz ketadi) */
function makeCover(slug) {
  if (videoBusy) return Promise.resolve('');
  const out = path.join(DATA_DIR(), 'tmp', `muqova-${slug}.jpg`);
  const job = coverJob.then(
    () =>
      new Promise((resolve) => {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'cover.js'), slug, '--out', out], { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] });
        let err = '';
        p.stderr.on('data', (d) => (err = (err + d).slice(-500)));
        const timer = setTimeout(() => p.kill('SIGKILL'), 150e3);
        p.on('error', () => resolve(''));
        p.on('close', (code) => {
          clearTimeout(timer);
          if (code !== 0) log(`! muqova chiqmadi (${slug}): ${err.trim() || code}`);
          resolve(code === 0 && fs.existsSync(out) ? out : '');
        });
      }),
  );
  coverJob = job;
  return job;
}

/** Tayyor taklifnoma: ismlar yozilgan rasm va 2 ta tugma, tafsilotlar — keyingi (ovozsiz) xabarda */
async function sendReady(s, cover) {
  const c = s.config;
  const url = siteUrlOf(s.slug);
  const gift = isNewYear(c) || (c.person && c.template !== 'klassik'); // bitta odamga tabrik — mehmonlar yo'q
  const who = isNewYear(c) ? c.recipient?.name || '' : c.person ? c.person.name : namesOf(c);
  const text = `${kindOf(c).icon} <b>${esc(who)}</b>\n\n<b>Sizning ${gift ? 'tabrigingiz' : 'taklifnomangiz'} tayyor!</b>\n${gift ? 'Endi uni egasiga yuboring — ochganda jonlanadi ✨' : 'Endi uni eng aziz mehmonlaringizga yuboring ✨'}`;
  const when = `${prettyDate(c.event?.date)}${c.event?.time ? `, soat ${c.event.time}` : ''}`;
  const share = gift ? `💌 ${who}, sizga ${isNewYear(c) ? 'Yangi yil tabrigi' : 'maxsus tabrik'} bor!` : `💌 Hurmatli mehmonimiz, sizni kutamiz!\n${who} · ${when}`;
  const extra = {
    reply_markup: {
      inline_keyboard: [
        [{ text: '💌 Ochib ko‘rish', url }],
        [{ text: gift ? '📤 Egasiga yuborish' : '📤 Mehmonlarga yuborish', url: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(share)}` }],
      ],
    },
  };
  let sent = false;
  if (cover) {
    try {
      await tgUpload('sendPhoto', { chat_id: s.meta.owner.id, caption: text, parse_mode: 'HTML', ...extra }, { field: 'photo', path: cover, name: 'taklifnoma.jpg' }, { timeoutMs: 60e3 });
      sent = true;
    } catch (err) {
      log(`! muqova yuborilmadi (${s.slug}): ${err.message}`);
    }
    fs.rmSync(cover, { force: true });
  }
  if (!sent) await send(s.meta.owner.id, text, extra);
  await send(
    s.meta.owner.id,
    `🔗 ${url}\n\nHavolani WhatsApp, Instagram yoki SMS orqali ham yuborsangiz bo‘ladi.\n` +
      `O‘zgartirish${gift ? '' : ' va mehmonlar javoblari'} — «${BTN.mine}» bo‘limida.`,
    { disable_notification: true, reply_markup: siteButtons(s) },
  );
}

/* ------------------------------------ Video (Instagram) ------------------------------------ */
// Alohida navbat: video uzoq (10–20 daqiqa) tayyorlanadi — sayt yig'ish va boshqa xabarlar kutib qolmaydi.
const VIDEOS_DIR = () => path.join(DATA_DIR(), 'videos');
const videoQueue = [];
let videoBusy = false;

// Panel (admin) so'rovlari diskda ham saqlanadi: deploy paytida bot qayta ishga tushsa, video yo'qolmaydi
const ADMIN_PENDING = () => path.join(VIDEOS_DIR(), 'admin-pending');
const adminPendingFile = (slug) => path.join(ADMIN_PENDING(), `${slug}.json`);

function queueVideo(evt) {
  if (evt.admin && /^[a-z0-9-]+$/.test(evt.slug || '')) {
    fs.mkdirSync(ADMIN_PENDING(), { recursive: true });
    fs.writeFileSync(adminPendingFile(evt.slug), JSON.stringify({ slug: evt.slug, at: evt.at || new Date().toISOString() }));
  }
  if (videoQueue.some((e) => e.slug === evt.slug && !!e.admin === !!evt.admin)) return;
  videoQueue.push(evt);
  processVideos();
}

function runRender(slug, out) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'render-video.js'), slug, '--out', out], {
      cwd: ROOT,
      env: { ...process.env, VIDEO_TMP: path.join(DATA_DIR(), 'tmp') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let outText = '';
    p.stdout.on('data', (d) => (outText = (outText + d).slice(-8000)));
    p.stderr.on('data', (d) => (outText = (outText + d).slice(-8000)));
    const timer = setTimeout(() => p.kill('SIGKILL'), 60 * 60e3);
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, out: outText.trim() });
    });
  });
}

async function processVideos() {
  if (videoBusy) return;
  videoBusy = true;
  try {
    while (videoQueue.length) {
      const evt = videoQueue.shift();
      // Admin (panel) so'rovi mijozning video holatiga tegmaydi — alohida fayl, faqat adminlarga
      const site = evt.admin ? null : readSite(evt.slug);
      fs.mkdirSync(VIDEOS_DIR(), { recursive: true });
      const out = path.join(VIDEOS_DIR(), evt.admin ? `admin-${evt.slug}.mp4` : `${evt.slug}.mp4`);
      if (site) updateMeta(evt.slug, (m) => ({ ...m, video: { ...(m.video || {}), status: 'rendering', startedAt: new Date().toISOString() } }));
      const t0 = Date.now();
      log(`🎬 ${evt.slug}: video tayyorlanmoqda…`);
      if (evt.admin) await toAdmins(`🎬 <b>${esc(evt.slug)}</b>: video tayyorlanmoqda (odatda 10–20 daqiqa), tayyor bo‘lgach shu yerga yuboriladi.`).catch(() => {});
      await coverJob;
      const r = await runRender(evt.slug, out);
      if (evt.admin) fs.rmSync(adminPendingFile(evt.slug), { force: true });
      if (!r.ok || !fs.existsSync(out)) {
        // Xato matnining o'zi (stack izi emas) — "✖ ..." qatoridan boshlab
        const i = r.out.lastIndexOf('✖');
        const why = (i > -1 ? r.out.slice(i) : r.out.slice(-600)).slice(0, 600);
        r.out = why;
        log(`✖ ${evt.slug} video: ${why}`);
        if (site) updateMeta(evt.slug, (m) => ({ ...m, video: { ...m.video, status: 'failed' } }));
        await toAdmins(`⚠️ <b>${esc(evt.slug)}</b> videosi tayyorlanmadi:\n<code>${esc(r.out.slice(-600))}</code>`);
        if (site && evt.notify) await send(site.meta.owner.id, 'Videoni tayyorlashda muammo chiqdi — admin tekshiryapti, tez orada yuboramiz 🙏');
        if (evt.admin) await toAdmins(`(panel so‘rovi: ${esc(evt.slug)})`);
        continue;
      }
      const seconds = Number((/— ([\d.]+) s video/.exec(r.out) || [])[1]) || 0;
      log(`✔ ${evt.slug} video tayyor (${seconds} s, ${((Date.now() - t0) / 60e3).toFixed(1)} daqiqada)`);
      if (site) updateMeta(evt.slug, (m) => ({ ...m, video: { ...m.video, status: 'done', seconds, doneAt: new Date().toISOString(), fileId: '' } }));
      // Panel'dan (admin) so'ralgan — adminlarga; mijoz buyurtmasi — mijozga
      const targets = evt.admin ? adminIds() : site ? [site.meta.owner.id] : adminIds();
      // Fayl bir marta yuklanadi, qolganlarga Telegram'dagi nusxasi; yuborilgach serverdan o'chiriladi (joy tejash)
      let sentId = '';
      for (const chat of targets) sentId = (await sendVideoTo(chat, evt.slug, { admin: !!evt.admin, file: out, fileId: sentId })) || sentId;
      if (site) await reportVideo(evt.slug, sentId);
      if (sentId) fs.rmSync(out, { force: true });
    }
  } finally {
    videoBusy = false;
  }
}

/** Mijoz videosi natijasi adminlarga: matn va «Videoni ko'rish» tugmasi (videoning o'zi faqat bosilganda keladi) */
async function reportVideo(slug, fileId) {
  const s = readSite(slug);
  if (!s) return;
  const o = s.meta.owner || {};
  const who = `${esc(namesOf(s.config))}\n👤 ${esc(o.name || '')}${o.username ? ` (@${esc(o.username)})` : ''} · ID <code>${o.id}</code>`;
  if (!fileId) {
    await toAdmins(`⚠️ <b>Video tayyor, lekin mijozga yuborilmadi</b>\n\n${who}\n\nMijoz uni «${BTN.mine}» → «🎬 Videoni olish» orqali qayta olishi mumkin.`);
    return;
  }
  await toAdmins(`✅ <b>Video tayyorlandi va mijozga yuborildi</b>\n\n${who}`, { reply_markup: { inline_keyboard: [[{ text: '🎬 Videoni ko‘rish', callback_data: `vsee:${slug}` }]] } });
}

/** Admin mijoz videosini ko'rmoqchi — Telegram'dagi nusxasi (mijozga hech narsa bormaydi) */
async function showVideo(cb, slug) {
  const fileId = readSite(slug)?.meta.video?.fileId;
  await tg('answerCallbackQuery', { callback_query_id: cb.id, ...(fileId ? {} : { text: 'Video topilmadi', show_alert: true }) }).catch(() => {});
  if (fileId) await sendVideoTo(cb.from.id, slug, { admin: true, fileId });
}

/** Tayyor videoni yuborish: avval yuborilgan bo'lsa — Telegram'dagi nusxasi (file_id), aks holda fayl */
/** Muvaffaqiyatli yuborilsa — Telegram'dagi file_id (keyingi yuborishlar uchun), aks holda '' */
async function sendVideoTo(chatId, slug, { admin = false, file = path.join(VIDEOS_DIR(), `${slug}.mp4`), fileId: knownId = '' } = {}) {
  const site = readSite(slug);
  const names = site ? namesOf(site.config) : slug;
  const caption = admin
    ? `🎬 ${esc(names)} — video tayyor (${slug})`
    : `🎬 <b>${esc(names)}</b> — taklifnomangiz videosi tayyor!\n\nInstagram Reels/Stories, Telegram, WhatsApp yoki SMS orqali ulashing. Havola: ${siteUrlOf(slug)}`;
  const fileId = knownId || (admin ? '' : site?.meta.video?.fileId);
  try {
    if (fileId) {
      await tg('sendVideo', { chat_id: chatId, video: fileId, caption, parse_mode: 'HTML', supports_streaming: true });
      return fileId;
    }
    if (!fs.existsSync(file)) {
      if (site && !admin) queueVideo({ type: 'video', slug, notify: true });
      await send(chatId, '🎬 Video qayta tayyorlanmoqda — biroz kuting.');
      return '';
    }
    const r = await tgUpload(
      'sendVideo',
      { chat_id: chatId, caption, parse_mode: 'HTML', supports_streaming: true, width: 1080, height: 1920, duration: admin ? undefined : Math.round(site?.meta.video?.seconds || 0) || undefined },
      { field: 'video', path: file, name: `${slug}.mp4` },
    );
    if (site && !admin && r?.video?.file_id) updateMeta(slug, (m) => ({ ...m, video: { ...m.video, fileId: r.video.file_id, sentAt: new Date().toISOString() } }));
    return r?.video?.file_id || '';
  } catch (err) {
    log(`! video yuborilmadi (${chatId}): ${err.message}`);
    await send(chatId, 'Videoni yuborishda xato bo‘ldi — admin tekshiryapti 🙏');
    return '';
  }
}

/* ------------------------------------ Otzivlar ------------------------------------ */
// Taklifnoma havolasi yuborilgach darhol baho va fikr so'raladi → admin ✅ bosadi → otzivlar kanaliga.
// Javob bermaganlardan to'ydan 1–7 kun o'tib (soat 10–20 da) yana bir marta so'raladi.
const tashkentHour = () => (new Date().getUTCHours() + 5) % 24;
const daysSince = (iso) => Math.floor((Date.now() - new Date(`${iso}T00:00:00+05:00`).getTime()) / 86400e3);

const ratingButtons = (slug) => ({ reply_markup: { inline_keyboard: [[1, 2, 3, 4, 5].map((n) => ({ text: `${n}⭐`, callback_data: `rv:${slug}:${n}` }))] } });

/** To'lovdan keyin taklifnoma havolasini olgan mijozdan — darhol (Yangi yil tabrigi bundan mustasno) */
async function askReviewNow(slug) {
  const s = readSite(slug);
  if (!s?.meta.owner?.id || s.meta.review || isNewYear(s.config)) return;
  updateMeta(slug, (m) => ({ ...m, review: { status: 'asked', stage: 'ready', askedAt: new Date().toISOString() } }));
  await send(s.meta.owner.id, '💬 Taklifnomangiz sizga yoqdimi? Iltimos, baholang — fikringiz biz uchun muhim:', ratingButtons(slug));
}

async function askReviews(st, { anyHour = false } = {}) {
  if (Date.now() - (st.lastReviewAsk || 0) < 3600e3) return;
  st.lastReviewAsk = Date.now();
  const h = tashkentHour();
  if (!anyHour && (h < 10 || h >= 20)) return;
  for (const s of listSites()) {
    const r = s.meta.review;
    if (s.meta.status !== STATUS.paid || (r && !(r.status === 'asked' && r.stage === 'ready')) || !s.meta.owner?.id) continue;
    const days = daysSince(s.config.event?.date || '');
    if (!(days >= 1 && days <= 7)) continue;
    updateMeta(s.slug, (m) => ({ ...m, review: { status: 'asked', askedAt: new Date().toISOString() } }));
    await send(
      s.meta.owner.id,
      `🎉 <b>${esc(namesOf(s.config))}</b> — muborak bo‘lsin! Baxtli bo‘ling 🤍\n\nTaklifnomamiz sizga yoqdimi? Iltimos, baholang:`,
      ratingButtons(s.slug),
    );
  }
}

async function onReviewRating(cb, slug, n) {
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Rahmat!' }).catch(() => {});
  const s = readSite(slug);
  const rating = Math.min(5, Math.max(1, Number(n) || 0));
  if (!s || String(s.meta.owner?.id) !== String(cb.from.id) || !rating || !['asked', 'rated'].includes(s.meta.review?.status)) return;
  updateMeta(slug, (m) => ({ ...m, review: { ...m.review, status: 'rated', rating } }));
  if (cb.message) await tg('editMessageReplyMarkup', { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
  await send(
    cb.from.id,
    `${'⭐'.repeat(rating)} — rahmat!\n\nBir-ikki so‘z bilan fikringizni yozing: ${s.meta.review.stage === 'ready' ? 'taklifnomaning nimasi yoqdi, bot qulay bo‘ldimi?' : 'mehmonlarga yoqdimi, nimasi esda qoldi?'} ` +
      (rating >= 4 ? 'Fikringiz ismingiz bilan otzivlar kanalimizda chiqishi mumkin.' : 'Nimani yaxshilashimiz kerak — shuni ham yozing, albatta inobatga olamiz.'),
    { reply_markup: { inline_keyboard: [[{ text: '⏭ Yozmayman', callback_data: `rvskip:${slug}` }]] } },
  );
}

/** Egasi fikr yozdi (yoki o'tkazib yubordi) → adminlarga tasdiqlash uchun */
async function submitReview(userId, slug, text = '') {
  const s = readSite(slug);
  if (!s || s.meta.review?.status !== 'rated') return;
  const r = { ...s.meta.review, text: String(text).slice(0, 700), status: 'pending', at: new Date().toISOString() };
  updateMeta(slug, (m) => ({ ...m, review: r }));
  await send(userId, 'Rahmat! Fikringiz biz uchun juda qadrli 🌸', { reply_markup: mainKeyboard(userId) });
  const head = `⭐ <b>Otziv</b> — ${esc(namesOf(s.config))} (${esc(s.meta.owner?.name || '')})\n${'⭐'.repeat(r.rating)}${r.text ? `\n\n«${esc(r.text)}»` : ''}`;
  if (r.rating >= 4) {
    await toAdmins(head, { reply_markup: { inline_keyboard: [[{ text: '✅ Kanalga joylash', callback_data: `rvok:${slug}` }, { text: '❌ Joylamaslik', callback_data: `rvno:${slug}` }]] } });
  } else {
    updateMeta(slug, (m) => ({ ...m, review: { ...m.review, status: 'private' } }));
    await toAdmins(`${head}\n\n⚠️ Past baho — kanalga chiqmaydi. Mijoz bilan bog‘laning: <code>${s.meta.owner?.id}</code>`);
  }
}

async function onReviewDecision(cb, ok, slug) {
  const s = readSite(slug);
  const r = s?.meta.review;
  if (!r || r.status !== 'pending') return tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Allaqachon hal qilingan' }).catch(() => {});
  let note = '❌ Joylanmadi';
  if (ok) {
    const owner = String(s.meta.owner?.name || '').split(' ')[0] || 'Mijozimiz';
    const ev = kindOf(s.config);
    const text =
      `${'⭐'.repeat(r.rating)}\n\n` +
      (r.text ? `«${esc(r.text)}»\n\n` : '') +
      `— <b>${esc(owner)}</b>, ${esc(ev.title.replace(/\s*\(.*\)/, '').toLowerCase())} taklifnomasi\n\n` +
      `✨ O‘zingiz uchun: ${BOT_USERNAME ? `@${BOT_USERNAME}` : ''}`;
    try {
      await tg('sendMessage', { chat_id: REVIEWS_CHANNEL(), text, parse_mode: 'HTML', disable_web_page_preview: true });
      note = `✅ Kanalga joylandi (${REVIEWS_CHANNEL()})`;
    } catch (err) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: `Joylanmadi: bot ${REVIEWS_CHANNEL()} kanalida admin emas`, show_alert: true }).catch(() => {});
      return;
    }
  }
  updateMeta(slug, (m) => ({ ...m, review: { ...m.review, status: ok ? 'posted' : 'rejected', decidedAt: new Date().toISOString() } }));
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: note }).catch(() => {});
  if (cb.message) {
    await tg('editMessageText', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, text: `${cb.message.text}\n\n${note}` }).catch(() => {});
  }
}

/* ------------------------------------ Tozalash ------------------------------------ */
function cleanup(st) {
  if (Date.now() - (st.lastCleanup || 0) < 3600e3) return;
  st.lastCleanup = Date.now();
  // Video yuborilgach darhol o'chiriladi; yuborilmay qolgan fayllar 1 kundan keyin (qayta yuborish — Telegram'dagi nusxasi orqali)
  try {
    for (const f of fs.existsSync(VIDEOS_DIR()) ? fs.readdirSync(VIDEOS_DIR()) : []) {
      const p = path.join(VIDEOS_DIR(), f);
      const stat = fs.statSync(p);
      if (stat.isFile() && Date.now() - stat.mtimeMs > 86400e3) fs.rmSync(p, { force: true });
    }
  } catch {
    /* keyingi safar */
  }
  const limit = Date.now() - DRAFT_DAYS() * 86400e3;
  for (const s of listSites()) {
    if ([STATUS.paid, STATUS.receipt].includes(s.meta.status)) continue;
    if (new Date(s.meta.updatedAt || s.meta.createdAt).getTime() < limit) {
      removeSite(s.slug);
      log(`tozalandi: ${s.slug} (${DRAFT_DAYS()} kundan beri to'lanmagan qoralama)`);
    }
  }
}

/* ------------------------------------ Yangi yil musiqasi (admin) ------------------------------------ */
// Admin botga audio fayl yuboradi (izohiga — qo'shiq nomi) → «🎄 Yangi yil tabrigi» musiqalari ro'yxatiga qo'shiladi.
const isAudioMsg = (msg) => !!msg.audio || (msg.document && (/^audio\//.test(msg.document.mime_type || '') || /\.(mp3|m4a|ogg)$/i.test(msg.document.file_name || '')));

async function nyMusicMenu(chatId) {
  const list = listNyTracks();
  await send(
    chatId,
    `🎵 <b>Yangi yil tabriklari musiqasi</b> (${list.length} ta)\n\n` +
      (list.length ? list.map((t, i) => `${i + 1}. ${esc(t.title)}`).join('\n') : '<i>Hali qoʻshiq yoʻq — mijozlarga «🔇 Musiqasiz» taklif qilinadi.</i>') +
      `\n\n➕ <b>Qoʻshish:</b> MP3/M4A faylni shu chatga yuboring, <b>izohiga qoʻshiq nomini</b> yozing (masalan: <i>Jingle Bells — pianino</i>). 20 MB gacha.\n` +
      `Faqat ishlatish huquqi bor musiqalarni qoʻshing.`,
    { reply_markup: { inline_keyboard: list.map((t) => [{ text: `🗑 ${t.title}`.slice(0, 60), callback_data: `nym:del:${t.id}` }]) } },
  );
}

async function onAdminAudio(msg) {
  const a = msg.audio || msg.document;
  if ((a.file_size || 0) > 20e6) return send(msg.chat.id, '⚠️ Fayl 20 MB dan katta — kichikroq fayl yuboring.');
  const title = String(msg.caption || '').trim() || [msg.audio?.performer, msg.audio?.title].filter(Boolean).join(' — ') || String(a.file_name || '').replace(/\.[a-z0-9]+$/i, '');
  try {
    const t = addNyTrack(await tgDownload(a.file_id, { maxBytes: 20e6 }), title, { fileId: msg.audio ? a.file_id : '', addedBy: msg.from.id });
    log(`🎵 yangi yil qo'shig'i qo'shildi: ${t.id} (${t.title})`);
    await send(msg.chat.id, `✅ Qoʻshildi: <b>${esc(t.title)}</b>\nEndi mijozlar uni «🎵 Musiqa» savolida tanlay oladi.`);
  } catch (err) {
    await send(msg.chat.id, `⚠️ Qoʻshib boʻlmadi: ${esc(err.message)}`);
  }
}

/* ------------------------------------ Admin ------------------------------------ */
/** Reklama manbalari (oxirgi 30 kun): botga kelganlar → taklifnoma boshlaganlar → to'laganlar */
function sourceStats(all) {
  const since = Date.now() - 30 * 86400e3;
  const rows = {};
  const row = (k) => (rows[k] ||= { leads: 0, sites: 0, paid: 0 });
  for (const l of Object.values(readLeads())) if (new Date(l.at).getTime() >= since) row(l.src).leads++;
  for (const s of all) {
    if (new Date(s.meta.createdAt || 0).getTime() < since) continue;
    const r = row(s.meta.source || 'organik');
    r.sites++;
    if (s.meta.status === STATUS.paid) r.paid++;
  }
  const list = Object.entries(rows).sort((a, b) => b[1].leads - a[1].leads || b[1].paid - a[1].paid);
  if (!list.length) return '';
  return (
    `📈 <b>Manbalar (30 kun)</b> — keldi → boshladi → to‘ladi:\n` +
    list.slice(0, 12).map(([k, r]) => `• ${esc(k)}: ${r.leads} → ${r.sites} → <b>${r.paid}</b>`).join('\n') +
    `\n<i>Reklama havolasi: t.me/${BOT_USERNAME || 'bot'}?start=ig_volume2</i>\n\n`
  );
}

async function adminStats(msg) {
  const all = listSites();
  const by = (st) => all.filter((s) => s.meta.status === st);
  const receipts = by(STATUS.receipt);
  const vReceipts = all.filter((s) => s.meta.video?.status === 'receipt');
  const vWork = all.filter((s) => ['paid', 'rendering'].includes(s.meta.video?.status)).length;
  await send(
    msg.chat.id,
    `🛠 <b>Bot saytlari</b>\n\n` +
      `✅ Faol: ${by(STATUS.paid).length}\n🧾 Chek tekshiruvda: ${receipts.length}\n💳 To‘lov kutilmoqda: ${by(STATUS.awaiting).length}\n` +
      `📝 Qoralama: ${by(STATUS.draft).length}\n⚠️ Rad etilgan: ${by(STATUS.rejected).length}\n` +
      `🎬 Video: ${all.filter((s) => s.meta.video?.status === 'done').length} tayyor, ${vWork} navbatda, ${vReceipts.length} chek tekshiruvda — /videolar\n\n` +
      sourceStats(all) +
      `📊 /voronka — mijozlar qayergacha yetib, qayerda to‘xtayapti\n🎁 /aksiya — to‘lamaganlarga vaqtinchalik chegirma\n👥 /mijozlar — mijozlar ro‘yxati, eslatma, chegirma, shaxsiy xabar\n📣 /xabar — ommaviy xabar\n✨ /yangilik — yangi dizaynlar haqida tayyor xabar\n\n` +
      `Barcha imkoniyatlar — boshqaruv panelida: https://boshqaruv.${siteDomain()}`,
    receipts.length || vReceipts.length
      ? {
          reply_markup: {
            inline_keyboard: [
              ...receipts.slice(0, 10).map((s) => [{ text: `✅ ${namesOf(s.config)}`, callback_data: `ok:${s.slug}` }, { text: '❌', callback_data: `no:${s.slug}` }]),
              ...vReceipts.slice(0, 10).map((s) => [{ text: `✅ 🎬 ${namesOf(s.config)}`, callback_data: `vok:${s.slug}` }, { text: '❌', callback_data: `vno:${s.slug}` }]),
            ],
          },
        }
      : {},
  );
}

/** /videolar — video zakazlar: kimniki, qaysi holatda, qachon yuborilgan (oxirgi 15 ta) */
async function videoReport(chatId) {
  const when = (iso) => (iso ? new Date(Date.parse(iso) + 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '');
  const at = (v) => v.sentAt || v.doneAt || v.startedAt || v.paidAt || v.awaitingAt || v.orderedAt || '';
  const list = listSites().filter((s) => s.meta.video).sort((a, b) => at(b.meta.video).localeCompare(at(a.meta.video)));
  const rows = list.slice(0, 15).map(({ config, meta: { video: v, owner } }) => {
    // fileId — Telegram faylni qabul qilgan, ya'ni mijozga yuborilgan
    const state = v.status === 'done' ? (v.fileId ? 'tayyor, mijozga yuborilgan ✅' : 'tayyor, lekin mijozga yuborilmagan ⚠️') : VIDEO_TEXT[v.status] || v.status;
    return `<b>${esc(namesOf(config))}</b> · ${esc(owner?.name || '')}\n${state} · ${when(at(v))}`;
  });
  await send(chatId, `🎬 <b>Video zakazlar</b> (${list.length} ta)\n\n${rows.join('\n\n') || 'Hali zakaz yo‘q.'}`, {
    reply_markup: { inline_keyboard: list.slice(0, 15).filter((s) => s.meta.video.fileId).map((s) => [{ text: `🎬 ${namesOf(s.config)}`.slice(0, 60), callback_data: `vsee:${s.slug}` }]) },
  });
}

/** /voronka [kun] — botga kelganlar qaysi bosqichgacha yetgani va qayerda to'xtagani (server/funnel.js) */
async function funnelReport(msg, days = 30) {
  for (const part of splitText(funnelText(buildFunnel({ days })))) await send(msg.chat.id, part);
}

/* ------------------------------------ Yangilanishlar ------------------------------------ */
async function onUpdate(u) {
  if (u.business_connection) return onBusinessConnection(u.business_connection);
  if (u.business_message) return onBusinessMessage(u.business_message);
  if (u.callback_query) {
    const cb = u.callback_query;
    if (await onWizardCallback(cb)) return;
    if (await onChannelCallback(cb)) return;
    if (await onCrmCallback(cb)) return;
    if (cb.data === 'sub:check') {
      subOk.delete(String(cb.from.id));
      if (!(await isSubscribed(cb.from.id))) {
        return tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Hali obuna bo‘lmagansiz — avval «📢 Kanalga o‘tish» ni bosing 🙂', show_alert: true }).catch(() => {});
      }
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Rahmat! 🌸' }).catch(() => {});
      if (cb.message) await tg('deleteMessage', { chat_id: cb.from.id, message_id: cb.message.message_id }).catch(() => {});
      const text = pendingStart.get(String(cb.from.id)) || '/start';
      pendingStart.delete(String(cb.from.id));
      return start({ chat: { id: cb.from.id }, from: cb.from, text });
    }
    if (await needsSub(cb.from)) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      return askSub(cb.from.id);
    }
    if (String(cb.data || '').startsWith('nym:del:') && isAdmin(cb.from.id)) {
      const ok = removeNyTrack(String(cb.data).slice(8));
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: ok ? 'Oʻchirildi' : 'Topilmadi' }).catch(() => {});
      return nyMusicMenu(cb.from.id);
    }
    const [kind, slug] = String(cb.data || '').split(':');
    if (kind === 'new') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      // Pastdagi menyu ham shu xabar bilan o'rnatiladi (salomlashishda inline tugmalar bo'lgani uchun)
      return startWizard(cb.from.id, cb.from, slug || '', { reply_markup: mainKeyboard(cb.from.id) });
    }
    if (kind === 'gd') return onGuideCallback(cb, slug);
    if (kind === 'demos') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      track(cb.from.id, 'demos');
      if (slug) return sendDemos(cb.from.id, cb.from.id, slug, { log });
      return demosMenu(cb.from.id, cb.from.id);
    }
    if (kind === 'g') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      return onGalleryPage(cb);
    }
    if ((kind === 'ok' || kind === 'no') && isAdmin(cb.from.id)) return onAdminDecision(cb, kind === 'ok', slug).then(autoApprove);
    if ((kind === 'vok' || kind === 'vno') && isAdmin(cb.from.id)) return onVideoDecision(cb, kind === 'vok', slug).then(autoApprove);
    if (kind === 'vsee' && isAdmin(cb.from.id)) return showVideo(cb, slug);
    if (kind === 'rv') return onReviewRating(cb, slug, String(cb.data).split(':')[2]);
    if (kind === 'rvskip') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      const s = readSite(slug);
      if (s && String(s.meta.owner?.id) === String(cb.from.id)) return submitReview(cb.from.id, slug, '');
      return;
    }
    if ((kind === 'rvok' || kind === 'rvno') && isAdmin(cb.from.id)) return onReviewDecision(cb, kind === 'rvok', slug);
    if (kind === 'vbuy' || kind === 'vget') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      const s = readSite(slug);
      if (!s || String(s.meta.owner?.id) !== String(cb.from.id)) return;
      return kind === 'vget' ? sendVideoTo(cb.from.id, slug) : videoPayInstructions(cb.from.id, slug);
    }
    if (kind === 'paysub') {
      const s = readSite(slug);
      if (!s || String(s.meta.owner?.id) !== String(cb.from.id)) return tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      if ((await channelMember(cb.from.id)) === false) {
        return tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Hali obuna bo‘lmagansiz — avval «📢 Kanalga obuna bo‘lish» ni bosing 🙂', show_alert: true }).catch(() => {});
      }
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: promoOf(s)?.sale ? 'Sizda aksiya narxi — kanal chegirmasi unga qo‘shilmaydi 🎁' : 'Chegirma qo‘shildi 🎁' }).catch(() => {});
      if (cb.message) await tg('editMessageReplyMarkup', { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
      return payInstructions(cb.from.id, slug);
    }
    if (kind === 'pay') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      const s = readSite(slug);
      if (!s || String(s.meta.owner?.id) !== String(cb.from.id)) return;
      const errors = s.meta.status === STATUS.paid ? [] : validateConfig(s.config);
      if (errors.length) return send(cb.from.id, `⚠️ Avval to‘ldiring: ${esc(errors[0])}\n«✏️ O‘zgartirish» tugmasidan foydalaning.`);
      return payInstructions(cb.from.id, slug);
    }
    if (kind === 'rsvp') {
      await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      return rsvpSummary(cb.from.id, slug, cb.from.id);
    }
    return tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
  }
  const msg = u.message;
  if (!msg || msg.chat?.type !== 'private') return;
  const text = (msg.text || '').trim();
  // Reklama manbasi obunadan oldin ham yoziladi (keyin yo'qolmasin)
  if (text === '/start' || text.startsWith('/start ')) {
    const src = text.split(/\s+/)[1] || '';
    const isNew = recordLead(msg.from.id, src, msg.from);
    track(msg.from.id, 'start', { src: src.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40), new: isNew });
  }
  if (!isAdmin(msg.from.id)) touchLead(msg.from);
  if (isForwardedNotice(msg)) return onForwardedNotice(msg);
  // Admin: mijozlar ro'yxati, ommaviy xabar, mijozga yozish (joriy amal bo'lsa — xabar shu yerga)
  if (await onCrmAdminMessage(msg)) return;
  if (isAdmin(msg.from.id) && isAudioMsg(msg)) return onAdminAudio(msg);
  if (isAdmin(msg.from.id) && (await onAdminGuideVideo(msg))) return;
  if (await needsSub(msg.from)) {
    if (text.startsWith('/start')) pendingStart.set(String(msg.from.id), text);
    return askSub(msg.chat.id);
  }
  // Tug'ilgan kun suratlari (suhbat "suratlar" bosqichida) — aks holda to'lov cheki
  if ((msg.photo || msg.document) && (await onWizardMessage(msg))) return;
  if (msg.photo || msg.document) return onReceipt(msg);
  // Mini App'dan to'lovga o'tish (Telegram.WebApp.sendData) — zaxira yo'l
  if (msg.web_app_data?.data) {
    try {
      const d = JSON.parse(msg.web_app_data.data);
      if (d.pay) return payInstructions(msg.chat.id, d.pay);
    } catch {
      /* noma'lum */
    }
    return;
  }
  if (text === '/start' || text.startsWith('/start ')) {
    cancelWizard(msg.from.id);
    return start(msg);
  }
  if (text === BTN.mine || text === '/mine') return track(msg.from.id, 'mine'), mine(msg);
  if (text === BTN.demos || text === '/demos') return track(msg.from.id, 'demos'), demosMenu(msg.chat.id, msg.from.id);
  if (text === BTN.help || text === '/help') return track(msg.from.id, 'help'), help(msg);
  if (text === '/qollanma') return guideMenu(msg.chat.id);
  if (text === '/admin' && isAdmin(msg.from.id)) return adminStats(msg);
  if (text === '/tolovlar' && isAdmin(msg.from.id)) return paymentsReport(msg.chat.id);
  if (text === '/videolar' && isAdmin(msg.from.id)) return videoReport(msg.chat.id);
  if (/^\/voronka(\s+\d+)?$/.test(text) && isAdmin(msg.from.id)) return funnelReport(msg, Number(text.split(/\s+/)[1] ?? 30));
  // Asosiy kanal: boshlang'ich postlar va yangi post qoralamasi (faqat admin)
  if (text === '/kanal' && isAdmin(msg.from.id)) return channelMenu(msg.chat.id);
  if (text === '/post' && isAdmin(msg.from.id)) return onChannelCallback({ id: '', from: msg.from, data: 'ch:new:-', message: null });
  if (text === '/musiqa' && isAdmin(msg.from.id)) return nyMusicMenu(msg.chat.id);
  if ((text === BTN.ny || text === '/yangiyil') && nyOpen(msg.from.id)) return startWizard(msg.chat.id, msg.from, 'ny', { reply_markup: mainKeyboard(msg.from.id) });
  if (text === BTN.create || text === '/new') return startWizard(msg.chat.id, msg.from);
  // Savollarga javob (taklifnoma yaratish/o'zgartirish suhbati)
  if (await onWizardMessage(msg)) return;
  // Otziv matni (baho qo'yilgandan keyin)
  if (text) {
    const rv = sitesOf(msg.from.id).find((s) => s.meta.review?.status === 'rated');
    if (rv) return submitReview(msg.chat.id, rv.slug, text);
  }
  // Boshqa matn — adminlarga yuboriladi (mijoz savoli)
  if (text && !isAdmin(msg.from.id)) {
    const own = sitesOf(msg.from.id).sort((a, b) => (String(a.meta.createdAt) < String(b.meta.createdAt) ? 1 : -1))[0];
    await toAdmins(`💬 <b>${esc(msg.from.first_name || '')}</b>${msg.from.username ? ` (@${esc(msg.from.username)})` : ''} · <code>${msg.from.id}</code>:\n${esc(text.slice(0, 1500))}`, {
      reply_markup: { inline_keyboard: [[{ text: '✍️ Javob yozish', callback_data: `m:w:${msg.from.id}` }, own ? { text: '👤 Mijoz kartasi', callback_data: `m:c:${own.slug}` } : { text: '👤 Mijoz', callback_data: `m:l:${msg.from.id}` }]] },
    });
    return send(msg.chat.id, 'Xabaringiz adminga yetkazildi — tez orada javob beramiz 🙂', { reply_markup: mainKeyboard(msg.from.id) });
  }
  // Admin javobi: xabarga "reply" qilib yozsa — mijozga yetkaziladi
  if (text && isAdmin(msg.from.id) && msg.reply_to_message) {
    // Telegram "reply"da HTML'siz matn keladi: "… · 555:" (savol) yoki "ID 555" (chek)
    const m = /ID (?:<code>)?(\d+)|· (?:<code>)?(\d+)(?:<\/code>)?:/.exec(msg.reply_to_message.text || msg.reply_to_message.caption || '');
    const target = m?.[1] || m?.[2];
    if (target) {
      await send(target, `💬 <b>Admin:</b> ${esc(text)}`);
      return send(msg.chat.id, '✓ Yuborildi');
    }
  }
}

/* ------------------------------------ Asosiy sikl ------------------------------------ */
async function main() {
  if (!BOT_TOKEN()) {
    console.error('BOT_TOKEN berilmagan — /etc/taklifnoma/env ga yozing va: sudo systemctl restart taklifnoma-bot');
    process.exit(0);
  }
  ensureDirs();
  // Yangilanish (deploy) paytida to'xtab qolgan yig'ishlar — qaytadan
  for (const s of listSites()) {
    if (s.meta.status === STATUS.paid && !fs.existsSync(path.join(DATA_DIR(), 'built', s.slug, 'index.html'))) enqueue({ type: 'build', slug: s.slug, reason: 'restart' });
    else if (s.meta.status === STATUS.paid && ['paid', 'rendering'].includes(s.meta.video?.status)) enqueue({ type: 'video', slug: s.slug, notify: true });
  }
  // Panel'dan so'ralgan, lekin qayta ishga tushish sabab tugamay qolgan videolar — qaytadan
  if (fs.existsSync(ADMIN_PENDING())) {
    for (const f of fs.readdirSync(ADMIN_PENDING()).filter((n) => n.endsWith('.json'))) enqueue({ type: 'video', slug: f.slice(0, -5), admin: true });
  }
  fs.rmSync(path.join(DATA_DIR(), 'tmp'), { recursive: true, force: true }); // to'xtab qolgan video qoldiqlari
  const st = loadState();
  const me = await tg('getMe');
  BOT_USERNAME = me.username || '';
  setBotName(BOT_USERNAME);
  log(`Bot: @${me.username} · ma'lumotlar: ${DATA_DIR()} · adminlar: ${adminIds().join(', ') || '(yo‘q!)'}`);
  await tg('deleteWebhook', {}).catch(() => {});
  await tg('setMyCommands', {
    commands: [
      { command: 'start', description: 'Bosh menyu' },
      { command: 'new', description: 'Taklifnoma yaratish' },
      { command: 'mine', description: 'Mening taklifnomalarim' },
      { command: 'demos', description: 'Namunalar' },
      { command: 'help', description: 'Yordam' },
    ],
  }).catch(() => {});
  // Adminlar uchun qo'shimcha buyruqlar (faqat ularning chatida ko'rinadi)
  for (const id of adminIds()) {
    await tg('setMyCommands', {
      scope: { type: 'chat', chat_id: Number(id) },
      commands: [
        { command: 'mijozlar', description: 'Mijozlar ro‘yxati' },
        { command: 'xabar', description: 'Ommaviy xabar' },
        { command: 'admin', description: 'Statistika va cheklar' },
        { command: 'tolovlar', description: 'Kartaga tushgan to‘lovlar' },
        { command: 'videolar', description: 'Video zakazlar holati' },
        { command: 'voronka', description: 'Voronka: qayerda to‘xtashyapti' },
        { command: 'aksiya', description: 'Aksiya: vaqtinchalik chegirma' },
        { command: 'qollanma', description: 'Video qo‘llanma' },
        { command: 'kanal', description: 'Kanal postlari' },
        { command: 'musiqa', description: 'Yangi yil musiqalari' },
        { command: 'yangiyil', description: 'Yangi yil tabrigi yaratish' },
        { command: 'post', description: 'Yangi kanal posti' },
        { command: 'new', description: 'Taklifnoma yaratish' },
        { command: 'mine', description: 'Mening taklifnomalarim' },
      ],
    }).catch(() => {});
  }
  // Menyu tugmasi — buyruqlar ro'yxati (Mini App ishlatilmaydi)
  await tg('setChatMenuButton', { menu_button: { type: 'commands' } }).catch((e) => log('! menu tugmasi:', e.message));

  // Navbat: API yozgan hodisalar (har 2 soniyada)
  setInterval(() => processQueue().catch((e) => log('! navbat:', e.message)), 2000);

  let stop = false;
  const quit = () => {
    stop = true;
    setTimeout(() => process.exit(0), 1500);
  };
  process.on('SIGTERM', quit);
  process.on('SIGINT', quit);

  let backoff = 1000;
  while (!stop) {
    try {
      const updates = await tg('getUpdates', { offset: st.offset, timeout: 50, allowed_updates: ['message', 'callback_query', 'business_connection', 'business_message'] }, { timeoutMs: 65e3 });
      backoff = 1000;
      for (const u of updates) {
        st.offset = u.update_id + 1;
        await onUpdate(u).catch((e) => log('! xabar:', e.message));
      }
      if (updates.length) saveState(st);
      cleanup(st);
      relinkAll(st);
      if (Date.now() - (st.lastChannelCheck || 0) > 3600e3) {
        st.lastChannelCheck = Date.now();
        await maybeAutoDraft().catch((e) => log('! kanal:', e.message));
      }
      await askReviews(st).catch((e) => log('! otziv:', e.message));
      await runFollowups(st).catch((e) => log('! eslatma:', e.message));
      await sweepExpired().catch((e) => log('! vaqtinchalik xabar:', e.message));
    } catch (err) {
      if (stop) break;
      log(`! getUpdates: ${err.message}`);
      await new Promise((r) => setTimeout(r, err.retryAfter ? err.retryAfter * 1000 : backoff));
      backoff = Math.min(backoff * 2, 30e3);
    }
  }
}

const isMain = () => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (process.argv[1] && isMain()) main();

setupCrm({ send, siteTotal, payInstructions, namesOf, log, botName: () => BOT_USERNAME });

export { onUpdate, processQueue, askReviews, runFollowups };
