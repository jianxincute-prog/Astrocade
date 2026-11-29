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
  const open = html.indexOf(") {", start) + 2; // skip any `{}` default parameter
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === "{") depth++;
    if (html[i] === "}" && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`unclosed function ${name}`);
}

// Guide logic.
const guide = vm.createContext({});
vm.runInContext(`${between("/* ftue:start */", "/* ftue:end */")}\nglobalThis.api = { FTUE_PILE_NEEDLES, FTUE_PILE_COVER, FTUE_CAPTIONS, ftueChooseTarget, ftueStageFor, ftuePulsesAction };`, guide);
const g = guide.api;
assert.equal(g.FTUE_PILE_NEEDLES, 12);
assert.equal(g.FTUE_PILE_COVER, 4);

const player = { x: 0, z: 0 };
const needles = [
  { id: "n1", type: "needle", open: true, x: 5, z: 0 },
  { id: "n2", type: "needle", open: true, x: 2, z: 0 },
  { id: "n3", type: "needle", open: false, x: 1, z: 0 },
];
assert.equal(g.ftueChooseTarget(needles, player, null).id, "n2", "nearest open needle, closed ones ignored");
assert.equal(g.ftueChooseTarget(needles, player, "n1").id, "n1", "the player's own open choice wins");
assert.equal(g.ftueChooseTarget(needles, player, "n3").id, "n2", "a covered choice is not guided");
const withStraw = needles.concat([{ id: "s0", type: "straw", open: true, x: 9, z: 9 }]);
assert.equal(g.ftueChooseTarget(withStraw, player, "n1").id, "s0", "open hay beats everything");
assert.equal(g.ftueChooseTarget(needles.map((n) => ({ ...n, open: false })), player, null), null);

const base = { carried: null, nearCart: false, nearSilo: false, target: null, inReach: false };
assert.equal(g.ftueStageFor({ ...base, target: needles[1], inReach: false }), "move");
assert.equal(g.ftueStageFor({ ...base, target: needles[1], inReach: true }), "grab");
assert.equal(g.ftueStageFor({ ...base, target: withStraw[3], inReach: false }), "moveStraw");
assert.equal(g.ftueStageFor({ ...base, target: withStraw[3], inReach: true }), "grabStraw");
assert.equal(g.ftueStageFor({ ...base, carried: "needle" }), "drop");
assert.equal(g.ftueStageFor({ ...base, carried: "needle", nearCart: true }), "dropNear");
assert.equal(g.ftueStageFor({ ...base, carried: "straw" }), "store");
assert.equal(g.ftueStageFor({ ...base, carried: "straw", nearSilo: true }), "storeNear");
assert.equal(g.ftueStageFor(base), "none");
for (const stage of ["move", "moveStraw", "grab", "grabStraw", "drop", "dropNear", "store", "storeNear"]) {
  assert.ok(g.FTUE_CAPTIONS[stage], `caption for ${stage}`);
}
assert.deepEqual(Array.from(["grab", "grabStraw", "dropNear", "storeNear"].map(g.ftuePulsesAction)), [true, true, true, true]);
assert.deepEqual(Array.from(["move", "moveStraw", "drop", "store", "none"].map(g.ftuePulsesAction)), [false, false, false, false, false]);

// Every caption and the progress chip have English and Arabic text.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
for (const text of [...Object.values(g.FTUE_CAPTIONS), "Jarum menuju jerami: 3", "Jerami pertama! Belanjakan koin di UPGRADE."]) {
  assert.notEqual(i18n.api.translateString(text, "en"), text, `no English for ${text}`);
  assert.notEqual(i18n.api.translateString(text, "ar"), text, `no Arabic for ${text}`);
}
assert.equal(i18n.api.translateString("Jarum menuju jerami: 3", "en"), "Needles to the hay: 3");

// Tutorial pile: hay under exactly 4 needles; bigger piles aim for about 22 (60% cap on small piles).
const pile = vm.createContext({});
vm.runInContext(`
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
  ${between("/* pile:start */", "/* pile:end */")}
  ${extractFunction("makePileDefinition")}
  ${extractFunction("rewardForPile").replace(/numberAt\("progression\.baseReward", 25, 0, 10000\)/, "25").replace(/numberAt\("progression\.rewardStep", 5, 0, 1000\)/, "5")}
  globalThis.api = { makePileDefinition, rewardForPile };
`, pile);
const { makePileDefinition, rewardForPile } = pile.api;
for (const seed of [1, 7, 42, 0xdeadbeef, 123456]) {
  const p = makePileDefinition(12, 1, seed, 0, { x: 0, z: 0 }, { coverCount: 4, layerCounts: [4, 4, 4], kind: "cone" });
  const straw = p.items.find((i) => i.type === "straw");
  assert.equal(p.needleCount, 12);
  assert.equal(p.items.filter((i) => i.type === "needle").length, 12);
  assert.equal(straw.coveringIds.length, 4, "tutorial hay is covered by exactly 4 needles");
  const above = p.items.filter((i) => i.type === "needle" && i.layer > straw.layer).map((i) => i.id).sort();
  assert.deepEqual(Array.from(straw.coveringIds).sort(), Array.from(above), "only the cover needles lie above the hay");
}
for (const count of [50, 70, 100]) {
  const p = makePileDefinition(count, 1, 99, 0, { x: 0, z: 0 });
  const cover = p.items.find((i) => i.type === "straw").coveringIds.length;
  assert.ok(Math.abs(cover - 22) <= 10, `${count} needles keep a cover near 22 (got ${cover})`);
}
const cover30 = makePileDefinition(30, 1, 5, 0, { x: 0, z: 0 }).items.find((i) => i.type === "straw").coveringIds.length;
assert.ok(cover30 >= 10 && cover30 <= 24, `30-needle pile keeps its hay shallow (got ${cover30})`);

// Rewards never fall below the base for small piles, and keep growing above 50.
assert.equal(rewardForPile(12), 25);
assert.equal(rewardForPile(30), 25);
assert.equal(rewardForPile(50), 25);
assert.equal(rewardForPile(60), 30);
assert.equal(rewardForPile(100), 50);

// Wiring: tutorial pile, pile ladder and persistence exist in the game code.
assert.match(html, /makePileDefinition\(\s*FTUE_PILE_NEEDLES,[\s\S]{0,200}\{ coverCount: FTUE_PILE_COVER, layerCounts: FTUE_PILE_LAYERS, kind: "cone" \}/, "new players start on the tutorial pile");
assert.match(html, /current\.needleCount < 30\s*\? 30\s*:\s*current\.needleCount < 50\s*\? 50/, "pile ladder 12 -> 30 -> 50");
assert.match(html, /snapshot\.ftueDone = ftueDone;/, "tutorial progress is saved");
assert.match(html, /updateCamera\(dt\);\s*updateFtue\(dt\);/, "guide runs every frame after the camera");

console.log("ftue: target choice, stages, tutorial pile, rewards, translations and wiring passed");
