import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPIRITS, buildNightQueue, bossKindFor, eliteCount, bossHp, isBossKind, BRIDE, ELITE } from '../src/logic/rules.js';
import { SPIRIT_KINDS, CARD_BY_ID, defaultCollection, addKill } from '../src/logic/cards.js';
import { makeRng } from '../src/logic/rng.js';
import { DEFAULTS } from '../src/config.js';

test('bosses alternate: Warden on 5, 15; Crimson Bride on 10, 20', () => {
  assert.equal(bossKindFor(4, DEFAULTS), null);
  assert.equal(bossKindFor(5, DEFAULTS), 'boss');
  assert.equal(bossKindFor(10, DEFAULTS), 'bride');
  assert.equal(bossKindFor(15, DEFAULTS), 'boss');
  assert.equal(bossKindFor(20, DEFAULTS), 'bride');
  const q10 = buildNightQueue(10, DEFAULTS, makeRng(4), false);
  assert.equal(q10.filter((k) => k === 'bride').length, 1);
  assert.ok(!q10.includes('boss'));
  assert.ok(isBossKind('bride') && isBossKind('boss') && !isBossKind('rattler'));
  assert.ok(bossHp(20, DEFAULTS, 'bride') > bossHp(10, DEFAULTS, 'bride'));
});

test('new minions show up on their nights; the elite from night 6', () => {
  const kinds = (n) => new Set(Array.from({ length: 30 }, (_, i) => buildNightQueue(n, DEFAULTS, makeRng(n * 100 + i), false)).flat());
  assert.ok(!kinds(1).has('sock'));
  assert.ok(kinds(2).has('sock') && !kinds(2).has('blot'));
  assert.ok(kinds(3).has('blot'));
  assert.ok(!kinds(5).has('rattler'));
  assert.equal(eliteCount(6), 1); assert.equal(eliteCount(12), 1); assert.equal(eliteCount(16), 2);
  assert.equal(buildNightQueue(6, DEFAULTS, makeRng(1), false).filter((k) => k === 'rattler').length, 1);
  assert.ok(ELITE.armorCut < 1 && BRIDE.songSlow < 1 && BRIDE.insideTaps > 2);
  for (const k of ['sock', 'blot', 'rattler', 'bride']) assert.ok(SPIRITS[k]);
});

test('each new spirit has cards; the Bride has a Holo card', () => {
  for (const k of ['sock', 'blot', 'rattler', 'bride']) {
    assert.ok(SPIRIT_KINDS.includes(k));
    for (const tier of [1, 2, 3]) assert.ok(CARD_BY_ID[`${k}_${tier}`]);
  }
  assert.ok(CARD_BY_ID.bride_4);
  const col = defaultCollection();
  assert.deepEqual(addKill(col, 'bride'), ['bride_4', 'bride_1']);
});
