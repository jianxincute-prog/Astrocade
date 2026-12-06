import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TURRET_TYPES, TURRET_RUN_UNLOCK, turretTypeUnlocked, turretsNewlyUnlocked, turretStats } from '../src/logic/rules.js';
import { sanitizeRun } from '../src/logic/save.js';
import { DEFAULTS } from '../src/config.js';

test('fairy lights open after 2 finished runs, pillow cannon after 3', () => {
  assert.deepEqual(TURRET_TYPES.slice(3), ['fairy', 'pillow']);
  assert.equal(TURRET_RUN_UNLOCK.fairy, 2);
  assert.equal(TURRET_RUN_UNLOCK.pillow, 3);
  for (const k of ['lantern', 'chime', 'torch']) assert.ok(turretTypeUnlocked(k, 0));
  assert.ok(!turretTypeUnlocked('fairy', 1));
  assert.ok(turretTypeUnlocked('fairy', 2));
  assert.ok(!turretTypeUnlocked('pillow', 2));
  assert.ok(turretTypeUnlocked('pillow', 3));
  assert.deepEqual(turretsNewlyUnlocked(1, 2), ['fairy']);
  assert.deepEqual(turretsNewlyUnlocked(2, 3), ['pillow']);
  assert.deepEqual(turretsNewlyUnlocked(3, 4), []);
});

test('new turrets deal damage in their own way', () => {
  const f1 = turretStats('fairy', 1, DEFAULTS), f10 = turretStats('fairy', 10, DEFAULTS);
  assert.equal(f1.chains, 2); assert.equal(f10.chains, 4);
  assert.ok(f1.falloff < 1 && f1.hop > 0 && f10.damage > f1.damage);
  const p1 = turretStats('pillow', 1, DEFAULTS), p10 = turretStats('pillow', 10, DEFAULTS);
  assert.ok(p1.splash > 0 && p1.stun > 0 && p10.splash > p1.splash && p10.stun > p1.stun);
  assert.ok(p1.period > f1.period && p1.damage > f1.damage);
});

test('saved runs keep the new turret types', () => {
  const r = sanitizeRun({ turrets: [{ type: 'fairy', lvl: 3, spent: 90 }, { type: 'pillow', lvl: 1, spent: 50 }, { type: 'nope' }] });
  assert.equal(r.turrets[0].type, 'fairy');
  assert.equal(r.turrets[1].type, 'pillow');
  assert.equal(r.turrets[2], null);
});
