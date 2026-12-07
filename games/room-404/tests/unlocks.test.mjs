import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNightQueue, nightBosses, bossKindFor, eliteCount, spiritUnlocked, ITEM_TYPES, ITEM_RUN_UNLOCK, itemUnlocked,
  itemsNewlyUnlocked, INSTANT_ITEMS, ITEM_PRICE, rollNightEvent, NIGHT_EVENTS, ambushCount, confettiDamage,
} from '../src/logic/rules.js';
import { makeRng } from '../src/logic/rng.js';
import { DEFAULTS } from '../src/config.js';

const cfg = { ...DEFAULTS };
const NEW = ['sock', 'blot', 'rattler', 'bride'];

test('first run: none of the newer spirits, every boss night is the Warden', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const rng = makeRng(seed);
    for (let n = 1; n <= 30; n++) {
      const q = buildNightQueue(n, cfg, rng, false, { runs: 0, bosses: nightBosses(n, cfg, rng, 0) });
      for (const k of NEW) assert.ok(!q.includes(k), `${k} on night ${n}`);
    }
  }
  assert.equal(bossKindFor(10, cfg, 0), 'boss');
  assert.equal(eliteCount(12, 0), 0);
  assert.deepEqual(nightBosses(10, cfg, () => 0, 0), ['boss']); // no Unlucky Night before the Bride is known
});

test('from run 2 the newer spirits join, each from its own night', () => {
  for (const k of NEW) assert.ok(spiritUnlocked(k, 1));
  const seen = {};
  for (let seed = 1; seed <= 60; seed++) {
    const rng = makeRng(seed);
    for (let n = 1; n <= 12; n++) {
      const q = buildNightQueue(n, cfg, rng, false, { runs: 1, bosses: nightBosses(n, cfg, rng, 1) });
      for (const k of q) if (NEW.includes(k)) seen[k] = Math.min(seen[k] || 99, n);
    }
  }
  assert.deepEqual(seen, { sock: 2, blot: 3, rattler: 6, bride: 10 });
});

test('five new items open on runs 2, 3, 4 and 5', () => {
  assert.equal(ITEM_TYPES.length, 9);
  assert.deepEqual(Object.keys(ITEM_RUN_UNLOCK), ['nightlight', 'toolbox', 'confetti', 'globe', 'superlight']);
  assert.ok(ITEM_TYPES.filter((k) => itemUnlocked(k, 0)).length === 4);
  assert.deepEqual(itemsNewlyUnlocked(0, 1), ['nightlight']);
  assert.deepEqual(itemsNewlyUnlocked(1, 2), ['toolbox']);
  assert.deepEqual(itemsNewlyUnlocked(2, 3), ['confetti']);
  assert.deepEqual(itemsNewlyUnlocked(3, 4), ['globe', 'superlight']);
  for (const k of ITEM_TYPES) assert.ok(ITEM_PRICE[k] > 0, k);
  assert.ok(!INSTANT_ITEMS.includes('confetti') && !INSTANT_ITEMS.includes('salt'));
  assert.equal(confettiDamage(10), 110);
});

test('night events: from night 3, never on boss nights or the FTUE night, about 40%', () => {
  assert.equal(rollNightEvent(2, cfg, () => 0, false, false), null);
  assert.equal(rollNightEvent(1, cfg, () => 0, true, false), null);
  assert.equal(rollNightEvent(5, cfg, () => 0, false, true), null);
  const rng = makeRng(9); let n = 0; const kinds = new Set();
  for (let i = 0; i < 4000; i++) {
    const e = rollNightEvent(7, cfg, rng, false, false);
    if (!e) continue;
    n++; kinds.add(e.kind); assert.ok(e.at >= 0.35 && e.at <= 0.7);
  }
  assert.ok(n > 1400 && n < 1800, 'events ' + n);
  assert.deepEqual([...kinds].sort(), [...NIGHT_EVENTS].sort());
  assert.equal(ambushCount(3), 3);
  assert.equal(ambushCount(16), 5);
});
