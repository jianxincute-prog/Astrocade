import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const config = JSON.parse(await readFile(new URL("../game_config.json", import.meta.url), "utf8"));
function between(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  assert.ok(start !== -1 && end > start, `missing ${startMarker}`);
  return html.slice(start, end);
}
const plain = (value) => JSON.parse(JSON.stringify(value));

const ctx = vm.createContext({});
vm.runInContext(`
  ${between("/* tools:start */", "/* tools:end */")}
  globalThis.api = { TONGS_PRICE, MAGNET_PRICE, TOOL_SPECS, TOOL_NAMES, toolIsUnlocked, extrasThatFit, pickPartners };
`, ctx);
const g = ctx.api;
const ids = (list) => plain(list).map((c) => c.id);

// Specs: the claw takes one needle, the tongs two, the magnet up to four (same layer, wider reach, slower).
assert.deepEqual(["claw", "tongs", "magnet"].map((tool) => g.TOOL_SPECS[tool].extra), [0, 1, 3]);
assert.equal(g.TOOL_SPECS.magnet.sameLayer, true);
assert.equal(g.TOOL_SPECS.tongs.sameLayer, false);
assert.ok(g.TOOL_SPECS.magnet.radius > g.TOOL_SPECS.tongs.radius);
assert.ok(g.TOOL_SPECS.magnet.pickupSlow > 1 && g.TOOL_SPECS.claw.pickupSlow === 1 && g.TOOL_SPECS.tongs.pickupSlow === 1);
assert.deepEqual(["claw", "tongs", "magnet"].map((tool) => g.TOOL_NAMES[tool].length > 0), [true, true, true]);

// Unlock piles (piles finished + 1) and prices in code and config.
assert.deepEqual([0, 1, 2, 3, 10].map((n) => g.toolIsUnlocked("tongs", n)), [false, false, true, true, true]);
assert.deepEqual([0, 3, 4, 5, 10].map((n) => g.toolIsUnlocked("magnet", n)), [false, false, true, true, true]);
assert.equal(g.toolIsUnlocked("claw", 0), true);
assert.equal(g.toolIsUnlocked("laser", 99), false);
assert.equal(g.TONGS_PRICE, 60);
assert.equal(g.MAGNET_PRICE, 110);
assert.equal(config.upgrades.prices.tongs, g.TONGS_PRICE);
assert.equal(config.upgrades.prices.magnet, g.MAGNET_PRICE);
assert.ok(config.upgrades.prices.magnet > config.upgrades.prices.tongs, "the magnet costs more than the tongs");

// Extras that fit the cart: never negative, never above the tool's maximum.
assert.deepEqual([[0, 8, 3], [5, 8, 3], [6, 8, 3], [7, 8, 3], [8, 8, 3], [0, 8, 1], [6, 8, 1], [7, 8, 1], [30, 8, 3]].map(([s, c, m]) => g.extrasThatFit(s, c, m)),
  [3, 2, 1, 0, 0, 1, 1, 0, 0]);

// Partner choice: nearest first within the radius, the magnet only takes the same layer, at most `count`, none when nothing is near.
const primary = { x: 0, z: 0, layer: 3 };
const list = [
  { x: 1.2, z: 0, layer: 3, id: "c" },
  { x: 0.4, z: 0, layer: 3, id: "a" },
  { x: 0.7, z: 0, layer: 2, id: "other-layer" },
  { x: 0, z: 0.9, layer: 3, id: "b" },
  { x: 2.0, z: 0, layer: 3, id: "too-far" }
];
assert.deepEqual(ids(g.pickPartners(primary, list, 1.5, 3, true)), ["a", "b", "c"]);
assert.deepEqual(ids(g.pickPartners(primary, list, 1.5, 2, true)), ["a", "b"]);
assert.deepEqual(ids(g.pickPartners(primary, list, 1.5, 3, false)), ["a", "other-layer", "b"], "without the same-layer rule any layer counts");
assert.deepEqual(ids(g.pickPartners(primary, list, 1.0, 1, false)), ["a"]);
assert.deepEqual(plain(g.pickPartners(primary, list, 1.5, 0, true)), []);
assert.deepEqual(plain(g.pickPartners(primary, [], 1.5, 3, true)), []);
assert.deepEqual(ids(g.pickPartners(primary, [{ x: 0, z: -1.0, layer: 3, id: "edge" }], 1.0, 1, false)), ["edge"], "exactly at the radius counts");
assert.deepEqual(ids(g.pickPartners(primary, [{ x: 0.6, z: 0, layer: 3, id: "a" }, { x: -0.6, z: 0, layer: 3, id: "b" }], 1, 2, false)), ["a", "b"], "ties keep list order");

// Wiring.
assert.match(html, /const partners = choosePartners\(item\);\s*for \(const mate of partners\) promoteNeedle\(mate\);/, "the extra needles are promoted with the grab");
assert.match(html, /partners: partnerFlights,/, "the pickup animation carries the extra needles");
assert.match(html, /carriedPartners\.push\(mate\);/, "the extra needles are carried");
assert.match(html, /animation\.kind === "needle" && animation\.partners && animation\.partners\.length\) \{[\s\S]{0,200}removeItemMesh\(mate\);/, "the extra needles are stored with the first");
assert.match(html, /function choosePartners\(primary\) \{[\s\S]{0,360}extrasThatFit\(progress\.cartNeedles, getCartCapacity\(\), spec\.extra\)/, "extras are limited to what fits in the cart");
assert.match(html, /other\.definition\.trait === "tangled" && !other\.loosened\) continue;/, "tangled needles are never the partner");
assert.match(html, /isNeedleOpen\(other\) \|\| !isItemInReach\(other\)/, "the partner must be open and in reach");
assert.match(html, /tool: \(raw\.tool === "tongs" \|\| raw\.tool === "magnet"\) && rawUpgrades\[raw\.tool\] \? raw\.tool : "claw"/, "the tool is saved and needs to be owned");
assert.match(html, /if \(id === "tongs" \|\| id === "magnet"\) \{\s*buyTool\(id\);/, "the upgrade panel buys and swaps the tools");
assert.match(html, /carriedPartners = \[\];\s*currentAnimation = null;/, "the extra needles are dropped with the first");
assert.match(html, /mergeStaticMeshes\(clawAnchor, new Set\(\[jawLeft, jawRight, carryMount, skinGroups\[0\], tongsGroup, magnetGroup\]\), unifyLimb\)/, "the tool parts stay out of the baked claw");
assert.match(html, /tongsParts = \[tongsGroup, tongsJawL, tongsJawR\];\s*for \(const part of tongsParts\) part\.visible = false;/, "the tongs start hidden");
assert.match(html, /magnetParts = \[magnetGroup\];\s*for \(const part of magnetParts\) part\.visible = false;/, "the magnet starts hidden");
assert.match(html, /if \(jawLeft\) jawLeft\.visible = progress\.tool !== "magnet";/, "the magnet wand has no jaws");
assert.match(html, /\* \(item\.definition\.type === "needle" \? TOOL_SPECS\[progress\.tool\]\.pickupSlow : 1\)/, "the magnet is slower");
assert.match(html, /mate\.comboBonus = 0;/, "only the grabbed needle earns a combo bonus");

// Translations.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
for (const text of ["Tongkat Magnet", "Menarik 3-4 jarum satu lapisan sekaligus, tapi lebih lambat. Menggantikan cakar.", "Tersedia mulai tumpukan 5.", "Sedang dipakai.", "Siap dipakai.",
  "PAKAI MAGNET", "Alat diganti: Tongkat Magnet.", "Tongkat Magnet dipasang! Menarik 3-4 jarum satu lapisan.", "Tongkat Magnet terbuka mulai tumpukan 5.",
  "Koin belum cukup untuk tongkat ini.", "3 jarum tersimpan di Gerobak Arko.", "4 jarum tersimpan di Gerobak Arko.", "Penjepit Ganda", "Mengambil 2 jarum berdekatan sekaligus. Menggantikan cakar.", "Tersedia mulai tumpukan 3.", "Alat aktif: Penjepit Ganda.",
  "Alat aktif: Cakar.", "Dimiliki", "TERKUNCI", "PAKAI CAKAR", "PAKAI PENJEPIT", "Alat diganti: Penjepit Ganda.", "Alat diganti: Cakar.",
  "Penjepit Ganda dipasang! Mengambil 2 jarum sekaligus.", "Penjepit Ganda terbuka mulai tumpukan 3.", "Koin belum cukup untuk penjepit ini.",
  "2 jarum tersimpan di Gerobak Arko."]) {
  for (const lang of ["en", "ar"]) assert.notEqual(i18n.api.translateString(text, lang), text, `${lang}: ${text}`);
}

console.log("tools: specs, unlock piles and prices, extras that fit the cart, partner choice, wiring and translations passed");
