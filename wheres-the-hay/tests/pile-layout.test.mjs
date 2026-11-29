import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// index.html is a legacy inline-script game; extract the production generator rather than
// maintaining a test-only copy of its packing algorithm.
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `could not find ${name}`);
  // Parameters may hold default objects (options = {}), so the body starts at the first ") {".
  const open = source.indexOf(") {", start) + 2;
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

const pileBlock = html.slice(
  html.indexOf("/* pile:start */"),
  html.indexOf("/* pile:end */")
);
assert.ok(pileBlock.length > 100, "pile helper block markers are missing");
const retentionBlock = html.slice(html.indexOf("/* retention:start */"), html.indexOf("/* retention:end */"));
const playBlock = html.slice(html.indexOf("/* play:start */"), html.indexOf("/* play:end */"));
const productionGenerator = extractFunction(html, "makePileDefinition");
const prelude = `
  const PILE_LAYOUT_VERSION = 5;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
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
  ${pileBlock}
  ${playBlock}
  ${retentionBlock}
`;
const context = vm.createContext({});
vm.runInContext(`${prelude}
  ${productionGenerator}
  globalThis.makePileDefinition = makePileDefinition;
  globalThis.pileKindFor = pileKindFor;
  globalThis.PILE_LAYER_PALETTES = PILE_LAYER_PALETTES;
`, context);

const generate = context.makePileDefinition;
const plain = (value) => JSON.parse(JSON.stringify(value));

// Layout kinds rotate cone -> twin -> star with each finished pile.
assert.deepEqual([0, 1, 2, 3, 4, 5].map(context.pileKindFor), ["cone", "twin", "star", "cone", "twin", "star"]);

for (const kind of ["cone", "twin", "star"]) {
  for (const count of [20, 30, 50, 100]) {
    for (const seed of [1, 7, 42, 0xdeadbeef]) {
      const pile = generate(count, 1, seed, 0, { x: 0, z: 0 }, { kind });
      const needles = pile.items.filter(item => item.type === "needle");
      const straw = pile.items.find(item => item.type === "straw");
      const label = `${kind}/${count}/${seed}`;
      assert.equal(pile.layoutVersion, 5, label);
      assert.equal(pile.kind, kind, label);
      assert.equal(needles.length, count, label);
      assert.equal(pile.items.length, count + 1, label);
      assert.equal(new Set(pile.items.map(item => item.id)).size, pile.items.length, label);

      // Every needle carries its layer colour, and one layer is one colour.
      const colorByLayer = new Map();
      for (const needle of needles) {
        assert.match(needle.color, /^#[0-9a-f]{6}$/, label);
        if (colorByLayer.has(needle.layer)) assert.equal(colorByLayer.get(needle.layer), needle.color, label);
        colorByLayer.set(needle.layer, needle.color);
      }
      assert.ok(pile.layerCount >= 3 && pile.layerCount <= 6, label);
      const palette = context.PILE_LAYER_PALETTES[pile.layerCount];
      assert.equal(pile.hintColor, palette[pile.strawLayer], label);

      // Needles in the same layer keep a gap; none stack on top of each other.
      let closest = Infinity;
      for (let a = 0; a < needles.length; a++) {
        for (let b = a + 1; b < needles.length; b++) {
          if (needles[a].layer !== needles[b].layer) continue;
          closest = Math.min(closest, Math.hypot(needles[a].x - needles[b].x, needles[a].z - needles[b].z));
        }
      }
      assert.ok(closest >= 0.28, `${label}: same-layer needles only ${closest.toFixed(2)} apart`);

      // Spread over 360 degrees around the centre of its stack (checked on the whole pile for cone and star).
      if (kind !== "twin") {
        const angles = needles.map(item => Math.atan2(item.z, item.x));
        const sectors = new Set(angles.map(angle => Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 8) % 8));
        assert.ok(sectors.size >= 7, `${label}: needles should surround the pile (${sectors.size}/8 sectors)`);
      }

      // The bed is a round mound under everything, each item resting on its surface.
      const bedRadius = pile.width * 0.3;
      assert.equal(pile.width, pile.depth, label);
      for (const item of pile.items) {
        assert.ok(Math.hypot(item.x, item.z) <= bedRadius - 0.5, `${label}: item outside the bed`);
        assert.ok(item.restY > -0.05 && item.restY < 0.2, `${label}: restY ${item.restY}`);
      }

      // The hay sits in the layer reported by the pile, under exactly the needles above it in the tall stack.
      assert.equal(straw.layer, pile.layerCount - 1 - pile.strawLayer, label);
      assert.ok(pile.strawLayer >= 1, label);
      assert.ok(Math.hypot(straw.x, straw.z) < (kind === "twin" ? 2.2 : 0.3), `${label}: straw should be in the tall stack`);
      assert.ok(straw.coveringIds.length >= 1 && straw.coveringIds.length < count, label);
      const needleById = new Map(needles.map(item => [item.id, item]));
      assert.ok(straw.coveringIds.every(id => needleById.get(id).layer > straw.layer), `${label}: covers must lie above the hay`);
      if (kind !== "twin") {
        const above = needles.filter(item => item.layer > straw.layer).map(item => item.id).sort();
        assert.deepEqual(plain(straw.coveringIds).sort(), plain(above), `${label}: every needle above the hay covers it`);
      }
      const scaledStalkLength = (straw.length + 0.34) * 0.3;
      assert.ok(scaledStalkLength < Math.min(...needles.map(item => item.length)), label);

      const repeat = generate(count, 1, seed, 0, { x: 0, z: 0 }, { kind });
      assert.deepEqual(plain(pile.items), plain(repeat.items), `${label}: same seed, same pile`);
    }
  }
}

// A twin pile needs enough needles for two stacks; small piles fall back to a cone.
assert.equal(generate(12, 1, 5, 0, { x: 0, z: 0 }, { kind: "twin" }).kind, "cone");
assert.equal(generate(50, 1, 5, 0, { x: 0, z: 0 }, { kind: "bogus" }).kind, "cone");

// Cover count follows the configured target (22) on big piles, and the hay layer is the closest match.
for (const kind of ["cone", "star"]) {
  const cover = generate(100, 1, 3, 0, { x: 0, z: 0 }, { kind }).items.find(item => item.type === "straw").coveringIds.length;
  assert.ok(Math.abs(cover - 22) <= 10, `${kind}: cover ${cover} should be near 22`);
}

// The tutorial pile: 12 needles in layers of 4/4/4, hay under exactly 4.
const tutorial = generate(12, 1, 99, 0, { x: 0, z: 0 }, { coverCount: 4, layerCounts: [4, 4, 4], kind: "cone" });
assert.equal(tutorial.layerCount, 3);
assert.equal(tutorial.strawLayer, 1);
assert.equal(tutorial.items.find(item => item.type === "straw").coveringIds.length, 4);
assert.equal(tutorial.items.filter(item => item.type === "needle" && item.layer === 2).length, 4);

// Seeded piles vary the hay layer between sizes.
const strawLayers = new Set([10, 30, 50, 100].map(count => generate(count, 1, 8, 0, { x: 0, z: 0 }, { kind: "cone" }).strawLayer));
assert.ok(strawLayers.size >= 2, "different pile sizes should hide the hay at different depths");

const buildSingleStraw = extractFunction(html, "buildSingleStraw");
assert.equal((buildSingleStraw.match(/new THREE\.Mesh\(pileVisuals\.stalk,/g) || []).length, 1,
  "straw visual should contain exactly one continuous stalk");
assert.equal((buildSingleStraw.match(/new THREE\.Mesh\(pileVisuals\.grain,/g) || []).length, 1,
  "single stalk should have only one seed head");
assert.doesNotMatch(html, /buildHayBundle\(/,
  "legacy multi-stalk bundle visuals should be removed from the game");


for (const strawCount of [1, 2, 3]) {
  const pile = generate(50, strawCount, 0xabc123, 0, { x: 0, z: 0 }, { kind: "cone" });
  assert.equal(pile.items.filter(item => item.type === "needle").length, 50);
  assert.equal(pile.items.filter(item => item.type === "straw").length, strawCount);
  assert.equal(pile.items.length, 50 + strawCount);
}

// Old layouts must be regenerated while keeping earned items and player progress intact.
const productionNormalizer = extractFunction(html, "normalizeProgress");
const migrationContext = vm.createContext({});
vm.runInContext(`
  const PLAYER_LIMIT = 70;
  function clearPileSpot(x, z) { return { x, z }; }
  ${prelude}
  function validSavedLayout() { return false; }
  function getSpawnAreas() { return Array.from({ length: 9 }, (_, i) => ({ x: i, z: -i })); }
  function randomSeed() { return 1; }
  function siloLevelForStoredCount() { return 0; }
  ${productionGenerator}
  ${extractFunction(html, "freshPileTimer")}
  ${extractFunction(html, "normalizePileTimer")}
  ${productionNormalizer}
  globalThis.makePileDefinition = makePileDefinition;
  globalThis.normalizeProgress = normalizeProgress;
`, migrationContext);
const freshActivePile = migrationContext.makePileDefinition(50, 1, 123, 0, { x: 0, z: 0 });
const migrated = migrationContext.normalizeProgress({
  coins: 73,
  totalSortedNeedles: 2,
  totalStrawsFound: 1,
  pilesCompleted: 4,
  upgrades: { telescope: true, tongs: true },
  tool: "tongs",
  pileTimer: { started: true, elapsed: 41.5, done: false },
  cartLevel: 2,
  player: { x: 5, z: 6 },
  activePile: {
    layoutVersion: 3,
    seed: 123,
    areaIndex: 0,
    centerX: 0,
    centerZ: 0,
    needleCount: 50,
    strawCount: 1,
    removedNeedleIds: ["n0", "n22", "old-id"],
    storedStrawIds: ["s0", "old-straw"]
  }
}, { activePile: freshActivePile });
assert.equal(migrated.activePile.layoutVersion, 5);
assert.equal(migrated.activePile.kind, "twin", "five piles finished means the second layout of the rotation");
assert.ok(migrated.activePile.items.every(item => item.type !== "needle" || item.color), "migrated needles carry layer colours");
assert.deepEqual(Array.from(migrated.activePile.removedNeedleIds), ["n0", "n22"]);
assert.deepEqual(Array.from(migrated.activePile.storedStrawIds), ["s0"]);
assert.deepEqual(plain(migrated.pileTimer), { started: true, elapsed: 41.5, done: false }, "the pile timer survives a reload");
assert.deepEqual(plain(migrationContext.normalizeProgress({ coins: 1, activePile: null }, { activePile: freshActivePile }).pileTimer), { started: false, elapsed: 0, done: false });
assert.equal(migrated.cartLevel, 2, "the cart level survives a reload");
assert.equal(migrated.tool, "tongs", "an owned tool stays equipped");
assert.equal(migrated.upgrades.tongs, true);
assert.equal(migrationContext.normalizeProgress({ coins: 1, tool: "magnet", upgrades: { magnet: true }, activePile: null }, { activePile: freshActivePile }).tool, "magnet", "an owned magnet stays equipped");
assert.equal(migrationContext.normalizeProgress({ coins: 1, tool: "laser", upgrades: { tongs: true }, activePile: null }, { activePile: freshActivePile }).tool, "claw", "an unknown tool falls back to the claw");
assert.equal(migrationContext.normalizeProgress({ coins: 1, tool: "tongs", upgrades: {}, activePile: null }, { activePile: freshActivePile }).tool, "claw", "a tool that is not owned falls back to the claw");
assert.equal(migrationContext.normalizeProgress({ coins: 1, cartLevel: 9, activePile: null }, { activePile: freshActivePile }).cartLevel, 3, "a damaged level is clamped");
assert.equal(migrated.totalSortedNeedles, 2);
assert.equal(migrated.coins, 73);
assert.equal(migrated.totalStrawsFound, 1);
assert.equal(migrated.pilesCompleted, 4);
assert.deepEqual({ x: migrated.player.x, z: migrated.player.z }, { x: 5, z: 6 });

console.log("pile-layout: layered cone/twin/star layouts, hay layer hint, single-stalk visuals, legacy migration, and progress preservation passed");
