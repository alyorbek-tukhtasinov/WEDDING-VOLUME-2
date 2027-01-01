// Yangi sayt manzili boshqa loyihaga (masalan, Vercel'dagi eski demoga) tushib qolmasligi uchun tekshiruvlar.
import fs from 'node:fs';
import { Resolver } from 'node:dns/promises';
import { siteDomain } from './telegram.js';

/**
 * Domen ostida bu serverdan tashqaridagi (Vercel) eski demolar va boshqa loyihalar egallagan nomlar.
 * Demolar o'z manzilida ochilib turadi, yangi mijozga bu nomlar berilmaydi.
 */
export const EXTERNAL = [
  'yusuf-zulayho', 'begzodxoja-xusnoraxon', 'suhrobjon-rayhona', 'sardorbek-zarifa', 'salimboy-jasminaxon', 'sanjar-dilnoza',
  'shoxruxbek-begoyim', 'jahongir-gulijon', 'abdunazar-sabina', 'ruxshona', 'volume2', 'taklifnoma10', 'taklifnoma16',
  'birthday', 'b-day', 'heartbeat', 'panel',
];

const resolver = new Resolver({ timeout: 2000, tries: 2 });
const resolve4 = (host) => resolver.resolve4(host);

/**
 * Manzil DNS'da shu serverdan boshqa joyga ulanganmi (ro'yxatga kirmagan, keyin qo'shilgan demolar uchun).
 * Solishtirish uchun panel manzili olinadi — u doim shu serverda. DNS javob bermasa false: buyurtma to'xtamasin.
 */
export async function pointsElsewhere(slug, { resolve } = {}) {
  if (!siteDomain() || (!resolve && process.env.ADDRESS_DNS === '0')) return false;
  const r = resolve || resolve4;
  try {
    const [ours, its] = await Promise.all([r(`boshqaruv.${siteDomain()}`), r(`${slug}.${siteDomain()}`)]);
    return its.some((ip) => !ours.includes(ip));
  } catch {
    return false;
  }
}

/** Nomzodlardan birinchi bo'sh manzil; topilmasa — ''. */
export async function firstFree(cands, taken, opts) {
  for (const s of cands) if (s && !taken[s] && !(await pointsElsewhere(s, opts))) return s;
  return '';
}

/** Havolada aynan shu sayt (file — yig'ilgan index.html) ochilyaptimi, boshqa loyiha emasmi. */
export async function isOurPage(url, file) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
  return r.ok && (await r.text()) === fs.readFileSync(file, 'utf8');
}
