// Yangi yil tabriklari bankini BIR MARTA generatsiya qilish (Claude). Natija — ko'rib chiqish uchun qoralama:
//   ANTHROPIC_API_KEY=… node scripts/ny-bank-generate.js [--only sevgilim,onam] [--out src/lib/ny-bank.draft.json]
// Egasi tasdiqlagach, fayl src/lib/ny-bank.json ga ko'chiriladi — bot faqat shu faylni ishlatadi.
// Foydalanuvchi so'rovida Claude chaqirilmaydi.
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { RELATIONS, fillGreeting, uzApostrophes, charCount } from '../src/lib/newyear.js';

const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > -1 ? process.argv[i + 1] : '';
};
const OUT = path.resolve(arg('out') || 'src/lib/ny-bank.draft.json');
const ONLY = arg('only') ? arg('only').split(',') : null;
const PER = 10; // har toifaga 10 ta so'raladi — saralangach kamida 8 ta qoladi
const MIN = 250;
const MAX = 500;

const Schema = z.object({
  greetings: z.array(z.object({ theme: z.string(), text: z.string() })),
});

const SYSTEM = `Siz oʻzbek tilida yozadigan tajribali muallifsiz. Yangi yil tabrik saytlari uchun shaxsiy tabrik matnlari yozasiz.
Qoidalar:
- Faqat oʻzbek lotin yozuvi. Oʻ va gʻ harflarida U+02BB (ʻ) belgisi, tutuq belgisida U+02BC (ʼ): oʻgʻil, maʼno, sanʼat. Oddiy apostrof (') ishlatmang.
- Til jonli, samimiy, savodli; tarjimaga oʻxshagan sun'iy iboralar, quruq rasmiyatchilik va bir xil shablonlar boʻlmasin.
- Qabul qiluvchining ismi oʻrniga oʻrinbosar yozing: {ism} (murojaat: "Azizim {ism}"), {ismga}, {ismning}, {ismni}, {ismdan} — qoʻshimchali shakllar uchun. Ism 1–2 marta, koʻpi bilan 3 marta.
- Kim yuborganini (imzo) yozmang — u saytda alohida chiqadi. "{kimdan}" ishlatmang.
- Aniq yil raqamini yozmang (matn har yili ishlatilishi mumkin).
- Emoji: koʻpi bilan 1–2 ta, oʻrinli boʻlsa. Qator boʻlinishi mumkin (ikki-uch xatboshi).
- Har bir matn uzunligi ${MIN}–${MAX} belgi (oʻrinbosarlar "Madina" bilan almashtirilganda).
- Bir toifadagi matnlar bir-birini takrorlamasin: har biri boshqa gʻoya/obraz bilan boshlansin va boshqa tilak bilan tugasin.`;

async function generate(client, rel) {
  const prompt =
    `Toifa: «${rel.label}» (id: ${rel.id}). Ohang: ${rel.tone}.\n` +
    `Shu toifa uchun ${PER} ta turli Yangi yil tabrigini yozing. Har biriga qisqa "theme" (2–4 soʻz, nima haqida) va "text" bering.`;
  const res = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'high', format: zodOutputFormat(Schema) },
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
  });
  if (res.stop_reason === 'refusal') throw new Error(`${rel.id}: rad etildi (${res.stop_details?.category || '-'})`);
  if (!res.parsed_output) throw new Error(`${rel.id}: javob tuzilmasi noto'g'ri (stop_reason: ${res.stop_reason})`);
  return res.parsed_output.greetings;
}

/** Tekshiruv: uzunlik, oddiy apostrof, takror boshlanish. Qaytaradi: { ok: [...], dropped: [...] } */
function check(relId, list) {
  const ok = [];
  const dropped = [];
  const starts = new Set();
  list.forEach((g) => {
    const text = uzApostrophes(g.text.trim()).replace(/\{kimdan\}/g, '');
    const filled = fillGreeting(text, { name: 'Madina' });
    const n = charCount(filled);
    const start = filled.slice(0, 18).toLowerCase();
    const why = n < MIN - 20 || n > MAX + 20 ? `uzunlik ${n}` : starts.has(start) ? 'boshlanishi takror' : (text.match(/\{[^}]*\}/g) || []).some((p) => !['{ism}', '{ismga}', '{ismning}', '{ismni}', '{ismdan}'].includes(p)) ? 'notoʻgʻri oʻrinbosar' : '';
    if (why) dropped.push({ theme: g.theme, why, text });
    else {
      starts.add(start);
      ok.push({ id: `${relId}-${String(ok.length + 1).padStart(2, '0')}`, theme: g.theme.trim(), text, chars: n });
    }
  });
  return { ok, dropped };
}

async function main() {
  const client = new Anthropic();
  const bank = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const rels = RELATIONS.filter((r) => !ONLY || ONLY.includes(r.id));
  const results = await Promise.allSettled(rels.map((r) => generate(client, r)));
  let failed = 0;
  results.forEach((r, i) => {
    const rel = rels[i];
    if (r.status === 'rejected') {
      failed++;
      console.error(`✖ ${rel.id}: ${r.reason?.message || r.reason}`);
      return;
    }
    const { ok, dropped } = check(rel.id, r.value);
    bank[rel.id] = ok;
    console.log(`${ok.length >= 8 ? '✔' : '⚠'} ${rel.id}: ${ok.length} ta${dropped.length ? ` (chiqarildi: ${dropped.map((d) => d.why).join(', ')})` : ''}`);
  });
  fs.writeFileSync(OUT, JSON.stringify(bank, null, 2) + '\n');
  console.log(`→ ${OUT}`);
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
