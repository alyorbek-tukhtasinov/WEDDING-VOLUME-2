import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateConfig } from '../src/lib/config.js';
import { findTemplate } from '../src/lib/templates.js';
import { DEMOS, shotFile } from '../server/demos.js';
import { DESIGNS } from '../server/bot-wizard.js';
import { SHOWCASE } from '../server/channel.js';
import { defaultConfig } from '../src/lib/starter.js';
import { DYE, PALETTES, threadShift } from '../templates/chimildiq/atlas.js';

const demo = JSON.parse(fs.readFileSync(new URL('../clients/demo-chimildiq/config.json', import.meta.url), 'utf8'));

test('chimildiq: shablon ro‘yxatda, demo config to‘g‘ri', () => {
  assert.equal(findTemplate('chimildiq')?.id, 'chimildiq');
  assert.deepEqual(validateConfig(demo), []);
});

test('chimildiq: atlas ranglari to‘liq, iplar surilishi barqaror va chegarada', () => {
  for (const p of Object.values(PALETTES)) {
    assert.equal(p.length, 7);
    for (const k of p) assert.match(DYE[k], /^#[0-9a-f]{6}$/);
  }
  const a = threadShift(500, 26, 7);
  assert.deepEqual(a, threadShift(500, 26, 7));
  assert.ok(a.every((v) => Number.isFinite(v) && Math.abs(v) <= 26 * 1.1));
});

test('chimildiq: botning barcha ro‘yxatlarida bor, rasmlari joyida', () => {
  for (const list of [DESIGNS, SHOWCASE]) assert.ok(list.some(([id, , demoSlug]) => id === 'chimildiq' && demoSlug === 'demo-chimildiq'));
  assert.equal(DEMOS.find((d) => d.id === 'chimildiq')?.slug, 'demo-chimildiq');
  assert.ok(fs.existsSync(shotFile('chimildiq')));
  assert.ok(fs.existsSync(new URL('../public/images/og-chimildiq.jpg', import.meta.url)));
  assert.equal(defaultConfig('chimildiq').template, 'chimildiq');
});
