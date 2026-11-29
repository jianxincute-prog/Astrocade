import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
function between(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  assert.ok(start !== -1 && end > start, `missing ${startMarker}`);
  return html.slice(start, end);
}
function extractFunction(name) {
  const start = html.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `could not find ${name}`);
  const open = html.indexOf(") {", start) + 2;
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === "{") depth++;
    if (html[i] === "}" && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`unclosed function ${name}`);
}
const plain = (value) => JSON.parse(JSON.stringify(value));

const ctx = vm.createContext({});
vm.runInContext(`
  const PILE_LAYOUT_VERSION = 5;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const values = { "pile.strawCover": 22 };
  function numberAt(path, fallback) { return values[path] ?? fallback; }
  function makeRng(seed) {
    let value = (seed >>> 0) || 1;
    return function () {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  ${between("/* pile:start */", "/* pile:end */")}
  ${between("/* retention:start */", "/* retention:end */")}
  ${between("/* play:start */", "/* play:end */")}
  ${between("/* filler:start */", "/* filler:end */")}
  ${extractFunction("makePileDefinition")}
  globalThis.api = { fillerCountFor, fillerRemaining, fillerVisibleCount, planFillerNeedles, hayGlowStrength, makePileDefinition, makeRng, FILLER_MIN, FILLER_MAX };
`, ctx);
const g = ctx.api;

// Counts: none on the tutorial pile, 3 per needle in 36..300, scaled by the quality factor.
assert.equal(g.fillerCountFor(12, 1), 0);
assert.equal(g.fillerCountFor(30, 1), 90);
assert.equal(g.fillerCountFor(50, 1), 150);
assert.equal(g.fillerCountFor(100, 1), 300);
assert.equal(g.fillerCountFor(100, 0.4), 120);
assert.equal(g.fillerCountFor(50, 0.75), 113);
assert.ok(g.fillerCountFor(13, 1) >= g.FILLER_MIN);
assert.ok(g.fillerCountFor(500, 1) <= g.FILLER_MAX);

// Plans: deterministic, inside the bed, never above the anchor, always clear of every hay.
for (const kind of ["cone", "twin", "star"]) {
  for (const count of [30, 50, 100]) {
    for (const seed of [1, 7, 42, 0xdeadbeef]) {
      const options = { kind, traits: count > 30, golden: true };
      const pile = g.makePileDefinition(count, 1, seed, 0, { x: 0, z: 0 }, options);
      const total = g.fillerCountFor(count, 1);
      const plan = g.planFillerNeedles(pile, g.makeRng, total);
      const label = `${kind}/${count}/${seed}`;
      assert.equal(plan.length, total, label);
      assert.deepEqual(plain(plan), plain(g.planFillerNeedles(pile, g.makeRng, total)), `${label}: same seed, same plan`);
      const straws = pile.items.filter((i) => i.type === "straw");
      const hayFloor = Math.min(...straws.map((s) => s.restY + s.layer * 0.16));
      const bedRadius = pile.width * 0.3;
      let highest = -Infinity;
      for (const f of plan) {
        assert.ok(Math.hypot(f.x, f.z) <= bedRadius - 0.59, `${label}: inside the bed`);
        assert.ok(f.y >= -0.035, `${label}: not below the ground`);
        assert.ok(f.y <= hayFloor - 0.1 + 1e-9 || f.y <= 0.2, `${label}: filler at ${f.y} must stay under the hay (${hayFloor})`);
        assert.match(f.color, /^#[0-9a-f]{6}$/);
        assert.ok(f.length >= 0.55 && f.length <= 0.9);
        highest = Math.max(highest, f.y);
      }
      // The hay is the thing to find: nothing may reach within 0.1 of its height.
      assert.ok(highest <= Math.max(hayFloor - 0.1, 0.2) + 1e-9, `${label}: highest filler ${highest}`);
    }
  }
}
assert.deepEqual(plain(g.planFillerNeedles(g.makePileDefinition(50, 1, 3, 0, { x: 0, z: 0 }, {}), g.makeRng, 0)), []);

// The first n entries of a plan are a sample of the whole (quality tiers just show fewer).
const pile = g.makePileDefinition(50, 1, 5, 0, { x: 0, z: 0 }, { kind: "cone" });
const full = g.planFillerNeedles(pile, g.makeRng, 150);
const heights = (list) => list.reduce((sum, f) => sum + f.y, 0) / list.length;
assert.ok(Math.abs(heights(full.slice(0, 60)) - heights(full)) < 0.05, "a partial plan has the same spread");

// Glow: faint while buried, brighter as covers go, never negative, and it pulses.
const buried = g.hayGlowStrength(0, 22, 0);
const half = g.hayGlowStrength(11, 22, 0);
const open = g.hayGlowStrength(22, 22, 0);
assert.ok(buried > 0.3 && buried < half && half < open, `glow grows: ${buried} < ${half} < ${open}`);
assert.ok(g.hayGlowStrength(0, 0, 0) > 0.8, "no covers means fully open");
assert.notEqual(g.hayGlowStrength(5, 22, 0.1), g.hayGlowStrength(5, 22, 1.2), "the glow pulses");
for (let t = 0; t < 10; t += 0.37) assert.ok(g.hayGlowStrength(3, 22, t) > 0);

// Thinning: none gone at the start, all gone after two thirds of the needles, never below 0 or above the tier's count.
assert.equal(g.fillerRemaining(0, 50), 1);
assert.equal(g.fillerRemaining(25, 50), 0.25);
assert.equal(g.fillerRemaining(34, 50), 0);
assert.equal(g.fillerRemaining(50, 50), 0);
assert.equal(g.fillerRemaining(3, 0), 1);
let last = Infinity;
for (let removed = 0; removed <= 50; removed++) {
  const visible = g.fillerVisibleCount(150, g.fillerRemaining(removed, 50));
  assert.ok(visible <= last && visible >= 0 && visible <= 150, `monotonic at ${removed}`);
  last = visible;
}
assert.equal(g.fillerVisibleCount(150, 1), 150);
assert.equal(g.fillerVisibleCount(150, 0), 0);
assert.equal(g.fillerVisibleCount(60, 0.5), 30);

// Wiring.
assert.match(html, /buildPileFiller\(definition\);\s*buildHayGlows\(definition\);/, "built with the pile");
assert.match(html, /disposePileFiller\(\);\s*disposeInstancedNeedles\(\);/, "freed with the pile");
assert.match(html, /updateHayGlows\(gameClock\);/, "glow follows the covers");
assert.match(html, /\n\s+updateFillerCount\(\);\s*refreshMenuLabels\(\);/, "quality changes the filler count");
assert.match(html, /mesh\.raycast = \(\) => \{\};/, "the glow cannot be tapped");
assert.match(html, /updateHayGlows\(gameClock\);\s*updateFillerThinning\(\);/, "thinning runs every frame");
assert.match(html, /order: plan\.map\(\(entry, index\) => index\)\.sort\(\(a, b\) => plan\[b\]\.y - plan\[a\]\.y\)/, "the highest fillers go first");
assert.ok(!/activeItemRoots\.push\(pileFiller/.test(html), "filler is never in the tap list");

console.log("filler: counts per tier, safe placement under the hay, partial plans, glow strength and wiring passed");
