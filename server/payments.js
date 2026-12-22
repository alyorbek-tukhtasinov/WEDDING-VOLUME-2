// To'lovni avtomatik tanish: kartaga pul tushganda keladigan xabar (@humocardbot yoki 13131 dan SMS) o'qiladi va
// summasi bo'yicha buyurtmaga bog'lanadi. Tasdiqlashning o'zi — server/bot.js da.
//
// Har kutilayotgan to'lovga TAKRORLANMAS summa beriladi (70 000 → 69 999, 69 998 …): xabarda to'lovchining kimligi
// yozilmaydi, bir xil summa to'lagan ikki mijozni esa boshqacha ajratib bo'lmaydi.
//
// Muhit o'zgaruvchilari: AUTOPAY=1 (yoqish), PAY_CARD, PAY_SMS_KEY (SMS uzatuvchi telefon kaliti), PAY_NOTIFY_BOT.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, STATUS, enqueue, listSites, updateMeta } from './data.js';

const env = (k, d = '') => (process.env[k] || d).trim();
export const autoPay = () => env('AUTOPAY') === '1';
export const notifyBot = () => env('PAY_NOTIFY_BOT', 'humocardbot').replace(/^@/, '').toLowerCase();

/* ------------------------------ Xabarni o'qish ------------------------------ */
// "250.000,00" · "150 000.00" · "1,250,000.50" · "70000" → so'm (tiyinsiz)
export function parseMoney(raw) {
  const s = String(raw).replace(/[\s\u00a0\u202f']/g, '');
  const whole = s.replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, '');
  return /^\d+$/.test(whole) ? Number(whole) : 0;
}

const MONEY = /([+\-−–➕➖]?)\s*(\d[\d \u00a0\u202f.,']*\d|\d)\s*(?:UZS|SUM|SOM|SO['’‘ʻ`]?M|СУМ|СЎМ)/giu;
const INCOME = /➕|popoln|пополн|zachisl|зачисл|postup|поступ|to['’‘ʻ`]?ldir|тўлдир|tushum|тушум|kirim|кирим|credit/iu;
const EXPENSE = /➖|oplata|оплат|spisan|списан|pokupk|покупк|chiqim|чиқим|xarid|харид|to['’‘ʻ`]?lov|тўлов|snyat|снят|otmen|отмен|bekor|бекор|debit|otkaz|отказ/iu;
const BALANCE = /(💰|balans|баланс|dostup|доступ|qoldiq|қолдиқ|ostat|остат|mavjud)[^\d]*$/iu;

/**
 * Xabar matni → { income, amount, card, balance, at }.
 * income: true — pul tushdi, false — chiqim, null — aniqlab bo'lmadi (bunday xabar hech narsani tasdiqlamaydi).
 */
export function parseNotice(text) {
  const t = String(text || '');
  let amount = 0;
  let balance = null;
  let sign = '';
  for (const m of t.matchAll(MONEY)) {
    const value = parseMoney(m[2]);
    if (BALANCE.test(t.slice(Math.max(0, m.index - 25), m.index))) balance ??= value;
    else if (!amount) {
      amount = value;
      sign = m[1];
    }
  }
  const plus = /[+➕]/u.test(sign);
  const minus = /[-−–➖]/u.test(sign);
  let income = null;
  if (minus) income = false;
  else if (plus) income = true;
  else if (EXPENSE.test(t)) income = false;
  else if (INCOME.test(t)) income = true;
  const card = /(?:\*+|\d{4}[*x•]{2,}|[•]{2,})\s?(\d{4})(?!\d)/iu.exec(t)?.[1] || '';
  return { income, amount, card, balance, at: parseTime(t) };
}

// "15:55 27.11.2026" yoki "27.11.2026 15:55" (Toshkent, UTC+5) → ms; vaqt yozilmagan bo'lsa — 0
function parseTime(t) {
  const a = /(\d{1,2}):(\d{2})(?::\d{2})?[\s,]+(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/.exec(t);
  const b = a ? null : /(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})[\s,]+(\d{1,2}):(\d{2})/.exec(t);
  if (!a && !b) return 0;
  const [h, min, d, mon, y] = (a ? [a[1], a[2], a[3], a[4], a[5]] : [b[4], b[5], b[1], b[2], b[3]]).map(Number);
  if (h > 23 || min > 59 || d < 1 || d > 31 || mon < 1 || mon > 12) return 0;
  return Date.UTC(y < 100 ? 2000 + y : y, mon - 1, d, h - 5, min);
}

/* ------------------------------ Takrorlanmas summa ------------------------------ */
const DAY = 86400e3;
const isPaid = (s) => s.meta.status === STATUS.paid;
const videoOpen = (s) => isPaid(s) && ['awaiting', 'rejected', 'receipt'].includes(s.meta.video?.status);

/** Band summalar: to'lanmaganlar va so'nggi sutkada to'langanlar (kechikkan yoki takroriy xabar boshqaga o'tmasin) */
function usedAmounts(sites, except) {
  const used = new Set();
  for (const s of sites) {
    for (const [kind, holder, open] of [['site', s.meta, !isPaid(s)], ['video', s.meta.video, videoOpen(s)]]) {
      if (!holder?.due || `${s.slug}:${kind}` === except) continue;
      if (open || Date.now() - Date.parse(holder.paidAt || 0) < DAY) used.add(holder.due.amount);
    }
  }
  return used;
}

/** To'lov sahifasi ochilganda: narx (base) uchun summa beradi. Narx o'zgarmagan bo'lsa — oldingi summa qoladi. */
export function assignDue(slug, kind, base) {
  if (!autoPay()) return base;
  const sites = listSites();
  const s = sites.find((x) => x.slug === slug);
  const cur = kind === 'video' ? s?.meta.video?.due : s?.meta.due;
  if (!s || cur?.base === base) return cur?.amount || base;
  const used = usedAmounts(sites, `${slug}:${kind}`);
  let amount = base - 1;
  while (used.has(amount)) amount--;
  if (base - amount > 999) return base; // amalda bo'lmaydi; bo'lsa — odatdagidek qo'lda tasdiqlanadi
  const due = { base, amount, at: new Date().toISOString() };
  updateMeta(slug, (m) => (kind === 'video' ? { ...m, video: { ...m.video, due } } : { ...m, due }));
  return amount;
}

/* ------------------------------ Kelgan to'lovlar ------------------------------ */
const FILE = () => path.join(DATA_DIR(), 'payments.json');
export function readPayments() {
  try {
    return JSON.parse(fs.readFileSync(FILE(), 'utf8'));
  } catch {
    return [];
  }
}
function savePayments(list) {
  fs.writeFileSync(`${FILE()}.tmp`, JSON.stringify(list.slice(-300)), { mode: 0o600 });
  fs.renameSync(`${FILE()}.tmp`, FILE());
}

/** Bitta tushum ham botdan, ham SMS'dan keladi: summa bir xil va qoldiq bir xil (yoki vaqti yaqin) bo'lsa — takror */
const sameNotice = (a, b) => {
  if (a.amount !== b.amount || Math.abs(a.at - b.at) > DAY) return false;
  if (a.balance != null && b.balance != null) return a.balance === b.balance;
  return Math.abs(a.at - b.at) < 15 * 60e3;
};

/**
 * Xabarni qabul qilish. sentAt — xabar kelgan vaqt (ms). Natija: { result, payment, site?, kind?, candidates? }
 *   matched    — summa bitta buyurtmaniki: tasdiqlash mumkin
 *   candidates — summa buyurtma summasiga yaqin (mijoz yaxlitlagan): admin tanlaydi
 *   none / expense / unknown / card / duplicate — hech narsa qilinmaydi
 */
export function acceptNotice({ text, source, sentAt = Date.now() }) {
  const n = parseNotice(text);
  const payment = { id: crypto.randomBytes(4).toString('hex'), source, text: String(text).slice(0, 400), ...n, at: n.at || sentAt };
  const list = readPayments();
  const done = (result, extra = {}) => {
    payment.result = result;
    if (extra.site) Object.assign(payment, { slug: extra.site.slug, kind: extra.kind });
    if (result !== 'duplicate') savePayments([...list, payment]);
    return { result, payment, ...extra };
  };
  if (n.income === false) return done('expense');
  if (!n.income || !n.amount) return done('unknown');
  const own = env('PAY_CARD').replace(/\D/g, '').slice(-4);
  if (own && n.card && n.card !== own) return done('card');
  if (list.some((p) => p.income && p.result !== 'card' && sameNotice(p, payment))) return done('duplicate');
  if (!autoPay()) return done('none');

  const open = [];
  for (const site of listSites()) {
    if (!isPaid(site) && site.meta.due) open.push({ site, kind: 'site', due: site.meta.due });
    if (videoOpen(site) && site.meta.video.due) open.push({ site, kind: 'video', due: site.meta.video.due });
  }
  // Eski xabar (masalan, qayta yuborilgan) keyin ochilgan buyurtmani tasdiqlamasin; xabarda vaqt daqiqagacha aniq
  const ready = open.filter((o) => payment.at >= Date.parse(o.due.at) - 90e3);
  const exact = ready.filter((o) => o.due.amount === n.amount);
  if (exact.length === 1) return done('matched', exact[0]);
  const near = ready.filter((o) => Math.abs(o.due.base - n.amount) < 1000);
  return near.length ? done('candidates', { candidates: near }) : done('none');
}

/* ------------------------------ SMS qabul qilish (telefon → server) ------------------------------ */
const equal = (a, b) => {
  const h = (x) => crypto.createHash('sha256').update(String(x)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

/** POST /api/panel/sms  { text, from? }, kalit: X-Pay-Key sarlavhasida yoki "key" maydonida (manzilda emas — logga tushadi) */
export async function smsHandler(req, res) {
  const reply = (status, data) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };
  const key = env('PAY_SMS_KEY');
  if (key.length < 16) return reply(404, { ok: false, error: 'not_found' });
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'method' });
  let raw = '';
  for await (const c of req) {
    raw += c;
    if (raw.length > 16e3) return reply(413, { ok: false, error: 'too_large' });
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = Object.fromEntries(new URLSearchParams(raw));
  }
  if (!equal(req.headers['x-pay-key'] || body?.key || '', key)) return reply(401, { ok: false, error: 'key' });
  const text = String(body.text || body.message || '').trim();
  if (!text) return reply(400, { ok: false, error: 'text' });
  if (body.from && !String(body.from).includes('13131')) return reply(200, { ok: true, skipped: true });
  enqueue({ type: 'payment', source: 'sms', text: text.slice(0, 1000), sentAt: Date.now() });
  return reply(200, { ok: true });
}
