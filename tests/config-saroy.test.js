import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateConfig } from '../src/lib/config.js';
import { DEMOS, shotFile } from '../server/demos.js';
import { DESIGNS } from '../server/bot-wizard.js';
import { SHOWCASE } from '../server/channel.js';
import { findTemplate } from '../src/lib/templates.js';

test('saroy: shablon ro‘yxatda, demo config to‘g‘ri', () => {
  const demo = JSON.parse(fs.readFileSync(new URL('../clients/demo-saroy/config.json', import.meta.url), 'utf8'));
  assert.equal(findTemplate('saroy')?.id, 'saroy');
  assert.deepEqual(validateConfig(demo), []);
});

test('saroy: botning barcha ro‘yxatlarida bor, rasmlari joyida', () => {
  for (const list of [DESIGNS, SHOWCASE]) assert.ok(list.some(([id, , demo]) => id === 'saroy' && demo === 'demo-saroy'));
  assert.equal(DEMOS.find((d) => d.id === 'saroy')?.slug, 'demo-saroy');
  assert.ok(fs.existsSync(shotFile('saroy')));
  assert.ok(fs.existsSync(new URL('../public/images/og-saroy.jpg', import.meta.url)));
});
