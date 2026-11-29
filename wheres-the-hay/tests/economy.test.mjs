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

const ctx = vm.createContext({});
vm.runInContext(`
  const values = ${JSON.stringify({
    "progression.baseReward": config.progression.baseReward,
    "progression.rewardStep": config.progression.rewardStep
  })};
  function numberAt(path, fallback) { return values[path] ?? fallback; }
  ${between("/* economy:start */", "/* economy:end */")}
  ${between("/* play:start */", "/* play:end */")}
  ${extractFunction("rewardForPile").replace(/numberAt\("progression\.baseReward", 25, 0, 10000\)/, 'numberAt("progression.baseReward", 25)').replace(/numberAt\("progression\.rewardStep", 5, 0, 1000\)/, 'numberAt("progression.rewardStep", 5)')}
  globalThis.api = { sellPlan, cartHasRoom, CART_BASE_CAPACITY, CART_LEVEL_CAPACITY, CART_LEVEL_PRICE, CART_LEVEL_NAMES, CART_MAX_LEVEL, cartLevelFrom, cartCapacityForLevel, cartUpgradePrice, rewardForPile, pileTimerTarget, TIME_BONUS_COINS, NEEDLE_SELL_PRICE, NEEDLE_SELL_CAP_PER_PILE };
`, ctx);
const g = ctx.api;
const plain = (value) => JSON.parse(JSON.stringify(value));

// Config and code defaults agree.
assert.equal(config.economy.sellPrice, g.NEEDLE_SELL_PRICE);
assert.equal(config.economy.sellCapPerPile, g.NEEDLE_SELL_CAP_PER_PILE);

// One sale: Rini takes the whole cart, pays only while the pile's demand cap has room, never negative.
assert.deepEqual(plain(g.sellPlan(7, 0, 1, 12)), { count: 7, paid: 7, coins: 7, capped: false });
assert.deepEqual(plain(g.sellPlan(30, 0, 1, 12)), { count: 30, paid: 12, coins: 12, capped: true });
assert.deepEqual(plain(g.sellPlan(30, 9, 1, 12)), { count: 30, paid: 3, coins: 3, capped: true });
assert.deepEqual(plain(g.sellPlan(30, 12, 1, 12)), { count: 30, paid: 0, coins: 0, capped: true });
assert.deepEqual(plain(g.sellPlan(0, 0, 1, 12)), { count: 0, paid: 0, coins: 0, capped: false }, "empty cart is not a cap");
assert.deepEqual(plain(g.sellPlan(5, 40, 2, 12)), { count: 5, paid: 0, coins: 0, capped: true });
assert.deepEqual(plain(g.sellPlan(5.9, -3, 2, 12)), { count: 5, paid: 5, coins: 10, capped: false });

// Cart capacity: starts at 8 (config and code agree), full at the limit, and the tutorial pile fits.
assert.equal(config.economy.cartCapacity, g.CART_BASE_CAPACITY);
assert.equal(g.CART_BASE_CAPACITY, 8);
assert.equal(g.cartHasRoom(7, 8), true);
assert.equal(g.cartHasRoom(8, 8), false);
assert.equal(g.cartHasRoom(40, 8), false, "an old save with a bigger stock counts as full");
assert.ok(g.CART_BASE_CAPACITY >= 4, "the 4-needle tutorial fits in the cart");
// A full cart can always be emptied: Rini takes everything even after her pay limit.
const stockLeft = g.sellPlan(g.CART_BASE_CAPACITY, 12, 1, 12);
assert.equal(stockLeft.count, g.CART_BASE_CAPACITY);
assert.equal(stockLeft.coins, 0);

// Wiring.
assert.match(html, /progress\.cartNeedles \+= 0|progress\.cartNeedles\+\+;/, "stored needles join the sellable stock");
assert.match(html, /progress\.cartNeedles -= plan\.count;/, "a sale empties the cart stock");
assert.match(html, /progress\.pileSold = 0;/, "the demand cap resets with each pile");
assert.match(html, /if \(cartBlocksCarried\(\)\) \{\s*playHaptic\("warning"\);\s*showToast\("Gerobak penuh! Jual jarum ke Bu Rini\."/, "a full cart refuses the drop");
assert.match(html, /if \(plan\.paid > 0\) dailyEvent\("sell", plan\.paid\);/, "daily sell counts paid needles");
assert.match(html, /cartBlocksCarried\(\) && isNearNpc\(\)\) \{\s*sellNeedles\(\);/, "with a full cart and a needle in hand, Rini's button sells");
assert.match(html, /!selected && isNearNpc\(\)/, "selling only when nothing is selected next to the buyer");
assert.match(html, /JUAL\\n" \+ sale\.count \+ " JARUM"/, "action button shows the number to sell");

// Economy timeline: the player collects the covering needles of each pile, finds the hay, sells what Bu Rini will take
// and buys upgrades as soon as the coins allow. pile 1 is the 12-needle tutorial, then 30, 50, 60, 70 ...
const prices = [
  config.upgrades.prices.telescope,
  config.upgrades.prices.servo,
  config.upgrades.prices.scanner,
  config.upgrades.prices.siloCapacity
];
function simulate(extraPerPile) {
  const counts = [12, 30, 50, 60, 70, 80];
  let coins = 0;
  let stock = 0;
  const bought = [];
  counts.forEach((count, index) => {
    const pile = index + 1;
    const cover = pile === 1 ? 4 : Math.min(22, Math.ceil(count * 0.6));
    stock += cover;
    const sale = g.sellPlan(stock, 0, config.economy.sellPrice, config.economy.sellCapPerPile);
    stock -= sale.count;
    coins += g.rewardForPile(count) + sale.coins + (pile === 1 ? 0 : extraPerPile);
    while (bought.length < prices.length && coins >= prices[bought.length]) {
      coins -= prices[bought.length];
      bought.push(pile);
    }
  });
  return bought;
}
const careful = simulate(0); // no time bonus, no combo
assert.equal(careful[0], 1, `first upgrade at the end of pile 1 (got ${careful})`);
assert.ok(careful[3] >= 4 && careful[3] <= 5, `fourth upgrade on pile 4-5 without any bonus (got ${careful})`);
const quick = simulate(g.TIME_BONUS_COINS + 3); // time bonus plus a few combo coins every pile
assert.equal(quick[0], 1);
assert.ok(quick[3] <= careful[3] && quick[3] >= 4, `a quick player is not slower and not before pile 4 (got ${quick})`);
assert.ok(careful.every((pile, i) => i === 0 || pile >= careful[i - 1]), "upgrades are bought in order");

// Cart levels: capacities 8 / 14 / 22 / 32, prices 25 / 45 / 70 (config and code agree), the level is clamped, the last level has no price.
assert.deepEqual(plain(g.CART_LEVEL_CAPACITY), [8, 14, 22, 32]);
assert.equal(g.CART_LEVEL_NAMES.length, 4);
assert.deepEqual([0, 1, 2, 3, 4, -2, "x", 1.9].map(g.cartLevelFrom), [0, 1, 2, 3, 3, 0, 0, 1]);
assert.deepEqual([0, 1, 2, 3, 9].map((level) => g.cartCapacityForLevel(level, 8)), [8, 14, 22, 32, 32]);
assert.equal(g.cartCapacityForLevel(0, 12), 12, "level 0 follows economy.cartCapacity");
assert.equal(g.cartCapacityForLevel(1, 20), 20, "an upgrade never shrinks the cart");
const cartPrices = [0, config.upgrades.prices.cart1, config.upgrades.prices.cart2, config.upgrades.prices.cart3];
assert.deepEqual(cartPrices, plain(g.CART_LEVEL_PRICE));
assert.deepEqual([0, 1, 2, 3].map((level) => g.cartUpgradePrice(level, cartPrices)), [25, 45, 70, null]);
assert.ok(cartPrices.every((price, i) => i === 0 || price > cartPrices[i - 1]), "each cart costs more than the last");
assert.match(html, /if \(id === "cart"\) \{\s*buyCartUpgrade\(\);/, "the upgrade panel buys carts");
assert.match(html, /cartLevel: clamp\(Math\.floor\(Number\(raw\.cartLevel\) \|\| 0\), 0, 3\)/, "the cart level is saved");

// Buying order: telescope, cart 2, servo, cart 3, scanner, silo, cart 4. A careful player (no bonuses) has the second cart by pile 2
// and everything by pile 8; the 12-needle tutorial still fits in the starter cart.
function simulateOrder(order, extraPerPile) {
  const counts = [12, 30, 50, 60, 70, 80, 90, 100];
  let coins = 0;
  let stock = 0;
  const bought = [];
  counts.forEach((count, index) => {
    const pile = index + 1;
    const cover = pile === 1 ? 4 : Math.min(22, Math.ceil(count * 0.6));
    stock += cover;
    const sale = g.sellPlan(stock, 0, config.economy.sellPrice, config.economy.sellCapPerPile);
    stock -= sale.count;
    coins += g.rewardForPile(count) + sale.coins + (pile === 1 ? 0 : extraPerPile);
    while (bought.length < order.length && coins >= order[bought.length]) {
      coins -= order[bought.length];
      bought.push(pile);
    }
  });
  return bought;
}
const order = [config.upgrades.prices.telescope, cartPrices[1], config.upgrades.prices.servo, cartPrices[2], config.upgrades.prices.scanner,
  config.upgrades.prices.siloCapacity, cartPrices[3]];
const carefulOrder = simulateOrder(order, 0);
assert.equal(carefulOrder.length, order.length, `all seven purchases happen within 8 piles (got ${carefulOrder})`);
assert.ok(carefulOrder[1] <= 2, `second cart by pile 2 (got ${carefulOrder})`);
assert.ok(carefulOrder[6] <= 8, `last cart by pile 8 (got ${carefulOrder})`);
assert.ok(simulateOrder(order, 13)[6] <= carefulOrder[6], "bonuses never slow the player down");
assert.ok(g.CART_LEVEL_CAPACITY[0] >= 4, "the tutorial's 4 needles fit the starter cart");

// Selling is not a loophole: the most a pile can pay is the cap, far below a hay reward.
assert.ok(config.economy.sellPrice * config.economy.sellCapPerPile <= g.rewardForPile(50), "selling never out-earns the hay");

// Translations.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
for (const text of ["Bu Rini ingin membeli jarum dari gerobak. Tekan JUAL.", "Bu Rini sudah punya cukup jarum untuk tumpukan ini.",
  "Gerobak masih kosong. Taruh jarum dulu.", "JUAL\n7 JARUM", "Bu Rini membeli 7 jarum! +7 koin.",
  "GEROBAK\nPENUH", "Gerobak penuh! Jual jarum ke Bu Rini.", "Jatah bayar Bu Rini habis, tapi ia tetap menerima jarummu.", "Gerobak 5/8",
  "Bu Rini mengambil 12 jarum, 5 dibayar. +5 koin.", "Bu Rini menerima 8 jarum, tanpa bayaran lagi."]) {
  for (const lang of ["en", "ar"]) assert.notEqual(i18n.api.translateString(text, lang), text, `${lang}: ${text}`);
}
assert.equal(i18n.api.translateString("JUAL\n7 JARUM", "en"), "SELL\n7 NEEDLES");
assert.equal(i18n.api.translateString("Bu Rini membeli 7 jarum! +7 koin.", "en"), "Rini bought 7 needles! +7 coins.");

console.log("economy: sale plan, caps, upgrade timeline, wiring and translations passed");
