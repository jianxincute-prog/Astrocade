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
  ${between("/* play:start */", "/* play:end */")}
  ${extractFunction("makePileDefinition")}
  globalThis.api = { COMBO_WINDOW, HEAVY_SPEED_FACTOR, TIME_BONUS_COINS, pileTimerTarget, comboMultiplier, comboBonusCoins,
    comboOnPickup, comboOnStore, comboExpired, formatClock, formatMultiplier, pileHasTraits, makePileDefinition };
`, ctx);
const g = ctx.api;

// Timer target grows with the pile; the bonus is a flat +10.
assert.equal(g.pileTimerTarget(30), 98);
assert.equal(g.pileTimerTarget(50), 123);
assert.equal(g.pileTimerTarget(100), 185);
assert.equal(g.TIME_BONUS_COINS, 10);
assert.equal(g.formatClock(98), "1:38");
assert.equal(g.formatClock(59.2), "1:00");
assert.equal(g.formatClock(-3), "0:00");

// Combo: x1 for a first pickup, +0.25 per link up to x2, extra coins 0/1/1/2/2.
assert.deepEqual([1, 2, 3, 4, 5, 9].map(g.comboMultiplier), [1, 1.25, 1.5, 1.75, 2, 2]);
assert.deepEqual([1, 1.25, 1.5, 1.75, 2].map(g.comboBonusCoins), [0, 1, 1, 2, 2]);
assert.equal(g.formatMultiplier(1.75), "1.75");
assert.equal(g.formatMultiplier(2), "2");

let state = g.comboOnPickup(null, 10);
assert.equal(state.count, 1);
assert.equal(state.deadline, Infinity, "no timeout while the needle is being carried");
state = g.comboOnStore(state, 12);
assert.equal(state.deadline, 12 + g.COMBO_WINDOW);
const chained = g.comboOnPickup(state, 13.9);
assert.equal(chained.count, 2);
assert.equal(chained.multiplier, 1.25);
const late = g.comboOnPickup(state, 14.1);
assert.equal(late.count, 1, "a pickup after the window starts a new chain");
assert.equal(g.comboExpired(state, 13.9), false);
assert.equal(g.comboExpired(state, 14.1), true);
assert.equal(g.comboExpired(null, 99), false);

// Traits: none before the third pile, seeded, only on needles, both kinds appear.
assert.equal(g.pileHasTraits(0), false);
assert.equal(g.pileHasTraits(1), false);
assert.equal(g.pileHasTraits(2), true);
for (const seed of [1, 7, 42, 0xdeadbeef]) {
  const plainPile = g.makePileDefinition(50, 1, seed, 0, { x: 0, z: 0 }, { kind: "cone" });
  assert.ok(plainPile.items.every((item) => item.trait === undefined), "no traits unless requested");
  const pile = g.makePileDefinition(50, 1, seed, 0, { x: 0, z: 0 }, { kind: "cone", traits: true });
  const repeat = g.makePileDefinition(50, 1, seed, 0, { x: 0, z: 0 }, { kind: "cone", traits: true });
  assert.deepEqual(plain(pile.items), plain(repeat.items), "same seed, same traits");
  assert.deepEqual(plain(pile.items.map((i) => ({ ...i, trait: undefined }))), plain(plainPile.items.map((i) => ({ ...i, trait: undefined }))),
    "traits never change the layout");
  assert.ok(pile.items.filter((item) => item.type === "straw").every((item) => item.trait === undefined));
  const tangled = pile.items.filter((item) => item.trait === "tangled").length;
  const heavy = pile.items.filter((item) => item.trait === "heavy").length;
  assert.ok(tangled >= 1 && tangled <= 14, `tangled count ${tangled}`);
  assert.ok(heavy >= 1 && heavy <= 14, `heavy count ${heavy}`);
}

// Wiring in the game code.
assert.match(html, /carriedHeavy\(\) \? HEAVY_SPEED_FACTOR : 1/, "heavy needles slow the carrier");
assert.match(html, /function carriedHeavy\(\) \{\s*return \(carriedItem && carriedItem\.definition\.trait === "heavy"\) \|\| carriedPartners\.some\(\(mate\) => mate\.definition\.trait === "heavy"\);/, "a heavy needle in hand slows the carrier");
assert.match(html, /item\.definition\.trait === "tangled" && !item\.loosened/, "tangled needles need a second grab");
assert.match(html, /traits: pileHasTraits\(progress\.pilesCompleted\)/, "new piles get traits from the third pile on");
assert.match(html, /snapshot\.timer = timerSetting\.enabled;/, "timer setting is saved");
assert.match(html, /progress\.pileTimer = freshPileTimer\(\);/, "each pile restarts the timer");
assert.match(html, /function rulesActive\(\) \{\s*return !!progress && progress\.activePile\.needleCount > FTUE_PILE_NEEDLES;/, "tutorial pile has no timer or combo");

// Translations for every new string and pattern.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
const samples = [
  "Pengatur waktu", "Bonus koin bila selesai cepat", "Bonus waktu hilang", "Benang kusut! Tekan AMBIL sekali lagi.",
  "Jarum berat! Gerakmu melambat.", "KOMBO ×1.5", "Kombo ×1.75! +2 koin.", "Jerami ditemukan! +25 koin · Bonus waktu +10"
];
for (const text of samples) {
  for (const lang of ["en", "ar"]) assert.notEqual(i18n.api.translateString(text, lang), text, `${lang}: ${text}`);
}
assert.equal(i18n.api.translateString("KOMBO ×1.5", "en"), "COMBO ×1.5");
assert.equal(i18n.api.translateString("Jerami ditemukan! +25 koin · Bonus waktu +10", "en"), "Hay found! +25 coins · Time bonus +10");

console.log("gameplay: timer target, combo chain, tangled and heavy traits, wiring and translations passed");
