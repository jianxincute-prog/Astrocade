import assert from 'node:assert/strict';
import { test } from 'node:test';
import { internRate, internUpgradeCost, internSlotsOpen, INTERN_MAX, bossHp, SPIRITS } from '../src/logic/rules.js';
import { DEFAULTS } from '../src/config.js';

test('intern desks open after 3 and 5 finished runs', () => {
  assert.equal(internSlotsOpen(0), 0);
  assert.equal(internSlotsOpen(2), 0);
  assert.equal(internSlotsOpen(3), 1);
  assert.equal(internSlotsOpen(4), 1);
  assert.equal(internSlotsOpen(5), 2);
  assert.equal(internSlotsOpen(99), 2);
});

test('intern pay rises with level and upgrades stop at max', () => {
  assert.equal(internRate(0), 0);
  assert.ok(internRate(1) > 0 && internRate(2) > internRate(1) && internRate(3) > internRate(2));
  assert.ok(internUpgradeCost(1) > 0 && internUpgradeCost(2) > internUpgradeCost(1));
  assert.equal(internUpgradeCost(INTERN_MAX), 0);
});

test('each Warden is tougher than the last', () => {
  const a = bossHp(5, DEFAULTS), b = bossHp(10, DEFAULTS), c = bossHp(15, DEFAULTS);
  assert.ok(a >= SPIRITS.boss.hp && b > a * 1.3 && c > b);
});
