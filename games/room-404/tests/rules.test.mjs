import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../src/config.js';
import {
  levelCost, totalSpent, sellRefund, defenseMaxHp, turretStats, supportEffect, hpMult, spiritCount,
  spawnInterval, buildNightQueue, pickTarget, workGrade, workPay, runScore, repairCost,
} from '../src/logic/rules.js';
import { makeRng } from '../src/logic/rng.js';

const cfg = DEFAULTS;

test('turret upgrade costs follow 40 x 1.35^(L-2)', () => {
  assert.equal(levelCost(40, 1.35, 2), 40);
  assert.equal(levelCost(40, 1.35, 5), 98);
  assert.equal(levelCost(40, 1.35, 10), 441);
  assert.equal(levelCost(40, 1.35, 1), 0);
  assert.equal(totalSpent(50, 40, 1.35, 10), 1637);
  assert.equal(sellRefund(50, 40, 1.35, 1), 25);
});

test('defense hp per level', () => {
  assert.equal(defenseMaxHp('door', 1), 100);
  assert.equal(defenseMaxHp('door', 10), 460);
  assert.equal(defenseMaxHp('window', 2), 85);
  assert.equal(defenseMaxHp('wall', 3), 250);
});

test('turret stats scale and unlock perks', () => {
  const l1 = turretStats('lantern', 1, cfg);
  assert.equal(l1.damage, 6); assert.equal(l1.range, 260); assert.equal(l1.pierce, 1);
  const l10 = turretStats('lantern', 10, cfg);
  assert.equal(l10.pierce, 2); assert.ok(Math.abs(l10.range - 312) < 1e-9);
  assert.ok(l10.damage > 26 && l10.damage < 27);
  assert.equal(turretStats('chime', 10, cfg).stun, 0.5);
  assert.equal(turretStats('torch', 1, cfg).slow, 0.3);
  assert.equal(turretStats('torch', 10, cfg).slow, 0.48);
  assert.equal(turretStats('torch', 10, cfg).beams, 2);
  assert.ok(turretStats('lantern', 1, cfg, 1.2).period < 1);
});

test('support effects', () => {
  assert.ok(Math.abs(supportEffect('fridge', 1) - 0.12) < 1e-9);
  assert.ok(Math.abs(supportEffect('fridge', 5) - 0.36) < 1e-9);
  assert.equal(supportEffect('lamp', 3), 2);
  assert.equal(supportEffect('circle', 1), 3);
});

test('waves', () => {
  assert.equal(spiritCount(1, cfg, true), 4);
  assert.equal(spiritCount(1, cfg, false), 7);
  assert.equal(spiritCount(100, cfg, false), 60);
  assert.equal(spawnInterval(1), 2.4);
  assert.equal(spawnInterval(30), 0.6);
  assert.ok(Math.abs(hpMult(10, cfg) - 1.9) < 1e-9);
  const rng = makeRng(1);
  const q1 = buildNightQueue(1, cfg, rng, false);
  assert.ok(q1.every((k) => k === 'wisp'));
  const q5 = buildNightQueue(5, cfg, makeRng(2), false);
  assert.equal(q5.filter((k) => k === 'boss').length, 1);
  assert.equal(q5.length, spiritCount(5, cfg, false) + 1);
  assert.equal(q5[0], 'wisp'); assert.equal(q5[1], 'wisp');
  const q3 = buildNightQueue(3, cfg, makeRng(3), false);
  assert.ok(!q3.includes('bat') && !q3.includes('giggler') && !q3.includes('boss'));
});

test('target weights', () => {
  const rng = makeRng(9); const n = { door: 0, window: 0, wall: 0 };
  for (let i = 0; i < 4000; i++) n[pickTarget(rng, cfg.targetWeights)]++;
  assert.ok(n.door > 1800 && n.door < 2200);
  assert.ok(n.window > 1000 && n.window < 1400);
});

test('work grading and pay', () => {
  assert.equal(workGrade(22, 22), 'perfect');
  assert.equal(workGrade(32, 22), 'great');
  assert.equal(workGrade(42, 22), 'good');
  assert.equal(workGrade(70, 22), 'miss');
  assert.equal(workPay('perfect', 0, cfg), 12);
  assert.equal(workPay('perfect', 100, cfg), 18);
  assert.equal(workPay('good', 0, cfg, 0.2), 6);
  assert.equal(workPay('miss', 5, cfg), 0);
});

test('score and repair', () => {
  assert.equal(runScore(3, 42), 3042);
  assert.equal(repairCost(5), 3);
  assert.equal(repairCost(0), 0);
});
