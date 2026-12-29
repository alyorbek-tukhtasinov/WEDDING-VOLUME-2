// Instagram yordamchisi: umumiy aksiya vaqtida aksiya narxini aytadi, tugagach narx o'zi asliga qaytadi.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let D, ig;
before(async () => {
  Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ig-sale-')), PRICE: '70000', SITE_DOMAIN: 'documen.uz' });
  delete process.env.BOT_TOKEN;
  D = await import('../server/data.js');
  ig = await import('../server/instagram.js');
});
const norm = (s) => s.replace(/[\u00a0\u202f]/g, ' ');

test('aksiya yo‘q: odatdagi narx, aksiya haqida gap yo‘q', async () => {
  D.writeSale(null);
  const p = norm(await ig.system());
  assert.match(p, /istalgan shablon\): 70 000 so‘m/);
  assert.match(p, /qoldiq: 40 000 so‘m\./);
  assert.doesNotMatch(p, /AKSIYA HOZIR|35 000|\{\{/);
});

test('aksiya boshlansa prompt yangilanadi, tugasa o‘zi qaytadi', async () => {
  D.writeSale({ percent: 50, until: '2099-01-03T18:59:00.000Z' });
  const p = norm(await ig.system());
  assert.match(p, /AKSIYA HOZIR AMALDA \(−50%.*35 000 so‘m, odatdagi narxi 70 000 so‘m/);
  assert.match(p, /qoldiq: 5 000 so‘m \(aksiya narxida; tug‘ilgan kun taklifnomasida 40 000 so‘m\)/);
  assert.doesNotMatch(p, /\{\{/);
  D.writeSale({ percent: 50, until: new Date(Date.now() - 1000).toISOString() });
  assert.doesNotMatch(await ig.system(), /AKSIYA HOZIR/);
});
