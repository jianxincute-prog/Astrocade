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
  ${extractFunction("makePileDefinition")}
  globalThis.api = { DAILY_TASK_TYPES, DAILY_TASK_COINS, DAILY_ALL_THREADS, SHOP_ITEMS, SHOP_NAMES, dayKeyFor, dailyTasksFor, dailyFresh,
    dailyNormalize, dailyAdd, dailyTaskText, secondsToMidnight, formatHoursMinutes, cosmeticsFresh, cosmeticsNormalize, cosmeticsBuy,
    cosmeticsEquip, pileTimeScore, formatPileScore, makePileDefinition };
`, ctx);
const g = ctx.api;

// Daily tasks: three different types, stable for a date, varied across dates, every type shows up.
assert.equal(g.dayKeyFor(new Date(2026, 10, 9)), "2026-11-09");
const seen = new Set();
const signatures = new Set();
for (let day = 1; day <= 30; day++) {
  const key = g.dayKeyFor(new Date(2026, 10, day));
  const tasks = plain(g.dailyTasksFor(key));
  assert.equal(tasks.length, 3);
  assert.equal(new Set(tasks.map((t) => t.type)).size, 3, `${key}: three different task types`);
  assert.deepEqual(tasks, plain(g.dailyTasksFor(key)), "same date, same tasks");
  assert.ok(tasks.every((t) => t.progress === 0 && !t.done && t.target >= 1));
  tasks.forEach((t) => seen.add(t.type));
  signatures.add(tasks.map((t) => t.type).join());
}
assert.equal(seen.size, g.DAILY_TASK_TYPES.length, "every task type appears within a month");
assert.ok(signatures.size >= 8, `daily sets vary (${signatures.size})`);

// Progress: capped at the target, completion reported once, the all-done flag needs every task.
const daily = plain(g.dailyFresh("2026-11-09"));
const first = daily.tasks[0];
let result = plain(g.dailyAdd(daily, first.type, first.target - 1));
assert.equal(result.completed.length, 0);
result = plain(g.dailyAdd(daily, first.type, 5));
assert.equal(result.completed.length, 1);
assert.equal(daily.tasks[0].progress, first.target, "progress never exceeds the target");
assert.equal(plain(g.dailyAdd(daily, first.type, 5)).completed.length, 0, "a finished task is not completed twice");
assert.equal(plain(g.dailyAdd(daily, "not-a-type", 9)).allDone, false);
for (const task of daily.tasks) result = plain(g.dailyAdd(daily, task.type, task.target));
assert.equal(result.allDone, true);

// Saved tasks: kept on the same date, replaced on a new date, repaired when damaged.
const saved = plain(g.dailyFresh("2026-11-09"));
saved.tasks[1].progress = 1;
saved.bonusGiven = true;
const same = plain(g.dailyNormalize(saved, "2026-11-09"));
assert.equal(same.tasks[1].progress, 1);
assert.equal(same.bonusGiven, true);
const next = plain(g.dailyNormalize(saved, "2026-11-10"));
assert.equal(next.day, "2026-11-10");
assert.equal(next.bonusGiven, false);
assert.ok(next.tasks.every((t) => t.progress === 0));
for (const bad of [null, 5, {}, { day: "2026-11-09", tasks: [] }]) assert.equal(plain(g.dailyNormalize(bad, "2026-11-09")).tasks.length, 3);
const tampered = plain(g.dailyFresh("2026-11-09"));
tampered.tasks[0].progress = 9999;
assert.equal(g.dailyNormalize(tampered, "2026-11-09").tasks[0].progress, tampered.tasks[0].target);

// Reset clock.
assert.equal(g.secondsToMidnight(new Date(2026, 10, 9, 23, 59, 0)), 60);
assert.equal(g.formatHoursMinutes(5 * 3600 + 12 * 60 + 30), "05:12");
for (const type of g.DAILY_TASK_TYPES) assert.ok(g.dailyTaskText(type, 3).includes("3"));

// Cosmetics.
const fresh = plain(g.cosmeticsFresh());
assert.deepEqual(fresh, { threads: 0, owned: { hat: ["straw"], claw: ["steel"] }, equipped: { hat: "straw", claw: "steel" } });
const wallet = g.cosmeticsFresh();
wallet.threads = 4;
assert.deepEqual(plain(g.cosmeticsBuy(wallet, "hat", "beanie")), { status: "bought", need: 0 });
assert.equal(wallet.threads, 0);
assert.deepEqual(plain(g.cosmeticsBuy(wallet, "hat", "beanie")), { status: "owned", need: 0 });
assert.deepEqual(plain(g.cosmeticsBuy(wallet, "claw", "gold")), { status: "poor", need: 8 });
assert.deepEqual(plain(g.cosmeticsBuy(wallet, "hat", "nope")), { status: "unknown", need: 0 });
assert.equal(wallet.threads, 0, "a failed purchase costs nothing");
assert.equal(g.cosmeticsEquip(wallet, "hat", "beanie"), true);
assert.equal(g.cosmeticsEquip(wallet, "hat", "crown"), false, "cannot wear what is not owned");
assert.equal(wallet.equipped.hat, "beanie");
const repaired = plain(g.cosmeticsNormalize({ threads: -5, owned: { hat: ["crown", "ghost"], claw: [] }, equipped: { hat: "cap", claw: "gold" } }));
assert.equal(repaired.threads, 0);
assert.deepEqual(repaired.owned, { hat: ["straw", "crown"], claw: ["steel"] });
assert.deepEqual(repaired.equipped, { hat: "straw", claw: "steel" }, "equipped items must be owned");
assert.deepEqual(plain(g.cosmeticsNormalize(null)), fresh);
for (const kind of ["hat", "claw"]) {
  assert.equal(g.SHOP_ITEMS[kind][0].price, 0, "the default item is free");
  for (const item of g.SHOP_ITEMS[kind]) assert.ok(g.SHOP_NAMES[kind][item.id], `${kind}:${item.id} has a name`);
}

// Golden needles: about 1 in 15, only on needles, only when asked, never changing the layout.
let golden = 0;
let needleTotal = 0;
for (let seed = 1; seed <= 40; seed++) {
  const plainPile = g.makePileDefinition(50, 1, seed, 0, { x: 0, z: 0 }, { kind: "cone" });
  const pile = g.makePileDefinition(50, 1, seed, 0, { x: 0, z: 0 }, { kind: "cone", golden: true });
  assert.ok(plainPile.items.every((i) => i.trait === undefined));
  assert.ok(pile.items.filter((i) => i.type === "straw").every((i) => i.trait === undefined));
  assert.deepEqual(plain(pile.items.map((i) => ({ ...i, trait: undefined }))), plain(plainPile.items.map((i) => ({ ...i, trait: undefined }))));
  golden += pile.items.filter((i) => i.trait === "golden").length;
  needleTotal += 50;
}
const rate = golden / needleTotal;
assert.ok(rate > 1 / 15 - 0.03 && rate < 1 / 15 + 0.03, `golden rate ${rate.toFixed(3)} should be near 1/15`);
const both = g.makePileDefinition(100, 1, 9, 0, { x: 0, z: 0 }, { kind: "cone", golden: true, traits: true });
const kinds = new Set(both.items.map((i) => i.trait).filter(Boolean));
assert.ok(kinds.has("golden") && kinds.has("tangled") && kinds.has("heavy"), "traits and golden needles can share a pile");

// Fastest pile: lower score is better, small piles do not count.
assert.equal(g.pileTimeScore(120, 50), 240);
assert.equal(g.formatPileScore(240), "2.40");
assert.equal(g.pileTimeScore(60, 29), 0, "piles under 30 needles are not ranked");
assert.equal(g.pileTimeScore(0, 50), 0);
assert.equal(g.pileTimeScore(0.01, 100), 1);
assert.equal(config.persistent_storage_config.leaderboard.sort_ascending, true, "the board ranks the lowest score first");
assert.match(html, /sort_ascending: true/, "the in-code default matches game_config.json");

// Wiring.
assert.match(html, /dailyEvent\("needles", 1\);/);
assert.match(html, /collectGoldenThread\(\);/);
assert.match(html, /dailyEvent\("sell", plan\.paid\);/);
assert.match(html, /dailyEvent\("hay", 1\);\s*if \(withinTarget\) dailyEvent\("fast", 1\);/);
assert.match(html, /golden: true \}/, "new piles can hold golden needles");
assert.match(html, /const running = rulesActive\(\) && progress\.pileTimer\.started/, "the pile clock runs even when the timer chip is off");
assert.match(html, /addScoreToLeaderboard\(score\);/);
for (const id of ["menu-daily", "menu-shop", "daily-overlay", "shop-overlay", "thread-chip"]) assert.ok(html.includes(`id="${id}"`), id);

// Translations.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
const samples = [
  "TUGAS HARIAN", "KOLEKSI", "Tugas Harian", "Koleksi", "Topi", "Cakar", "Topi Jerami", "Topi Merah", "Topi Rajut", "Mahkota", "Baja", "Tembaga",
  "Mint", "Emas", "DIPAKAI", "PAKAI", "Dibeli! Langsung dipakai.", "Benang emas ditemukan! +1", "Selesaikan ketiganya: +2 benang emas",
  "Semua tugas selesai! Benang emas sudah diterima.", "Semua tugas harian selesai! +2 benang emas.", "10 Tumpukan Tercepat",
  "Waktu terbaik per jarum", "Tutup tugas harian", "Tutup koleksi", "Berganti dalam 05:12", "Tugas selesai! +20 koin.", "Benang emas ×3",
  "4 benang", "Kurang 2 benang emas.", "Waktu terbaik per jarum · terbaikmu 2.40 dtk", "2.40 dtk",
  "Waktu per jarum, tumpukan 30 jarum atau lebih. Makin kecil makin cepat."
];
for (const type of g.DAILY_TASK_TYPES) samples.push(g.dailyTaskText(type, g.DAILY_TASK_TARGETS ? 1 : 2));
for (const text of samples) {
  for (const lang of ["en", "ar"]) {
    if (text === "Mint" && lang === "en") continue;
    assert.notEqual(i18n.api.translateString(text, lang), text, `${lang}: ${text}`);
  }
}
assert.equal(i18n.api.translateString("Berganti dalam 05:12", "en"), "Resets in 05:12");
assert.equal(i18n.api.translateString("2.40 dtk", "en"), "2.40 s");
assert.equal(i18n.api.translateString(g.dailyTaskText("combo", 2), "en"), "Reach combo ×1.5 2 times");

console.log("retention: daily tasks, golden needles, cosmetics, fastest-pile score, wiring and translations passed");
