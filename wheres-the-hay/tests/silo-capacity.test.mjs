import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `missing ${name}`);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unclosed function ${name}`);
}

const capacity = extractFunction("siloCapacityForLevel");
const price = extractFunction("siloUpgradeCostForLevel");
const levelForStored = extractFunction("siloLevelForStoredCount");
const context = vm.createContext({});
vm.runInContext(`
  const SILO_BASE_CAPACITY = 25;
  const SILO_CAPACITY_STEP = 25;
  const SILO_MAX_CAPACITY_LEVEL = 9999;
  ${capacity}
  ${price}
  ${levelForStored}
  globalThis.api = { siloCapacityForLevel, siloUpgradeCostForLevel, siloLevelForStoredCount };
`, context);

const api = context.api;
assert.equal(api.siloCapacityForLevel(0), 25);
assert.equal(api.siloCapacityForLevel(1), 50);
assert.equal(api.siloCapacityForLevel(4), 125);
assert.equal(api.siloCapacityForLevel(-1), 25);
assert.equal(api.siloCapacityForLevel(999999), 250000);
assert.equal(api.siloLevelForStoredCount(0, 0), 0);
assert.equal(api.siloLevelForStoredCount(25, 0), 0);
assert.equal(api.siloLevelForStoredCount(26, 0), 1);
assert.equal(api.siloLevelForStoredCount(51, 0), 2);
assert.equal(api.siloLevelForStoredCount(0, 3), 3);
assert.equal(api.siloUpgradeCostForLevel(0, 60), 60);
assert.equal(api.siloUpgradeCostForLevel(1, 60), 100);
assert.equal(api.siloUpgradeCostForLevel(2, 60), 140);
console.log("silo-capacity: base capacity, +25 upgrades and escalating prices passed");
