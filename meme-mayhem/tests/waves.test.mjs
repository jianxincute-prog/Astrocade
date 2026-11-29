import assert from 'node:assert/strict';
import { generateCityProps, PROP_TYPES, MEMES } from '../src/constants.js';

const props = generateCityProps(1);
assert.ok(props.length >= 50, 'City should have at least 50 props');
for (const p of props) {
  assert.ok(PROP_TYPES[p.type], `Unknown prop type ${p.type}`);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
}

assert.equal(MEMES.length, 5);
console.log('waves.test.mjs passed!');
