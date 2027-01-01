// Mijozlar bilan ishlash (admin) va to'lanmagan taklifnomalar uchun avtomatik eslatmalar.
//
//   • /mijozlar — mijozlar ro'yxati holat bo'yicha (qoralama, to'lov kutilmoqda, chek, to'lagan, faqat kirganlar);
//     har bir mijoz kartasi: xabar yozish, eslatma yuborish, 24 soatlik chegirma, to'lov ma'lumotini yuborish.
//   • /xabar — ommaviy xabar (matn, rasm, video…) tanlangan guruhga; avval ko'rib, keyin tasdiqlanadi.
//   • /yangilik — yangi dizaynlar haqida tayyor xabar (rasm va tugmalar bilan): avval namuna, keyin bitta tasdiq.
//   • Eslatmalar (FOLLOWUP=0 — o'chirish): to'lanmagan taklifnoma egasiga 3 bosqichda, Toshkent 9:00–21:00 da:
//       1) oxirgi o'zgarishdan ~2 soat keyin — "taklifnomangiz tayyor, bir qadam qoldi";
//       2) yana ~22 soatdan keyin — 24 soatlik maxsus chegirma (FOLLOWUP_DISCOUNT, standart 10 000);
//       3) yana ~46 soatdan keyin — oxirgi, yordam taklifi bilan.
//     To'lagan (yoki chek yuborgan) mijozga eslatma ketmaydi; bir egasining faqat oxirgi qoralamasi eslatiladi.
//   • /aksiya <narx> <soat> — to'lamagan (qoralamasi bor) mijozlarga vaqtinchalik narx: har biriga meta.promo
//     yoziladi va shaxsiy xabar «💳 <narx> ga to'lash» tugmasi bilan ketadi; avval adminga namuna, keyin tasdiq.
//   • /aksiya <foiz>% <kun.oy> — umumiy aksiya: hamma to'y taklifnomalariga foizli chegirma (data.js: readSale) va
//     ommaviy xabar; tasdiqlangandagina yoqiladi, o'sha kuni 23:59 da o'zi tugaydi. /aksiya stop — to'xtatish.
//   • Qoralamasi yo'qlarga (botga kirib, yaratishni boshlamagan yoki savollar o'rtasida qolgan) — BITTA eslatma:
//     oxirgi faolligidan 2 soat o'tgach, 24 soat ichida (leads.json → nudgedAt). Eskilarga yuborilmaydi.
//
// Holat: <DATA_DIR>/crm.json — adminning joriy amali (kimga yozyapti / qaysi guruhga xabar). Eslatma bosqichi — meta.followup.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, listSites, readSite, updateMeta, readLeads, markLeadBlocked, updateLead, promoAmount, promoOf, ownPromo, saleFor, readSale, writeSale, percentOff, STATUS } from './data.js';
import { wizardStates, stepsLeft, DESIGNS, BDESIGNS } from './bot-wizard.js';
import { track } from './funnel.js';
import { tg, tgUpload, adminIds, isAdmin, previewButton, siteUrlOf, fmtSum, fmtWhen, PRICE } from './telegram.js';
import { shotFile } from './demos.js';
import { validateConfig, MONTHS } from '../src/lib/config.js';
import { isNewYear } from '../src/lib/newyear.js';
import { findEvent } from '../src/lib/events.js';

const env = (k, d = '') => (process.env[k] || d).trim();
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const FOLLOWUP = () => env('FOLLOWUP', '1') !== '0';
const PROMO = () => Math.max(0, Number(env('FOLLOWUP_DISCOUNT', '10000').replace(/\D/g, '')) || 0);
const PAGE = 10;
const HOUR = 3600e3;
const STAGE_AFTER = [2 * HOUR, 22 * HOUR, 46 * HOUR]; // 1-bosqich — oxirgi o'zgarishdan, keyingilari — oldingi eslatmadan

// bot.js dan: send, siteTotal, payInstructions, namesOf, log (aylana import bo'lmasligi uchun)
let D = null;
export const setupCrm = (deps) => (D = deps);

/* ------------------------------------ Yordamchilar ------------------------------------ */
const tashkentHour = (t = Date.now()) => (new Date(t).getUTCHours() + 5) % 24;
// Telegram ismlari ko'pincha bezakli (𝐓𝐚𝐛𝐫𝐢𝐤 · ‘°ºø•❤️•Ism · Ism_Familiya) — oddiy harflarga keltirib, birinchi so'z olinadi
const firstName = (owner) => {
  const w = String(owner?.name || '').normalize('NFKC').split(/[^\p{L}]+/u).find((x) => x.length >= 3) || '';
  return w.length <= 20 ? w.charAt(0).toUpperCase() + w.slice(1) : '';
};
const evOf = (c) => (isNewYear(c) ? { icon: '🎄', title: 'Yangi yil tabrigi' } : c.person ? { icon: '🎂', title: 'Tug‘ilgan kun' } : findEvent(c.eventType));
const prettyDate = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? `${d}-${MONTHS[m - 1]} ${y}` : '';
};
const daysLeft = (c) => {
  const t = Date.parse(`${c.event?.date || ''}T00:00:00+05:00`);
  return Number.isFinite(t) ? Math.ceil((t - Date.now()) / 86400e3) : null;
};
const urgency = (c) => {
  const n = daysLeft(c);
  if (!n || n < 1) return '';
  if (isNewYear(c)) return n <= 14 ? `\n⏳ Yangi yilga <b>${n} kun</b> qoldi — tabrikni oldindan yuborsangiz, bayram kayfiyati ertaroq boshlanadi 🎄` : '';
  const what = c.person ? 'Bayramingizga' : 'To‘yingizga';
  if (n <= 21) return `\n⏳ ${what} <b>${n} kun</b> qoldi — mehmonlar rejalarini oldindan tuzishadi, taklifnomani ertaroq yuborgan ma’qul.`;
  return `\n📅 ${what} ${n} kun qoldi — taklifnomani erta yuborsangiz, mehmonlar o‘sha kunni band qilib qo‘yishadi.`;
};
const STATUS_ICON = { draft: '📝', awaiting: '💳', receipt: '🧾', paid: '✅', rejected: '⚠️' };
const isUnpaid = (s) => [STATUS.draft, STATUS.awaiting].includes(s.meta.status);

async function tryTg(method, body) {
  try {
    return { ok: true, res: await tg(method, body) };
  } catch (err) {
    const blocked = /blocked|deactivated|chat not found|user is deactivated/i.test(err.message) || err.code === 403;
    return { ok: false, blocked, err };
  }
}

/* ------------------------------------ Vaqtinchalik xabarlar ------------------------------------ */
// Adminga "Eslatmalar yuborildi" va undan ochilgan matnlar chatni to'ldirmasin — NOTICE_TTL dan keyin o'chiriladi.
// Ro'yxat diskda: bot qayta ishga tushsa ham yo'qolmaydi. Telegram faqat 48 soatgacha bo'lgan xabarni o'chirtiradi.
const NOTICE_TTL = 3 * HOUR;
const expireFile = () => path.join(DATA_DIR(), 'expire.json');
function readExpire() {
  try {
    return JSON.parse(fs.readFileSync(expireFile(), 'utf8'));
  } catch {
    return [];
  }
}
function writeExpire(list) {
  fs.writeFileSync(`${expireFile()}.tmp`, JSON.stringify(list));
  fs.renameSync(`${expireFile()}.tmp`, expireFile());
}
async function sendTemp(body, now = Date.now()) {
  const r = await tryTg('sendMessage', body);
  if (r.ok) writeExpire([...readExpire(), { chat: body.chat_id, id: r.res.message_id, at: now + NOTICE_TTL }]);
  return r;
}
/** Muddati o'tgan xabarlarni o'chirish (bot.js asosiy siklidan) */
export async function sweepExpired(now = Date.now()) {
  for (const e of readExpire().filter((x) => x.at <= now)) {
    const r = await tryTg('deleteMessage', { chat_id: e.chat, message_id: e.id });
    // Tarmoq xatosi yoki "sekinroq" javobi — keyingi safar; qolgan xatolarda (allaqachon o'chirilgan) qayta urinilmaydi
    if (!r.ok && (!r.err.code || r.err.retryAfter || r.err.code >= 500)) continue;
    writeExpire(readExpire().filter((x) => x.id !== e.id || x.chat !== e.chat));
  }
}

/* ------------------------------------ Eslatmalar ------------------------------------ */
function followupMessage(s, stage) {
  const c = s.config;
  const name = firstName(s.meta.owner);
  // Ism bo'lsa — "Dilnoza, taklifnomangiz…", bo'lmasa — "Taklifnomangiz…"
  const hi = (rest) => (name ? `${esc(name)}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1));
  const ready = !validateConfig(c).length;
  const ev = evOf(c);
  const names = D.namesOf(c).replace(/^\s*&\s*|\s*&\s*$/g, '').trim();
  const what = `${ev.icon} ${names ? `<b>${esc(names)}</b> — ` : ''}${esc(ev.title)}${c.event?.date ? ` · ${prettyDate(c.event.date)}` : ''}`;
  const view = previewButton('👀 Taklifnomani ko‘rish', s.slug);
  const btnView = view ? [view] : null;
  const btnPay = [{ text: stage === 2 && promoAmount(s) ? `💳 ${fmtSum(D.siteTotal(s))} ga to‘lash` : '💳 To‘lov qilish', callback_data: `pay:${s.slug}` }];
  const btnGo = [{ text: '✏️ Davom ettirish', callback_data: `wz:show:${s.slug}` }];
  // Yangi yil tabrigi: chegirmasiz, o'z matni bilan
  if (isNewYear(c)) {
    const nyView = previewButton('👀 Tabrikni koʻrish', s.slug);
    const nyKb = { reply_markup: { inline_keyboard: [nyView ? [nyView] : null, ready ? [{ text: '💳 Toʻlov qilish', callback_data: `pay:${s.slug}` }] : btnGo].filter(Boolean) } };
    if (stage === 1)
      return [
        `🎄 <b>${hi('tabrigingiz tayyor turibdi')}!</b>\n\n${what}\n\nToʻlovdan keyin havola <b>1 daqiqada</b> keladi — uni yaqiningizga yuborasiz va u ochganda tabrik jonlanadi ✨` + urgency(c),
        nyKb,
      ];
    return [`🤍 <b>${hi('tabrigingiz hali ham kutyapti')}</b>\n\n${what}\n\nSavol yoki istak boʻlsa — shu yerga yozing, admin javob beradi.` + urgency(c), nyKb];
  }
  const kb = (...rows) => ({ reply_markup: { inline_keyboard: rows.filter(Boolean) } });

  if (stage === 1) {
    if (!ready) {
      const miss = [...new Set(validateConfig(c).map((e) => /\(([^)]+)\)/.exec(e)?.[1] || ''))].filter(Boolean).slice(0, 3).join(', ');
      return [
        `✍️ <b>${hi('taklifnomangiz deyarli tayyor')}!</b>\n\n${what}\n\nFaqat bir nechta ma’lumot qoldi${miss ? `: <b>${esc(miss)}</b>` : ''}. ` +
          `1 daqiqada tugatamiz — keyin tayyor taklifnomangizni darhol ko‘rasiz 👇`,
        kb(btnGo),
      ];
    }
    return [
      `💌 <b>${hi('taklifnomangiz tayyor turibdi')}!</b>\n\n${what}\n\n` +
        `Mehmonlaringiz havolani ochishi bilan taklifnoma jonlanadi — bunday taklifni ular uzoq eslab qolishadi ✨\n\n` +
        `Faqat <b>bitta qadam</b> qoldi: to‘lovdan keyin sayt havolasi <b>1 daqiqada</b> keladi va uni darhol Telegram, WhatsApp, Instagram yoki SMS orqali mehmonlaringizga yuborasiz 📲` +
        urgency(c),
      kb(btnView, btnPay),
    ];
  }
  if (stage === 2) {
    const special = promoOf(s);
    if (!special) return followupMessage(s, 3);
    const promo = special.amount;
    const full = D.siteTotal(s) + promo;
    const left = Math.min(24, Math.max(1, Math.round((Date.parse(special.until) - Date.now()) / HOUR)));
    return [
      `🎁 <b>${hi('siz uchun maxsus sovg‘a')}!</b>\n\n${what}\n\n` +
        `Taklifnomangizga <b>${fmtSum(promo)} chegirma</b>${special.sale ? '' : ` — faqat ${left} soat`}:\n<s>${fmtSum(full)}</s> → <b>${fmtSum(full - promo)}</b>\n\n` +
        `⏰ Taklif <b>${fmtWhen(Date.parse(special.until))}</b> gacha amal qiladi.` +
        urgency(c),
      kb(btnView, ready ? btnPay : btnGo),
    ];
  }
  const proof = listSites().filter((x) => x.meta.status === STATUS.paid && Date.now() - Date.parse(x.meta.paidAt || 0) < 30 * 86400e3).length;
  return [
    `🤍 <b>${hi('taklifnomangiz hali ham sizni kutyapti')}</b>\n\n${what}\n\n` +
      `Biror narsa yoqmadimi yoki savolingiz bormi? <b>Shu yerga yozing</b> — admin shaxsan javob beradi va istagingizga moslab beradi.` +
      (proof >= 5 ? `\n\n💍 Shu oyda <b>${proof} ta</b> oila taklifnomasini biz bilan yaratdi.` : '') +
      urgency(c),
    kb(btnView, ready ? btnPay : btnGo),
  ];
}

/** Eslatma yuborish (stage: 1–3). Chegirma bosqichida chegirma shu yerda beriladi. */
async function sendFollowup(s, stage, { manual = false } = {}) {
  if (stage === 2 && PROMO() && !promoAmount(s) && !s.meta.noDiscount) {
    updateMeta(s.slug, (m) => ({ ...m, promo: { amount: PROMO(), until: new Date(Date.now() + 24 * HOUR).toISOString(), by: manual ? 'admin' : 'eslatma' } }));
    s = readSite(s.slug);
  }
  const [text, extra] = followupMessage(s, stage);
  const r = await tryTg('sendMessage', { chat_id: s.meta.owner.id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  // Adminga ko'rsatish uchun yuborilgan matn ham saqlanadi
  const buttons = extra.reply_markup.inline_keyboard.flat().map((b) => b.text);
  updateMeta(s.slug, (m) => ({
    ...m,
    followup: {
      ...(m.followup || {}),
      stage: Math.max(m.followup?.stage || 0, stage),
      at: new Date().toISOString(),
      ...(r.ok ? { text, buttons, sentStage: stage } : {}),
      ...(r.blocked ? { blocked: true } : {}),
    },
  }));
  if (r.blocked) markLeadBlocked(s.meta.owner.id);
  return r;
}

/* ------------------------- Qoralamasi yo'qlarga bitta eslatma ------------------------- */
const NUDGE_AFTER = 2 * HOUR;
const NUDGE_WINDOW = 24 * HOUR;

function nudgeMessage(lead, w) {
  const name = firstName(lead);
  const hi = (rest) => (name ? `${esc(name)}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1));
  const kb = (...rows) => ({ reply_markup: { inline_keyboard: rows } });
  if (w) {
    const left = stepsLeft(w);
    return [
      `✍️ <b>${hi('taklifnomangiz yarim yo‘lda qoldi')}</b>\n\n` +
        `${left ? `Yana <b>${left} ta</b> qisqa savol` : 'Bir necha qisqa savol'} — keyin tayyor taklifnomangizni <b>bepul</b> ko‘rasiz 👀\n` +
        `Yoqmasa, hech narsa to‘lamaysiz.`,
      kb([{ text: '▶️ Davom ettirish', callback_data: 'wz:resume' }]),
    ];
  }
  // Reklamada ko'rgan dizayn (?start=ig_osmon) — shu dizaynda boshlanadi
  const src = String(lead.src || '');
  const tpl = [...DESIGNS, ...BDESIGNS].map(([id]) => id).find((id) => src === id || src.endsWith(`_${id}`) || src.endsWith(`-${id}`)) || '';
  return [
    `👋 <b>${hi('o‘z taklifnomangizni ko‘rib chiqdingizmi?')}</b>\n\n` +
      `Ismlar va sanani yozasiz — <b>2–3 daqiqada</b> taklifnomangiz tayyor bo‘ladi va uni avval <b>bepul</b> ko‘rasiz. Yoqsa, keyin to‘laysiz 🙂`,
    kb([{ text: '✨ Bepul yaratib ko‘rish', callback_data: `new:${tpl}` }], [{ text: '👀 Namunalar', callback_data: 'demos' }]),
  ];
}

/** Botga kirib, taklifnoma yaratmaganlarga (boshlamagan yoki savollarda qolgan) — bir marta, 2–24 soat oralig'ida */
export async function runNudges({ now = Date.now() } = {}) {
  const leads = readLeads();
  const owners = new Set(listSites().map((s) => String(s.meta.owner?.id || '')));
  const wiz = wizardStates();
  let sent = 0;
  for (const [id, lead] of Object.entries(leads)) {
    if (lead.nudgedAt || lead.blocked || owners.has(id) || isAdmin(id)) continue;
    const w = wiz[id] && !wiz[id].edit ? wiz[id] : null;
    const last = Math.max(Date.parse(lead.at || '') || 0, Date.parse(lead.lastAt || '') || 0, w?.at || 0);
    if (!last || now - last < NUDGE_AFTER || now - last >= NUDGE_WINDOW) continue;
    const [text, extra] = nudgeMessage(lead, w);
    const r = await tryTg('sendMessage', { chat_id: id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
    updateLead(id, { nudgedAt: new Date(now).toISOString() }); // muvaffaqiyatsiz bo'lsa ham — qayta urinilmaydi
    if (r.blocked) markLeadBlocked(id);
    if (r.ok) {
      sent++;
      track(id, 'nudge', w ? { k: 'wizard', s: w.step } : { k: 'start' });
    } else D?.log?.(`! eslatma (boshlamagan) yuborilmadi (${id}): ${r.err?.message}`);
  }
  if (sent) D?.log?.(`👋 boshlamaganlarga eslatma: ${sent}`);
  return sent;
}

/** Har 10 daqiqada chaqiriladi (bot.js asosiy sikli) */
export async function runFollowups(st, { now = Date.now(), force = false } = {}) {
  if (!FOLLOWUP() || !D) return;
  if (!force && now - (st.lastFollowup || 0) < 10 * 60e3) return;
  st.lastFollowup = now;
  const h = tashkentHour(now);
  if (!force && (h < 9 || h >= 21)) return;
  await runNudges({ now }).catch((e) => D.log(`! eslatma (boshlamagan): ${e.message}`));
  const all = listSites();
  const paidOwners = new Set(all.filter((s) => [STATUS.paid, STATUS.receipt].includes(s.meta.status)).map((s) => String(s.meta.owner?.id)));
  // Har bir egasining eng oxirgi to'lanmagan taklifnomasi
  const latest = new Map();
  for (const s of all) {
    const id = String(s.meta.owner?.id || '');
    if (!id || !isUnpaid(s) || paidOwners.has(id) || isAdmin(id)) continue;
    const prev = latest.get(id);
    if (!prev || String(s.meta.createdAt) > String(prev.meta.createdAt)) latest.set(id, s);
  }
  const sent = [];
  const sentSlugs = [];
  for (const s of latest.values()) {
    const f = s.meta.followup || {};
    if (f.blocked || (f.stage || 0) >= 3) continue;
    const stage = (f.stage || 0) + 1;
    const since = Date.parse(stage === 1 ? s.meta.updatedAt || s.meta.createdAt : f.at);
    if (!(now - since >= STAGE_AFTER[stage - 1])) continue;
    const r = await sendFollowup(s, stage);
    if (r.ok) {
      sent.push(`${stage}-eslatma → ${esc(D.namesOf(s.config))} (${esc(firstName(s.meta.owner))})`);
      sentSlugs.push(s);
    }
    else D.log(`! eslatma yuborilmadi (${s.slug}): ${r.err?.message}`);
  }
  if (sent.length) {
    for (const id of adminIds()) {
      await sendTemp({
        chat_id: id,
        text: `📨 <b>Eslatmalar yuborildi (${sent.length})</b>\n${sent.join('\n')}\n\nNima yuborilganini ko‘rish uchun bosing 👇\n<i>Bu xabar ${NOTICE_TTL / HOUR} soatdan keyin o‘chadi</i>`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: sentSlugs.slice(0, 20).map((x) => [{ text: `📄 ${D.namesOf(x.config)}`.slice(0, 60), callback_data: `m:t:${x.slug}` }]) },
      }, now);
    }
  }
}

/* ------------------------------------ Admin holati ------------------------------------ */
const crmFile = () => path.join(DATA_DIR(), 'crm.json');
function loadCrm() {
  try {
    return JSON.parse(fs.readFileSync(crmFile(), 'utf8'));
  } catch {
    return {};
  }
}
function setMode(adminId, mode) {
  const all = loadCrm();
  if (mode) all[String(adminId)] = { ...mode, at: Date.now() };
  else delete all[String(adminId)];
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  fs.writeFileSync(`${crmFile()}.tmp`, JSON.stringify(all));
  fs.renameSync(`${crmFile()}.tmp`, crmFile());
}
const getMode = (adminId) => {
  const m = loadCrm()[String(adminId)];
  return m && Date.now() - m.at < 6 * HOUR ? m : null;
};

/* ------------------------------------ Guruhlar ------------------------------------ */
const SEGMENTS = {
  draft: '📝 Qoralamalar',
  awaiting: '💳 To‘lov kutilmoqda',
  receipt: '🧾 Chek tekshiruvda',
  paid: '✅ To‘laganlar',
  lead: '👤 Faqat kirganlar',
};
function data() {
  const sites = listSites().filter((s) => s.meta.owner?.id && !isAdmin(s.meta.owner.id));
  const leads = readLeads();
  const owners = new Set(sites.map((s) => String(s.meta.owner.id)));
  return { sites, leads, owners };
}
function segmentItems(seg, d = data()) {
  if (seg === 'lead') {
    return Object.entries(d.leads)
      .filter(([id]) => !d.owners.has(id) && !isAdmin(id))
      .sort((a, b) => (String(a[1].at) < String(b[1].at) ? 1 : -1))
      .map(([id, l]) => ({ kind: 'lead', id, l }));
  }
  const want = seg === 'awaiting' ? [STATUS.awaiting, STATUS.rejected] : [seg];
  return d.sites
    .filter((s) => want.includes(s.meta.status))
    .sort((a, b) => (String(a.meta.createdAt) < String(b.meta.createdAt) ? 1 : -1))
    .map((s) => ({ kind: 'site', s }));
}
/** Ommaviy xabar oluvchilari (bloklaganlarsiz) */
function audience(seg) {
  const d = data();
  const blocked = (id) => d.leads[id]?.blocked;
  let ids = [];
  if (seg === 'all') ids = [...new Set([...Object.keys(d.leads), ...d.owners])];
  else if (seg === 'lead') ids = Object.keys(d.leads).filter((id) => !d.owners.has(id));
  else {
    const paid = new Set(d.sites.filter((s) => s.meta.status === STATUS.paid).map((s) => String(s.meta.owner.id)));
    if (seg === 'paid') ids = [...paid];
    if (seg === 'nopaid') ids = [...new Set([...Object.keys(d.leads), ...d.owners])].filter((id) => !paid.has(id));
    if (seg === 'unpaid') ids = [...new Set(d.sites.filter((s) => s.meta.status !== STATUS.paid && !paid.has(String(s.meta.owner.id))).map((s) => String(s.meta.owner.id)))];
  }
  return ids.filter((id) => !isAdmin(id) && !blocked(id));
}
const BC_SEGMENTS = { all: '👥 Hammaga', unpaid: '📝 To‘lamaganlarga (taklifnoma boshlagan)', paid: '✅ To‘laganlarga', lead: '👤 Faqat kirganlarga' };

/* ------------------------------------ Ekranlar ------------------------------------ */
async function show(cb, chatId, text, keyboard) {
  const extra = { parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: keyboard } };
  if (cb?.message) {
    const r = await tryTg('editMessageText', { chat_id: chatId, message_id: cb.message.message_id, text, ...extra });
    if (r.ok || /not modified/.test(r.err?.message || '')) return;
  }
  await tryTg('sendMessage', { chat_id: chatId, text, ...extra });
}

export async function crmOverview(chatId, cb = null) {
  const d = data();
  const n = (seg) => segmentItems(seg, d).length;
  const leads = Object.values(d.leads);
  const since = (days) => leads.filter((l) => Date.now() - Date.parse(l.at) < days * 86400e3).length;
  const text =
    `👥 <b>Mijozlar</b>\n\n` +
    `Botga kelganlar: <b>${leads.length}</b> (bugun ${since(1)}, 7 kunda ${since(7)})\n` +
    Object.entries(SEGMENTS)
      .map(([k, t]) => `${t}: <b>${n(k)}</b>`)
      .join('\n') +
    `\n🚫 Botni bloklagan: ${leads.filter((l) => l.blocked).length}\n\n` +
    `Eslatmalar: ${FOLLOWUP() ? `yoqiq ✅ (2-bosqichda ${fmtSum(PROMO())} chegirma)` : 'o‘chiq'}`;
  await show(cb, chatId, text, [
    [{ text: `${SEGMENTS.draft} (${n('draft')})`, callback_data: 'm:s:draft:0' }, { text: `${SEGMENTS.awaiting.split(' ')[0]} Kutilmoqda (${n('awaiting')})`, callback_data: 'm:s:awaiting:0' }],
    [{ text: `${SEGMENTS.receipt.split(' ')[0]} Chek (${n('receipt')})`, callback_data: 'm:s:receipt:0' }, { text: `${SEGMENTS.paid} (${n('paid')})`, callback_data: 'm:s:paid:0' }],
    [{ text: `${SEGMENTS.lead} (${n('lead')})`, callback_data: 'm:s:lead:0' }],
    [{ text: '📣 Ommaviy xabar', callback_data: 'm:b' }],
  ]);
}

async function crmList(chatId, seg, page, cb) {
  const items = segmentItems(seg);
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const slice = items.slice(page * PAGE, page * PAGE + PAGE);
  const rows = slice.map((it) => {
    if (it.kind === 'lead') {
      const who = it.l.name || (it.l.username ? `@${it.l.username}` : `ID ${it.id}`);
      return [{ text: `👤 ${who} · ${it.l.src} · ${String(it.l.at).slice(5, 10)}`.slice(0, 60), callback_data: `m:l:${it.id}` }];
    }
    const s = it.s;
    const f = s.meta.followup?.stage ? ` · 📨${s.meta.followup.stage}` : '';
    return [{ text: `${STATUS_ICON[s.meta.status] || ''} ${D.namesOf(s.config)} · ${firstName(s.meta.owner)}${f}`.slice(0, 60), callback_data: `m:c:${s.slug}` }];
  });
  const nav = [];
  if (page > 0) nav.push({ text: '◀️', callback_data: `m:s:${seg}:${page - 1}` });
  nav.push({ text: '🔙 Orqaga', callback_data: 'm:o' });
  if (page < pages - 1) nav.push({ text: '▶️', callback_data: `m:s:${seg}:${page + 1}` });
  const text =
    `${SEGMENTS[seg]} — <b>${items.length}</b>${pages > 1 ? ` (${page + 1}/${pages})` : ''}\n` +
    (items.length ? 'Mijozni tanlang 👇' : 'Hozircha hech kim yo‘q.') +
    (seg === 'draft' || seg === 'awaiting' ? '\n<i>📨N — nechanchi eslatma yuborilgan</i>' : '');
  await show(cb, chatId, text, [...rows, nav]);
}

async function crmCard(chatId, slug, cb) {
  const s = readSite(slug);
  if (!s) return show(cb, chatId, 'Taklifnoma topilmadi (o‘chirilgan bo‘lishi mumkin).', [[{ text: '🔙 Orqaga', callback_data: 'm:o' }]]);
  const c = s.config;
  const o = s.meta.owner || {};
  const lead = readLeads()[String(o.id)] || {};
  const ev = evOf(c);
  const errors = validateConfig(c);
  const f = s.meta.followup || {};
  const special = promoOf(s);
  const promo = special?.amount || 0;
  const text =
    `${ev.icon} <b>${esc(D.namesOf(c))}</b> — ${esc(ev.title)}\n` +
    `📅 ${prettyDate(c.event?.date)}${c.event?.time ? `, ${esc(c.event.time)}` : ''} · ${esc(c.venue?.name || '')}\n` +
    `Holat: ${STATUS_ICON[s.meta.status] || ''} ${esc(s.meta.status)}${errors.length && s.meta.status !== STATUS.paid ? ` · ⚠️ to‘ldirilmagan: ${esc(errors[0])}` : ''}\n` +
    `💰 ${fmtSum(D.siteTotal(s))}${promo ? ` (🎁 −${fmtSum(promo)}${special.locked ? '' : `, ${fmtWhen(Date.parse(special.until))} gacha`})` : ''}\n\n` +
    `👤 ${esc(o.name || '')}${o.username ? ` (@${esc(o.username)})` : ''} · ID <code>${o.id}</code>\n` +
    `📈 Manba: ${esc(s.meta.source || lead.src || 'organik')} · yaratilgan: ${String(s.meta.createdAt || '').slice(0, 10)}\n` +
    `📨 Eslatmalar: ${f.stage ? `${f.stage}/3 (oxirgisi ${String(f.at).slice(0, 16).replace('T', ' ')})` : 'hali yo‘q'}${f.blocked ? ' · 🚫 botni bloklagan' : ''}` +
    (s.meta.status === STATUS.paid ? `\n🔗 ${siteUrlOf(slug)}` : '');
  const view = previewButton('👀 Ko‘rish', slug, { paid: s.meta.status === STATUS.paid });
  const rows = [[{ text: '✍️ Xabar yozish', callback_data: `m:w:${o.id}` }]];
  if (f.stage) rows.push([{ text: `📄 Yuborilgan eslatma (${f.sentStage || f.stage}-chi)`, callback_data: `m:t:${slug}` }]);
  if (s.meta.status !== STATUS.paid && s.meta.status !== STATUS.receipt) {
    rows[0].push({ text: '⏰ Eslatma yuborish', callback_data: `m:r:${slug}` });
    rows.push([
      { text: promo ? '🎁 Chegirma bor' : `🎁 ${fmtSum(PROMO() || 10000)} chegirma (24 soat)`, callback_data: `m:p:${slug}` },
      { text: '💳 To‘lov ma’lumoti', callback_data: `m:y:${slug}` },
    ]);
  }
  if (view) rows.push([view]);
  rows.push([{ text: '🔙 Orqaga', callback_data: `m:s:${s.meta.status === STATUS.rejected ? 'awaiting' : s.meta.status}:0` }]);
  await show(cb, chatId, text, rows);
}

async function leadCard(chatId, id, cb) {
  const l = readLeads()[String(id)];
  if (!l) return show(cb, chatId, 'Topilmadi.', [[{ text: '🔙 Orqaga', callback_data: 'm:o' }]]);
  await show(
    cb,
    chatId,
    `👤 <b>${esc(l.name || 'Ismi noma’lum')}</b>${l.username ? ` (@${esc(l.username)})` : ''}\nID <code>${id}</code>\n` +
      `📈 Manba: ${esc(l.src)} · keldi: ${String(l.at).slice(0, 16).replace('T', ' ')}` +
      (l.lastAt ? `\n🕐 Oxirgi faollik: ${String(l.lastAt).slice(0, 16).replace('T', ' ')}` : '') +
      (l.blocked ? '\n🚫 Botni bloklagan' : '') +
      `\n\nTaklifnoma boshlamagan. Yozib, nima to‘xtatganini so‘rang yoki namunalarni yuboring.`,
    [[{ text: '✍️ Xabar yozish', callback_data: `m:w:${id}` }], [{ text: '🔙 Orqaga', callback_data: 'm:s:lead:0' }]],
  );
}

async function broadcastMenu(chatId, cb) {
  const rows = Object.entries(BC_SEGMENTS).map(([k, t]) => [{ text: `${t} — ${audience(k).length}`, callback_data: `m:bs:${k}` }]);
  rows.push([{ text: '🔙 Orqaga', callback_data: 'm:o' }]);
  await show(cb, chatId, '📣 <b>Ommaviy xabar</b>\n\nKimga yuboramiz? (botni bloklaganlar hisobga olinmaydi)', rows);
}

/* ------------------------------------ Ommaviy yuborish ------------------------------------ */
/* ------------------------------------ Aksiya (ommaviy chegirma) ------------------------------------ */
const AKSIYA_USAGE =
  '🎁 <b>Aksiya</b> — to‘lov qilmagan (qoralamasi bor) mijozlarga vaqtinchalik narx.\n\n' +
  'Masalan: <code>/aksiya 45000 24</code> — 24 soat davomida narx 45 000 so‘m.\n' +
  'Avval namunani ko‘rasiz, keyin tasdiqlaysiz.\n\n' +
  '📣 <b>Umumiy aksiya</b> — hamma to‘y taklifnomalariga foizli chegirma va ommaviy xabar:\n' +
  '<code>/aksiya 50% 03.01</code> — 3-yanvar 23:59 gacha narx yarmiga tushadi.\n' +
  '<code>/aksiya stop</code> — umumiy aksiyani hozir to‘xtatish.';

const AKSIYA_STATUS = { all: [STATUS.draft, STATUS.awaiting, STATUS.rejected], pay: [STATUS.awaiting, STATUS.rejected] };
const baseOf = (s) => s.meta.price || PRICE();
/** Aksiyasiz to'liq summa (video qo'shimchasi va kanal chegirmasi bilan) */
const fullTotal = (s) => D.siteTotal(s) + promoAmount(s);

/** Aksiya oluvchilar: har bir egasining eng oxirgi to'lanmagan taklifnomasi (to'y sanasi o'tganlar, bloklaganlar, to'laganlar — yo'q).
 *  seg: all — qoralamasi bor hamma; pay — to'lov oynasini ochib, to'lamaganlar. */
function aksiyaTargets(price, seg = 'all', now = Date.now()) {
  const all = listSites();
  const leads = readLeads();
  const done = new Set(all.filter((s) => [STATUS.paid, STATUS.receipt].includes(s.meta.status)).map((s) => String(s.meta.owner?.id)));
  const today = new Date(now + 5 * HOUR).toISOString().slice(0, 10); // Toshkent
  const latest = new Map();
  for (const s of all) {
    const id = String(s.meta.owner?.id || '');
    if (!id || isAdmin(id) || done.has(id) || leads[id]?.blocked || s.meta.followup?.blocked || s.meta.noDiscount) continue;
    if (!AKSIYA_STATUS.all.includes(s.meta.status)) continue;
    if (s.config.event?.date && s.config.event.date < today) continue;
    const prev = latest.get(id);
    if (!prev || String(s.meta.createdAt) > String(prev.meta.createdAt)) latest.set(id, s);
  }
  return [...latest.values()].filter((s) => AKSIYA_STATUS[seg].includes(s.meta.status) && baseOf(s) > price);
}

/** Mijozga aksiya xabari; total — aksiya bilan to'lanadigan summa */
function aksiyaMessage(s, total, until, hours) {
  const c = s.config;
  const name = firstName(s.meta.owner);
  const hi = (rest) => (name ? `${esc(name)}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1));
  const ev = evOf(c);
  const names = D.namesOf(c).replace(/^\s*&\s*|\s*&\s*$/g, '').trim();
  const what = `${ev.icon} ${names ? `<b>${esc(names)}</b> — ` : ''}${esc(ev.title)}${c.event?.date ? ` · ${prettyDate(c.event.date)}` : ''}`;
  const full = fullTotal(s);
  const ready = !validateConfig(c).length;
  const view = previewButton('👀 Taklifnomani ko‘rish', s.slug);
  const rows = [];
  if (view) rows.push([view]);
  rows.push(ready ? [{ text: `💳 ${fmtSum(total)} ga to‘lash`, callback_data: `pay:${s.slug}` }] : [{ text: '✏️ Davom ettirish', callback_data: `wz:show:${s.slug}` }]);
  return [
    `🎁 <b>${hi('siz uchun maxsus taklif!')}</b>\n\n` +
      `Botimizdan foydalanuvchilar ko‘paydi — ishonchingiz uchun rahmat 🤍 Shu munosabat bilan taklifnomangizni <b>${hours} soat</b> davomida arzonroq olishingiz mumkin:\n\n` +
      `${what}\n\n<s>${fmtSum(full)}</s> → <b>${fmtSum(total)}</b>\n\n` +
      `⏰ Taklif <b>${fmtWhen(until)}</b> gacha amal qiladi.\n` +
      `To‘lovdan keyin sayt havolasi 1–2 daqiqada keladi va uni darhol mehmonlaringizga yuborasiz 📲` +
      urgency(c),
    { reply_markup: { inline_keyboard: rows } },
  ];
}

async function aksiyaPreview(chatId, price, hours) {
  const all = aksiyaTargets(price, 'all');
  const pay = aksiyaTargets(price, 'pay');
  if (!all.length) return tryTg('sendMessage', { chat_id: chatId, text: 'Aksiya uchun mos mijoz yo‘q (to‘lov qilmagan, qoralamasi bor, to‘yi o‘tmagan).' });
  setMode(chatId, { mode: 'aksiya', price, hours });
  const sample = pay[0] || all[0];
  const [text] = aksiyaMessage(sample, Math.max(0, fullTotal(sample) - (baseOf(sample) - price)), Date.now() + hours * HOUR, hours);
  await tryTg('sendMessage', { chat_id: chatId, text: `👇 <b>Namuna</b> (${esc(sample.meta.owner?.name || '')} uchun):\n\n——————\n${text}`, parse_mode: 'HTML', disable_web_page_preview: true });
  const rows = [[{ text: `✅ Hammasiga (${all.length})`, callback_data: 'm:ak:all' }]];
  if (pay.length && pay.length < all.length) rows.push([{ text: `💳 Faqat to‘lov oynasini ochganlarga (${pay.length})`, callback_data: 'm:ak:pay' }]);
  rows.push([{ text: '❌ Bekor', callback_data: 'm:x' }]);
  await tryTg('sendMessage', {
    chat_id: chatId,
    text:
      `🎁 <b>Aksiya: ${fmtSum(price)}, ${hours} soat</b>\n\n` +
      `Taklifnomasi bor, lekin to‘lov qilmaganlar: <b>${all.length} kishi</b>\n` +
      `• shundan to‘lov oynasini ochib, to‘lamaganlar: <b>${pay.length}</b>\n` +
      `• qolganlari taklifnomani yaratib, «To‘lov» tugmasini bosmaganlar\n\n` +
      `To‘yi o‘tib ketganlar, to‘lagan / chek yuborganlar va botni bloklaganlar chiqarildi.\n` +
      `Har biriga shaxsiy chegirma yoziladi: to‘lov sahifasini shu muddatda ochsa, narx keyin ham saqlanadi.\n\nKimga yuboramiz?`,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: rows },
  });
}

async function runAksiya(adminId, { price, hours, seg = 'all' }) {
  const now = Date.now();
  const until = now + hours * HOUR;
  const list = aksiyaTargets(price, seg, now);
  broadcasting = true;
  let ok = 0;
  let blocked = 0;
  let fail = 0;
  try {
    for (const t of list) {
      const amount = baseOf(t) - price;
      updateMeta(t.slug, (m) => ({
        ...m,
        // Admin avval bundan kattaroq chegirma bergan bo'lsa — o'shanisi qoladi
        promo: (ownPromo(m)?.amount || 0) >= amount ? m.promo : { amount, until: new Date(until).toISOString(), by: 'aksiya' },
        // Kunlik eslatmalar shu xabardan keyin hisoblanadi (bir kunda ikki xabar ketmasin)
        followup: { ...(m.followup || {}), stage: Math.max(m.followup?.stage || 0, 1), at: new Date(now).toISOString() },
      }));
      const s = readSite(t.slug);
      const [text, extra] = aksiyaMessage(s, D.siteTotal(s), promoAmount(s) > amount ? Date.parse(promoOf(s).until) : until, hours);
      const r = await tryTg('sendMessage', { chat_id: s.meta.owner.id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
      if (r.ok) {
        ok++;
        track(s.meta.owner.id, 'aksiya', { slug: s.slug, price });
      } else {
        fail++;
        if (r.blocked) {
          blocked++;
          markLeadBlocked(s.meta.owner.id);
          updateMeta(s.slug, (m) => ({ ...m, followup: { ...(m.followup || {}), blocked: true } }));
        }
        if (r.err?.retryAfter) await new Promise((res) => setTimeout(res, r.err.retryAfter * 1000));
      }
      await new Promise((res) => setTimeout(res, Number(env('BROADCAST_DELAY_MS', '60'))));
    }
  } finally {
    broadcasting = false;
  }
  D.log(`🎁 aksiya ${price} / ${hours} soat: ${ok} ta yuborildi, ${fail} ta yetmadi`);
  await tryTg('sendMessage', {
    chat_id: adminId,
    text:
      `🎁 <b>Aksiya yuborildi:</b> ${ok} ta${fail ? `\n❌ Yetib bormadi: ${fail} ta${blocked ? ` (${blocked} tasi botni bloklagan)` : ''}` : ''}\n\n` +
      `Natijani /voronka da ko‘rasiz (🎁 Aksiya qatori). Cheklar odatdagidek sizga keladi.`,
    parse_mode: 'HTML',
  });
}

/* ------------------------------------ Umumiy aksiya (/aksiya 50% 03.01) ------------------------------------ */
/** "03.01" → shu kun 23:59:59 (Toshkent); o'tib ketgan sana — keyingi yil. Noto'g'ri bo'lsa — NaN */
export function saleUntil(dm, now = Date.now()) {
  const [, d, m] = /^(\d{1,2})\.(\d{1,2})$/.exec(dm || '') || [];
  if (!d) return NaN;
  const year = new Date(now + 5 * HOUR).getUTCFullYear();
  const at = (y) => {
    const t = Date.UTC(y, m - 1, d, 23 - 5, 59, 59);
    return new Date(t).getUTCDate() === Number(d) && new Date(t).getUTCMonth() === m - 1 ? t : NaN;
  };
  return at(year) < now ? at(year + 1) : at(year);
}

/** Ommaviy xabar; draft — mijozning to'lanmagan to'y taklifnomasi (bo'lsa — unga alohida tugma) */
function saleMessage({ percent, until }, draft = null) {
  const winter = [0, 11].includes(new Date(until + 5 * HOUR).getUTCMonth());
  const cheap = percent === 50 ? 'yarim narxda' : `${percent}% arzon`;
  const price = `<s>${fmtSum(PRICE())}</s> → <b>${fmtSum(PRICE() - percentOff(PRICE(), percent))}</b>`;
  const bot = D.botName?.() || '';
  const rows = [[{ text: '💍 Taklifnomamni yasash', callback_data: 'new:' }], [{ text: '👀 Namunalarni ko‘rish', callback_data: 'demos' }]];
  if (draft) rows.unshift([{ text: `💌 Taklifnomam — ${fmtSum(D.siteTotal(draft))}`, callback_data: `wz:show:${draft.slug}` }]);
  if (bot) {
    const shareText = `To‘yingizga onlayn taklifnoma — ${fmtWhen(until)} gacha ${cheap}! Avval bepul yasab ko‘rasiz 💍`;
    rows.push([{ text: '📤 To‘yi yaqin tanishimga yuborish', url: `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${bot}?start=ulashish`)}&text=${encodeURIComponent(shareText)}` }]);
  }
  return {
    text:
      `💍 <b>Mehmoningiz havolani ochadi, musiqa yangraydi va ekranda ismlaringiz paydo bo‘ladi…</b>\n\n` +
      `To‘yingizga shunday taklifnomani hozir o‘zingiz yasang${winter ? ' — Yangi yil sharofati bilan' : ','} <b>${cheap}</b>${winter ? ' 🎄' : ''}\n\n` +
      `${price}\n\n` +
      `✨ Ismlar va sanani yozasiz, 2–3 daqiqada tayyor\n` +
      `👀 Avval bepul ko‘rasiz, yoqsa to‘laysiz\n` +
      `⏰ Faqat <b>${fmtWhen(until)}</b> gacha\n\n` +
      `🤍 <b>To‘yi yaqin tanishingiz bormi?</b> Shu xabarni unga ham yuboring, u ham ${cheap} olsin.` +
      (bot ? `\n\n👉 @${bot}` : ''),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: rows },
  };
}

async function salePreview(chatId, percent, until) {
  setMode(chatId, { mode: 'sale', percent, until });
  await tryTg('sendMessage', { chat_id: chatId, ...saleMessage({ percent, until }) });
  await tryTg('sendMessage', {
    chat_id: chatId,
    text:
      `☝️ Mijozlarga shu xabar boradi.\n\n` +
      `Tasdiqlasangiz, <b>avval chegirma yoqiladi</b>, keyin xabar yuboriladi. Chegirma ${fmtWhen(until)} da o‘zi tugaydi.\n` +
      `Faqat to‘y taklifnomalariga: tug‘ilgan kun, Yangi yil tabrigi va video narxi o‘zgarmaydi.\n\nKimga yuboramiz?`,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [{ text: `👥 Hammaga (${audience('all').length})`, callback_data: 'm:sl:all' }],
        [{ text: `🙋 To‘lamaganlarga (${audience('nopaid').length})`, callback_data: 'm:sl:nopaid' }],
        [{ text: '❌ Bekor', callback_data: 'm:x' }],
      ],
    },
  });
}

/* ------------------------------------ Yangi dizaynlar xabari (/yangilik) ------------------------------------ */
// Yangi dizayn chiqqanda shu ro'yxat, matn va server/demo-shots/yangi-dizaynlar.jpg almashtiriladi
const NEWS = ['chimildiq', 'saroy'];

function newsMessage() {
  const sale = readSale();
  const title = (id) => DESIGNS.find(([d]) => d === id)[1].replace(/ \(.*\)$/, '');
  return {
    caption:
      `✨ <b>Botda ikkita yangi to‘y dizayni!</b>\n\n` +
      `🎀 <b>Chimildiq</b>: mehmoningiz atlas pardani barmog‘i bilan ochadi, ismlaringiz atlas iplaridan to‘qiladi.\n\n` +
      `👑 <b>Saroy</b>: zarhal eshik ochiladi, qandilli zalda ismlaringiz oltin ramkada chiqadi.\n\n` +
      `Ismlar va sanani yozasiz, 2–3 daqiqada tayyor. Avval bepul ko‘rasiz, yoqsa to‘laysiz.` +
      (sale ? `\n\n🎁 ${fmtWhen(Date.parse(sale.until))} gacha: <s>${fmtSum(PRICE())}</s> <b>${fmtSum(PRICE() - percentOff(PRICE(), sale.percent))}</b>` : ''),
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [...NEWS.map((id) => [{ text: `${title(id)} dizaynida yaratish`, callback_data: `new:${id}` }]), [{ text: '👀 Namunalarni ko‘rish', callback_data: 'demos' }]] },
  };
}

async function newsPreview(chatId) {
  let photo;
  try {
    const m = await tgUpload('sendPhoto', { chat_id: chatId, ...newsMessage() }, { field: 'photo', path: shotFile('yangi-dizaynlar'), name: 'yangi-dizaynlar.jpg' });
    photo = m?.photo?.at(-1)?.file_id;
  } catch (e) {
    D.log('! yangilik namunasi:', e.message);
  }
  if (!photo) return tryTg('sendMessage', { chat_id: chatId, text: '❌ Namunani yuborib bo‘lmadi. Birozdan keyin /yangilik ni qayta yozing.' });
  setMode(chatId, { mode: 'news', photo });
  await tryTg('sendMessage', {
    chat_id: chatId,
    text: '☝️ Mijozlarga shu xabar tugmalari bilan boradi. Yuboramizmi?',
    reply_markup: { inline_keyboard: [[{ text: `👥 Hammaga (${audience('all').length})`, callback_data: 'm:nw' }], [{ text: '❌ Bekor', callback_data: 'm:x' }]] },
  });
}

let broadcasting = false;
async function runBroadcast(adminId, mode) {
  const ids = audience(mode.seg);
  const drafts = new Map(mode.sale ? aksiyaTargets(0).filter((s) => saleFor(s)).map((s) => [String(s.meta.owner.id), s]) : []);
  broadcasting = true;
  let ok = 0;
  let fail = 0;
  let blocked = 0;
  try {
    for (const id of ids) {
      const r = mode.sale
        ? await tryTg('sendMessage', { chat_id: id, ...saleMessage(mode.sale, drafts.get(id)) })
        : mode.photo
          ? await tryTg('sendPhoto', { chat_id: id, photo: mode.photo, ...newsMessage() })
          : await tryTg('copyMessage', { chat_id: id, from_chat_id: mode.from, message_id: mode.msgId });
      if (r.ok) {
        ok++;
        if (mode.sale) track(id, 'aksiya', { percent: mode.sale.percent });
      } else {
        fail++;
        if (r.blocked) {
          blocked++;
          markLeadBlocked(id);
        }
        if (r.err?.retryAfter) await new Promise((res) => setTimeout(res, r.err.retryAfter * 1000));
      }
      await new Promise((res) => setTimeout(res, Number(env('BROADCAST_DELAY_MS', '60'))));
    }
  } finally {
    broadcasting = false;
  }
  await tryTg('sendMessage', {
    chat_id: adminId,
    text: `📣 <b>Yuborildi:</b> ${ok} ta${fail ? `\n❌ Yetib bormadi: ${fail} ta${blocked ? ` (${blocked} tasi botni bloklagan)` : ''}` : ''}`,
    parse_mode: 'HTML',
  });
}

/* ------------------------------------ Hodisalar ------------------------------------ */
/** "m:…" tugmalari (faqat admin). Ishlansa — true */
export async function onCrmCallback(cb) {
  const data = String(cb.data || '');
  if (!data.startsWith('m:')) return false;
  const answer = (text = '', alert = false) => tryTg('answerCallbackQuery', { callback_query_id: cb.id, ...(text ? { text, show_alert: alert } : {}) });
  if (!isAdmin(cb.from.id)) return (await answer()), true;
  const chatId = cb.from.id;
  const [, act, a, b] = data.split(':');
  if (act === 'o') return (await answer(), await crmOverview(chatId, cb)), true;
  if (act === 's') return (await answer(), await crmList(chatId, a, Number(b) || 0, cb)), true;
  if (act === 'c') return (await answer(), await crmCard(chatId, a, cb)), true;
  if (act === 'l') return (await answer(), await leadCard(chatId, a, cb)), true;
  if (act === 'w') {
    await answer();
    const l = readLeads()[a] || {};
    const owner = listSites().find((s) => String(s.meta.owner?.id) === a)?.meta.owner || {};
    setMode(chatId, { mode: 'write', to: a });
    await tryTg('sendMessage', {
      chat_id: chatId,
      text: `✍️ <b>${esc(owner.name || l.name || `ID ${a}`)}</b> ga xabaringizni yozing — matn, rasm, video yoki ovozli xabar. U bot nomidan boradi.\n\nBekor qilish: /bekor`,
      parse_mode: 'HTML',
    });
    return true;
  }
  if (act === 'r' || act === 'p') {
    const s = readSite(a);
    if (!s || !isUnpaid(s)) return (await answer('Bu taklifnomaga eslatma kerak emas', true)), true;
    if (act === 'p' && promoAmount(s)) return (await answer('Chegirma allaqachon berilgan', true)), true;
    if (act === 'p' && s.meta.noDiscount) return (await answer('Yangi yil tabriklariga chegirma berilmaydi', true)), true;
    const stage = act === 'p' ? 2 : Math.min(3, (s.meta.followup?.stage || 0) + 1);
    if (act === 'p' && !PROMO()) updateMeta(a, (m) => ({ ...m, promo: { amount: 10000, until: new Date(Date.now() + 24 * HOUR).toISOString(), by: 'admin' } }));
    const r = await sendFollowup(readSite(a), stage, { manual: true });
    await answer(r.ok ? 'Yuborildi ✓' : r.blocked ? 'Mijoz botni bloklagan' : `Xato: ${r.err?.message}`, !r.ok);
    await crmCard(chatId, a, cb);
    return true;
  }
  if (act === 'y') {
    const s = readSite(a);
    if (!s || !isUnpaid(s)) return (await answer('To‘lov kutilmaydi', true)), true;
    await D.payInstructions(s.meta.owner.id, a);
    await answer('To‘lov ma’lumoti mijozga yuborildi ✓');
    return true;
  }
  if (act === 't') {
    await answer();
    const s = readSite(a);
    if (!s?.meta.followup?.stage) return (await tryTg('sendMessage', { chat_id: chatId, text: 'Bu mijozga hali eslatma yuborilmagan.' })), true;
    const f = s.meta.followup;
    // Eski eslatmalarda matn saqlanmagan — shu bosqich matni qayta tuziladi
    const [text, extra] = f.text ? [f.text, null] : followupMessage(s, f.stage);
    const buttons = f.buttons || extra.reply_markup.inline_keyboard.flat().map((x) => x.text);
    await sendTemp({
      chat_id: chatId,
      text: `📄 <b>${esc(s.meta.owner?.name || '')}</b> ga ${f.sentStage || f.stage}-eslatma (${String(f.at).slice(0, 16).replace('T', ' ')} UTC):\n<i>Tugmalari: ${esc(buttons.join(' · '))}</i>\n\n——————\n${text}`,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [[{ text: '👤 Mijoz kartasi', callback_data: `m:c:${a}` }]] },
    });
    return true;
  }
  if (act === 'b') return (await answer(), await broadcastMenu(chatId, cb)), true;
  if (act === 'bs') {
    await answer();
    setMode(chatId, { mode: 'bc', seg: a });
    await show(
      cb,
      chatId,
      `📣 ${BC_SEGMENTS[a]} — <b>${audience(a).length}</b> kishi\n\nEndi xabarni yuboring: matn, rasm (izohi bilan), video yoki ovozli. Avval sizga ko‘rsatamiz, keyin tasdiqlaysiz.\n\nBekor qilish: /bekor`,
      [[{ text: '🔙 Orqaga', callback_data: 'm:b' }]],
    );
    return true;
  }
  if (act === 'go') {
    const mode = getMode(chatId);
    if (!mode || mode.mode !== 'bcready') return (await answer('Xabar topilmadi — qaytadan /xabar', true)), true;
    if (broadcasting) return (await answer('Oldingi xabar hali yuborilmoqda ⏳', true)), true;
    setMode(chatId, null);
    await answer('Yuborilmoqda…');
    if (cb.message) await tryTg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    await tryTg('sendMessage', { chat_id: chatId, text: `⏳ ${audience(mode.seg).length} kishiga yuborilmoqda…` });
    runBroadcast(chatId, mode).catch((e) => D.log('! ommaviy xabar:', e.message));
    return true;
  }
  if (act === 'nw') {
    const mode = getMode(chatId);
    if (!mode || mode.mode !== 'news') return (await answer('Xabar topilmadi — qaytadan /yangilik', true)), true;
    if (broadcasting) return (await answer('Oldingi xabar hali yuborilmoqda ⏳', true)), true;
    setMode(chatId, null);
    await answer('Yuborilmoqda…');
    if (cb.message) await tryTg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    await tryTg('sendMessage', { chat_id: chatId, text: `⏳ ${audience('all').length} kishiga yuborilmoqda…` });
    runBroadcast(chatId, { seg: 'all', photo: mode.photo }).catch((e) => D.log('! yangilik:', e.message));
    return true;
  }
  if (act === 'sl') {
    const mode = getMode(chatId);
    if (!mode || mode.mode !== 'sale' || mode.until < Date.now()) return (await answer('Aksiya topilmadi — qaytadan /aksiya', true)), true;
    if (broadcasting) return (await answer('Oldingi xabar hali yuborilmoqda ⏳', true)), true;
    setMode(chatId, null);
    const { percent, until } = mode;
    writeSale({ percent, until: new Date(until).toISOString() }); // xabardan oldin — narx allaqachon tushgan bo'lsin
    D.log(`🎁 umumiy aksiya yoqildi: −${percent}%, ${fmtWhen(until)} gacha`);
    await answer('Yuborilmoqda…');
    if (cb.message) await tryTg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    const seg = a === 'nopaid' ? 'nopaid' : 'all';
    await tryTg('sendMessage', { chat_id: chatId, text: `✅ Chegirma yoqildi.\n⏳ ${audience(seg).length} kishiga yuborilmoqda…` });
    runBroadcast(chatId, { seg, sale: { percent, until } }).catch((e) => D.log('! umumiy aksiya:', e.message));
    return true;
  }
  if (act === 'ak') {
    const mode = getMode(chatId);
    if (!mode || mode.mode !== 'aksiya') return (await answer('Aksiya topilmadi — qaytadan /aksiya', true)), true;
    if (broadcasting) return (await answer('Oldingi xabar hali yuborilmoqda ⏳', true)), true;
    setMode(chatId, null);
    await answer('Yuborilmoqda…');
    if (cb.message) await tryTg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    runAksiya(chatId, { ...mode, seg: a === 'pay' ? 'pay' : 'all' }).catch((e) => D.log('! aksiya:', e.message));
    return true;
  }
  if (act === 'x') {
    setMode(chatId, null);
    await answer('Bekor qilindi');
    if (cb.message) await tryTg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    return true;
  }
  await answer();
  return true;
}

/** Admin xabari: /mijozlar, /xabar, /bekor yoki joriy amal (kimgadir yozish / ommaviy xabar matni). Ishlansa — true */
export async function onCrmAdminMessage(msg) {
  if (!isAdmin(msg.from.id)) return false;
  const text = (msg.text || '').trim();
  const chatId = msg.chat.id;
  if (text === '/mijozlar') return setMode(chatId, null), await crmOverview(chatId), true;
  if (text === '/xabar') return setMode(chatId, null), await broadcastMenu(chatId), true;
  if (text === '/yangilik') return setMode(chatId, null), await newsPreview(chatId), true;
  if (text === '/aksiya' || text.startsWith('/aksiya ')) {
    setMode(chatId, null);
    const [, p, h] = text.split(/\s+/);
    const price = Number(String(p || '').replace(/\D/g, ''));
    const hours = Number(h || 24);
    if (p === 'stop') {
      const was = readSale();
      writeSale(null);
      return await tryTg('sendMessage', { chat_id: chatId, text: was ? '✓ Umumiy aksiya to‘xtatildi, narx asliga qaytdi.' : 'Hozir umumiy aksiya yo‘q.' }), true;
    }
    if (/^\d+%$/.test(p || '')) {
      const percent = parseInt(p, 10);
      const until = saleUntil(h);
      if (!(percent >= 5 && percent <= 90 && until - Date.now() < 31 * 24 * HOUR))
        return await tryTg('sendMessage', { chat_id: chatId, text: `Foiz 5–90, sana esa ko‘pi bilan bir oy ichida bo‘lsin (kun.oy).\n\n${AKSIYA_USAGE}`, parse_mode: 'HTML' }), true;
      return await salePreview(chatId, percent, until), true;
    }
    if (!p) return await tryTg('sendMessage', { chat_id: chatId, text: AKSIYA_USAGE, parse_mode: 'HTML' }), true;
    if (!(price >= 1000 && price < PRICE())) return await tryTg('sendMessage', { chat_id: chatId, text: `Narx 1 000 dan ${fmtSum(PRICE())} gacha bo‘lsin.\n\n${AKSIYA_USAGE}`, parse_mode: 'HTML' }), true;
    if (!(Number.isInteger(hours) && hours >= 1 && hours <= 168)) return await tryTg('sendMessage', { chat_id: chatId, text: `Muddat 1 dan 168 soatgacha bo‘lsin.\n\n${AKSIYA_USAGE}`, parse_mode: 'HTML' }), true;
    await aksiyaPreview(chatId, price, hours);
    return true;
  }
  if (text === '/eslatma') return await runFollowups({}, { force: true }), await tryTg('sendMessage', { chat_id: chatId, text: '✓ Eslatmalar tekshirildi' }), true;
  const mode = getMode(chatId);
  if (text === '/bekor') {
    setMode(chatId, null);
    await tryTg('sendMessage', { chat_id: chatId, text: mode ? 'Bekor qilindi.' : 'Bekor qiladigan amal yo‘q.' });
    return true;
  }
  if (!mode) return false;
  if (text.startsWith('/')) {
    setMode(chatId, null); // boshqa buyruq — amal bekor
    return false;
  }
  if (mode.mode === 'write') {
    const r = msg.text
      ? await tryTg('sendMessage', { chat_id: mode.to, text: `💬 <b>Admin:</b> ${esc(msg.text)}`, parse_mode: 'HTML' })
      : await tryTg('copyMessage', { chat_id: mode.to, from_chat_id: chatId, message_id: msg.message_id });
    setMode(chatId, null);
    if (r.blocked) markLeadBlocked(mode.to);
    await tryTg('sendMessage', {
      chat_id: chatId,
      text: r.ok ? '✓ Yuborildi. Mijoz javob yozsa, shu yerga keladi.' : r.blocked ? '🚫 Yuborilmadi — mijoz botni bloklagan.' : `❌ Yuborilmadi: ${r.err?.message}`,
      reply_markup: { inline_keyboard: [[{ text: '✍️ Yana yozish', callback_data: `m:w:${mode.to}` }]] },
    });
    return true;
  }
  if (mode.mode === 'bc' || mode.mode === 'bcready') {
    const n = audience(mode.seg).length;
    setMode(chatId, { mode: 'bcready', seg: mode.seg, from: chatId, msgId: msg.message_id });
    await tryTg('sendMessage', {
      chat_id: chatId,
      text: `☝️ Shu xabar <b>${n} kishiga</b> (${BC_SEGMENTS[mode.seg]}) yuboriladi. Tasdiqlaysizmi?\n<i>O‘zgartirmoqchi bo‘lsangiz — yangi xabarni yuboring.</i>`,
      parse_mode: 'HTML',
      reply_to_message_id: msg.message_id,
      reply_markup: { inline_keyboard: [[{ text: `✅ Yuborish (${n})`, callback_data: 'm:go' }, { text: '❌ Bekor', callback_data: 'm:x' }]] },
    });
    return true;
  }
  return false;
}
