import assert from 'node:assert/strict';
import {
  computeComboMultiplier,
  calculatePropPoints,
  canCrushProp,
  computeNextSize,
  getSizeTierLabel,
  getUnlockedMemeIds,
  getNewlyUnlockedMemes,
  normalizeJoystick,
} from '../src/scoring.js';

// Combo multiplier
assert.equal(computeComboMultiplier(0), 1);
assert.equal(computeComboMultiplier(1), 1);
assert.equal(computeComboMultiplier(4), 2);
assert.equal(computeComboMultiplier(25), 6);

// Points with fever
assert.equal(calculatePropPoints(100, 1, false), 100);
assert.equal(calculatePropPoints(100, 1, true), 200);

// Crushability
assert.equal(canCrushProp(1.0, 1.9, false), false);
assert.equal(canCrushProp(1.0, 1.9, true), true); // Fever smashes anything
assert.equal(canCrushProp(2.0, 1.9, false), true);

// Growth & tier labels
assert.equal(computeNextSize(1.0, 0.2, 1, 4.2), 1.2);
assert.equal(computeNextSize(4.1, 0.5, 1, 4.2), 4.2);
assert.equal(getSizeTierLabel(1.0), 'SMOL');
assert.equal(getSizeTierLabel(1.5), 'CHONK');
assert.equal(getSizeTierLabel(2.2), 'GIANT');
assert.equal(getSizeTierLabel(3.2), 'TITAN');

// Unlocks
assert.deepEqual(getUnlockedMemeIds(0), ['doge', 'frog']);
assert.equal(getUnlockedMemeIds(7000).length, 5);
const newly = getNewlyUnlockedMemes(1000, 2000);
assert.equal(newly.length, 1);
assert.equal(newly[0].id, 'cat');

// Joystick
assert.deepEqual(normalizeJoystick(3, 4, 85, 8), { x: 0, z: 0, mag: 0 });
const j = normalizeJoystick(100, 0, 85, 8);
assert.equal(j.mag, 1);
assert.ok(j.x > 0.99);

console.log('scoring.test.mjs passed!');
