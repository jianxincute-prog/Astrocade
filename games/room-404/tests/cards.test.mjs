import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CARDS, CARD_COUNT, defaultCollection, addKill, noteLevel, ownedCount, spiritBonus, buildBonus,
  sanitizeCollection, skinUnlocked, SKINS,
} from '../src/logic/cards.js';

test('album has 46 unique cards', () => {
  assert.equal(CARD_COUNT, 46);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, 46);
  assert.equal(SKINS[SKINS.length - 1].need, 46);
});

test('kill milestones unlock bronze, silver, gold in order', () => {
  const col = defaultCollection();
  for (let i = 0; i < 9; i++) assert.deepEqual(addKill(col, 'wisp'), []);
  assert.deepEqual(addKill(col, 'wisp'), ['wisp_1']);
  for (let i = 0; i < 40; i++) addKill(col, 'wisp');
  assert.ok(col.got.includes('wisp_2'));
  assert.equal(spiritBonus(col, 'wisp'), 0.04);
  assert.equal(spiritBonus(col, 'bat'), 0);
  assert.deepEqual(col.fresh, ['wisp_1', 'wisp_2']);
});

test('first boss defeat gives the holo card; it gives no damage bonus', () => {
  const col = defaultCollection();
  assert.deepEqual(addKill(col, 'boss'), ['boss_4']);
  assert.equal(spiritBonus(col, 'boss'), 0);
  assert.deepEqual(addKill(col, 'boss'), ['boss_1']);
  assert.equal(spiritBonus(col, 'boss'), 0.02);
});

test('building levels unlock turret and helper cards, capped at +6%', () => {
  const col = defaultCollection();
  assert.deepEqual(noteLevel(col, 'lantern', 1), ['lantern_1']);
  assert.deepEqual(noteLevel(col, 'lantern', 10), ['lantern_2', 'lantern_3']);
  assert.equal(buildBonus(col, 'lantern'), 0.06);
  assert.deepEqual(noteLevel(col, 'lantern', 3), []); // lower levels never remove cards
  assert.deepEqual(noteLevel(col, 'fridge', 3), ['fridge_1', 'fridge_2']);
  assert.deepEqual(noteLevel(col, 'nope', 3), []);
});

test('skins unlock by card count', () => {
  const col = defaultCollection();
  assert.ok(skinUnlocked(col, 'classic'));
  assert.ok(!skinUnlocked(col, 'midnight'));
  for (const k of ['lantern', 'chime', 'torch']) noteLevel(col, k, 10);
  noteLevel(col, 'fridge', 1);
  assert.equal(ownedCount(col), 10);
  assert.ok(skinUnlocked(col, 'midnight'));
});

test('sanitize clamps counters, drops fake cards and locked skins', () => {
  const col = sanitizeCollection({
    kills: { wisp: 12, bat: -4, sheet: 'x' }, best: { lantern: 99, cat: 2 },
    got: ['wisp_1', 'wisp_3', 'fake'], fresh: ['wisp_3', 'wisp_1'], skin: 'sunrise',
  });
  assert.equal(col.kills.bat, 0); assert.equal(col.kills.sheet, 0);
  assert.equal(col.best.lantern, 10);
  assert.ok(col.got.includes('wisp_1') && !col.got.includes('wisp_3'));
  assert.ok(col.got.includes('lantern_3') && col.fresh.includes('lantern_3'));
  assert.equal(col.skin, 'classic');
  assert.deepEqual(sanitizeCollection(null), defaultCollection());
});
