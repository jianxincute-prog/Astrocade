import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nightBosses, buildNightQueue, rollDayEvent, DAY_EVENTS, isBossKind, pizzaCoins } from '../src/logic/rules.js';
import { makeRng } from '../src/logic/rng.js';
import { DEFAULTS } from '../src/config.js';

const cfg = { ...DEFAULTS };
const bossesIn = (q) => q.filter(isBossKind);

test('a normal boss night has exactly one boss, other nights none', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rng = makeRng(seed);
    for (let n = 1; n <= 30; n++) {
      const q = buildNightQueue(n, cfg, rng, false, { bosses: nightBosses(n, cfg, rng) });
      assert.equal(bossesIn(q).length, n % 5 === 0 ? 1 : 0, `night ${n} seed ${seed}`);
    }
  }
});

test('the boss kind alternates: Warden on 5, 15; Bride on 10, 20', () => {
  const rng = () => 0.5;
  assert.deepEqual(nightBosses(5, cfg, rng), ['boss']);
  assert.deepEqual(nightBosses(10, cfg, rng), ['bride']);
  assert.deepEqual(nightBosses(15, cfg, rng), ['boss']);
  assert.deepEqual(nightBosses(7, cfg, rng), []);
});

test('Unlucky Night brings both bosses, only under the 0.001% roll', () => {
  assert.equal(cfg.doubleBossChance, 0.00001);
  assert.deepEqual(nightBosses(10, cfg, () => 0.000009), ['bride', 'boss']);
  assert.deepEqual(nightBosses(5, cfg, () => 0.000009), ['boss', 'bride']);
  assert.deepEqual(nightBosses(5, cfg, () => 0.00001), ['boss']);
  assert.deepEqual(nightBosses(4, cfg, () => 0), []); // never on a non-boss night
  const q = buildNightQueue(10, cfg, makeRng(3), false, { bosses: ['bride', 'boss'] });
  assert.deepEqual(bossesIn(q), ['bride', 'boss']);
  // the second boss arrives later in the night than the first
  assert.ok(q.indexOf('boss') > q.indexOf('bride'));
  // and the rate over many rolls stays tiny
  const rng = makeRng(42); let hits = 0;
  for (let i = 0; i < 200000; i++) if (nightBosses(5, cfg, rng).length > 1) hits++;
  assert.ok(hits <= 10, 'hits ' + hits);
});

test('day events: none on the first FTUE day or day 1, about 45% of days later', () => {
  assert.equal(rollDayEvent(1, cfg, () => 0, true), null);
  assert.equal(rollDayEvent(1, cfg, () => 0, false), null);
  const rng = makeRng(7); let n = 0; const kinds = new Set();
  for (let i = 0; i < 4000; i++) {
    const e = rollDayEvent(3, cfg, rng, false);
    if (!e) continue;
    n++; kinds.add(e.kind);
    assert.ok(e.at >= 10 && e.at <= 30);
  }
  assert.ok(n > 1600 && n < 2000, 'events ' + n);
  assert.deepEqual([...kinds].sort(), [...DAY_EVENTS].sort());
  assert.equal(rollDayEvent(3, { ...cfg, dayEventChance: 0 }, () => 0, false), null);
});

test('omen adds a quarter more spirits; pizza pays more later', () => {
  const a = buildNightQueue(8, cfg, makeRng(1), false).length;
  const b = buildNightQueue(8, cfg, makeRng(1), false, { extra: 0.25 }).length;
  assert.ok(b > a && b <= Math.round(a * 1.25) + 1);
  assert.equal(pizzaCoins(2), 25);
  assert.equal(pizzaCoins(10), 65);
});
