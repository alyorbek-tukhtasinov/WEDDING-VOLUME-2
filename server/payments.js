// To'lovni avtomatik tanish: kartaga pul tushganda keladigan xabar (@humocardbot yoki 13131 dan SMS) o'qiladi va
// chek yuborgan buyurtmaga bog'lanadi (summa va vaqt bo'yicha). Tasdiqlashning o'zi — server/bot.js da.
//
// Muhit o'zgaruvchilari: AUTOPAY=1 (yoqish), PAY_CARD, PAY_SMS_KEY (SMS uzatuvchi telefon kaliti), PAY_NOTIFY_BOT.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, enqueue } from './data.js';

const HOUR = 3600e3;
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
export function parseNotice(text, near = Date.now()) {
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
  return { income, amount, card, balance, at: parseTime(t, near) };
}

/**
 * Xabardagi vaqt (Toshkent, UTC+5) → ms. Sana har xil yoziladi: humocardbot "15:55 27.11.2026", SMS "26-11-27 15:55"
 * (yil oldinda). Shuning uchun xabar kelgan vaqtga (near) mos o'qilishi olinadi; mos kelmasa — 0.
 */
function parseTime(t, near) {
  const time = /(?<![\d:])(\d{1,2}):(\d{2})(?!\d)/.exec(t);
  const date = /(?<![\d./-])(\d{4}|\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{1,2})(?!\d)/.exec(t);
  if (!time || !date) return 0;
  const at = (y, mon, d) => {
    const ms = Date.UTC(y < 100 ? 2000 + y : y, mon - 1, d, time[1] - 5, time[2]);
    return mon >= 1 && mon <= 12 && d >= 1 && d <= 31 && Math.abs(ms - near) < 24 * HOUR ? ms : 0;
  };
  const [x, mon, z] = [date[1], date[3], date[4]].map(Number);
  return [at(z, mon, x), at(x, mon, z)].filter(Boolean).sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0] || 0;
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

/**
 * Bitta tushum ikki marta hisoblanmasin (aks holda ikkinchi, to'lanmagan buyurtma ham tasdiqlanib ketadi).
 * Bir manbadan: matn yoki qoldiq bir xil — takror. Boshqa manbadan (bot + SMS): shu summadagi, hali bu manbadan
 * tasdig'i kelmagan tushumning o'zi deb olinadi. Shubha bo'lsa — takror: eng yomoni, admin qo'lda tasdiqlaydi.
 */
function findSame(list, p, channel) {
  const same = list.filter((x) => x.result === 'income' && x.amount === p.amount);
  return (
    same.find((x) => x.channels.includes(channel) && Math.abs(x.at - p.at) < 24 * HOUR && (x.text === p.text || (x.balance != null && x.balance === p.balance))) ||
    same.find((x) => !x.channels.includes(channel) && Math.abs(x.at - p.at) < 6 * HOUR)
  );
}

/** Xabarni o'qib, ro'yxatga yozish. result: income (pul tushdi) | duplicate | expense | unknown | card (boshqa karta) */
export function acceptNotice({ text, source, sentAt = Date.now() }) {
  const n = parseNotice(text, sentAt);
  const channel = source === 'sms' ? 'sms' : 'bot'; // forward — o'sha humocardbot xabarining o'zi
  const payment = { id: crypto.randomBytes(4).toString('hex'), source, channels: [channel], text: String(text).slice(0, 400), ...n, at: n.at || sentAt };
  const own = env('PAY_CARD').replace(/\D/g, '').slice(-4);
  payment.result = n.income === false ? 'expense' : !n.income || !n.amount ? 'unknown' : own && n.card && n.card !== own ? 'card' : 'income';
  const list = readPayments();
  if (payment.result === 'income') {
    const same = findSame(list, payment, channel);
    if (same) {
      if (!same.channels.includes(channel)) same.channels.push(channel);
      savePayments(list);
      return { ...payment, result: 'duplicate' };
    }
  }
  savePayments([...list, payment]);
  return payment;
}

/* ------------------------------ Tushumni chekka bog'lash ------------------------------ */
/**
 * Hammaga narx bir xil, xabarda esa to'lovchi yozilmaydi. Shuning uchun tushum chek yuborgan buyurtmaga bog'lanadi:
 * summa aniq mos, pul to'lov sahifasi ochilgandan keyin va chekdan ko'pi bilan 6 soat oldin tushgan bo'lishi kerak.
 * Bir xil summadagi cheklar tushumlardan ko'p bo'lsa — qaysi biri to'laganini bilib bo'lmaydi, admin hal qiladi.
 *
 * orders: [{ key, amount, openedAt, receiptAt, paid }] (ms). paid — admin qo'lda tasdiqlagan: u ham o'z tushumini
 * band qiladi, aks holda o'sha pul keyingi chekni tasdiqlab yuborardi.
 * Natija: { approve: [key], unclear: [{ amount, count, keys }] } — unclear har tushum uchun bir marta qaytadi.
 */
export function settle(orders) {
  const list = readPayments();
  const claimed = new Set(list.map((p) => p.order).filter(Boolean));
  const waiting = orders.filter((o) => !claimed.has(o.key));
  // Xabarda vaqt daqiqagacha aniq, chek esa xabardan sal oldin kelishi mumkin
  const options = (o) =>
    list.filter((p) => p.result === 'income' && !p.order && p.amount === o.amount && p.at >= Math.max(o.openedAt - 90e3, o.receiptAt - 6 * HOUR) && p.at <= o.receiptAt + 30 * 60e3);
  const byChoice = (a, b) => options(a).length - options(b).length || a.receiptAt - b.receiptAt;

  for (const o of waiting.filter((x) => x.paid).sort(byChoice)) {
    const p = options(o)[0];
    if (p) p.order = o.key;
  }
  const approve = [];
  const unclear = [];
  let open = waiting.filter((x) => !x.paid);
  for (const o of [...open].sort(byChoice)) {
    const mine = options(o);
    if (!mine.length) continue;
    const rivals = open.filter((x) => options(x).some((p) => mine.includes(p)));
    if (rivals.length > mine.length) {
      if (mine.some((p) => !p.asked)) unclear.push({ amount: o.amount, count: mine.length, keys: rivals.map((x) => x.key) });
      for (const p of mine) p.asked = true;
      continue;
    }
    mine[0].order = o.key;
    approve.push(o.key);
    open = open.filter((x) => x !== o);
  }
  savePayments(list);
  return { approve, unclear };
}

/* ------------------------------ SMS qabul qilish (telefon → server) ------------------------------ */
const equal = (a, b) => {
  const h = (x) => crypto.createHash('sha256').update(String(x)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

/** POST /api/panel/sms  { text, from?, sentStamp? }, kalit: X-Pay-Key sarlavhasida yoki "key" maydonida (manzilda emas — logga tushadi) */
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
  // Telefon internetsiz qolib, SMS'ni kech yuborsa ham to'lov vaqti SMS kelgan payt bo'yicha olinadi
  const stamp = Number(body.sentStamp);
  const sentAt = stamp > Date.now() - 24 * HOUR && stamp <= Date.now() ? stamp : Date.now();
  enqueue({ type: 'payment', source: 'sms', text: text.slice(0, 1000), sentAt });
  return reply(200, { ok: true });
}
