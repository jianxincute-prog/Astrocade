import test from 'node:test';
import assert from 'node:assert/strict';
import { runScore, isNewBest } from '../src/logic/rules.js';

test('each sunrise in a run scores higher than the last', () => {
  assert.ok(runScore(2, 5) > runScore(1, 40));
  assert.equal(runScore(3, 12), 3012);
});

test('only a better score is sent to the leaderboard', () => {
  assert.equal(isNewBest(1005, 0), true);
  assert.equal(isNewBest(1005, undefined), true);
  assert.equal(isNewBest(1005, 1005), false);
  assert.equal(isNewBest(900, 2010), false);
  assert.equal(isNewBest(NaN, 0), false);
});
