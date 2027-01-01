// Bot bergan manzil boshqa saytga (masalan, Vercel'dagi eski demoga) ochilib qolmasligi
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'manzil-')), SITE_DOMAIN: 'x.uz', ADDRESS_DNS: '0' });
const { pointsElsewhere, firstFree, isOurPage } = await import('../server/address.js');
const { takenSlugs } = await import('../server/panel.js');
const { save } = await import('../server/app-api.js');

const dns = (map) => async (host) => {
  if (!map[host]) throw Object.assign(new Error('yo‘q'), { code: 'ENOTFOUND' });
  return map[host];
};
const DNS = dns({ 'boshqaruv.x.uz': ['1.1.1.1'], 'ali-gul.x.uz': ['1.1.1.1'], 'eski-demo.x.uz': ['76.76.21.21'] });

test("eski demo nomlari band: yusuf-zulayho yangi mijozga berilmaydi", async () => {
  const taken = await takenSlugs();
  for (const s of ['yusuf-zulayho', 'begzodxoja-xusnoraxon', 'volume2', 'heartbeat', 'panel']) assert.ok(taken[s], s);
  const r = await save({ id: 1, first_name: 'T' }, { config: { template: 'osmon', eventType: 'nikoh', couple: { groom: 'Yusuf', bride: 'Zulayho' }, event: { date: '2030-06-15', time: '18:00' } } });
  assert.equal(r.slug, 'yusuf-zulayho-nikoh');
});

test('DNS: boshqa serverga ulangan manzil aniqlanadi, DNS javob bermasa — to‘xtatmaydi', async () => {
  assert.equal(await pointsElsewhere('eski-demo', { resolve: DNS }), true);
  assert.equal(await pointsElsewhere('ali-gul', { resolve: DNS }), false);
  assert.equal(await pointsElsewhere('nomalum', { resolve: DNS }), false);
  assert.equal(await pointsElsewhere('eski-demo', { resolve: dns({}) }), false);
});

test('firstFree: band va boshqa joyga ulangan nomlar o‘tkazib yuboriladi', async () => {
  assert.equal(await firstFree(['band', 'eski-demo', 'ali-gul'], { band: 'x' }, { resolve: DNS }), 'ali-gul');
  assert.equal(await firstFree(['band'], { band: 'x' }, { resolve: DNS }), '');
});

test('isOurPage: faqat mijozning o‘z sahifasi ochilsa — tayyor', async (t) => {
  const file = path.join(process.env.DATA_DIR, 'index.html');
  fs.writeFileSync(file, '<title>Yusuf & Zulayho yangi</title>');
  let body = '<title>eski demo</title>';
  const srv = http.createServer((q, r) => r.end(body));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  t.after(() => srv.close());
  const url = `http://127.0.0.1:${srv.address().port}/`;
  assert.equal(await isOurPage(url, file), false);
  body = fs.readFileSync(file, 'utf8');
  assert.equal(await isOurPage(url, file), true);
});
