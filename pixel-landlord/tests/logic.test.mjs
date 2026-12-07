import test from "node:test";
import assert from "node:assert/strict";
import { startingRooms, makeRng, roomRent, matchRoom, makeTenant, firstTenant, arrivalStep, roomCoinStep, collectCoin, moveIn, unlockRoom, roomUnlockCost, coinValue, FURNITURE, SLOTS, furnitureById, roomAppeal, roomTags, budgetBonus, placeFurniture, sellFurniture, autoCollectValue, TENANT_TYPES, WISHES, moodStep, fixComplaint, rentLimit, rentTooHigh, moodCoinFactor, REPAIRS, rentDayStep, rentDayCoins, comboAfter, rushResult, itemsWithTag, favoriteOf, hasFavorite, tenantType, neighbourRooms, relation, neighbourMood, neighbourHearts, pickComplaint, buildingScore, starsFor, starProgress, floorCost, buildFloor, floorsOf, typesForStars, MAX_FLOORS, eventStep, pickEvent, eventHeartLoss, parcelCoins, birthdayGift, eventDuration, EVENT_KINDS } from "../src/logic.js";
import { readConfig, PARAMS } from "../src/config.js";

const cfg = readConfig({});

test("defaults come from PARAMS and are clamped", () => {
  assert.equal(cfg.arrivalEvery, 15);
  const c = readConfig({ cfg: { arrivalEvery: 999, maxWaiting: 2.6, rentBase: "x" } });
  assert.equal(c.arrivalEvery, PARAMS.arrivalEvery.max);
  assert.equal(c.maxWaiting, 3);
  assert.equal(c.rentBase, PARAMS.rentBase.def);
});

test("rent comes from furniture appeal", () => {
  const rooms = startingRooms();
  assert.deepEqual(rooms.map((r) => roomRent(r, cfg)), [10, 10, 12, 10]);
  assert.deepEqual(rooms.map((r) => roomTags(r)), [["cozy"], ["green"], ["quiet"], ["cozy"]]);
});

test("first tenant is a perfect match for room 0 and affordable", () => {
  const rooms = startingRooms();
  assert.equal(matchRoom(firstTenant(), rooms[0], cfg), "green");
  assert.equal(matchRoom(firstTenant(), rooms[1], cfg), "yellow");
  assert.equal(matchRoom(firstTenant(), rooms[2], cfg), "none");
});

test("red when rent is over budget; none when taken", () => {
  const rooms = startingRooms();
  rooms[2].open = true;
  const poor = { id: 5, type: "student", budget: 11, wish: "quiet", look: 0 };
  assert.equal(matchRoom(poor, rooms[2], cfg), "red");
  assert.equal(moveIn(poor, rooms[2], cfg), "red");
  assert.equal(rooms[2].tenant, null);
  assert.equal(moveIn(firstTenant(), rooms[0], cfg), "green");
  assert.equal(rooms[0].tenant.mood, cfg.moodGreen);
  assert.equal(matchRoom(poor, rooms[0], cfg), "none");
});

test("tenants are valid and deterministic per seed", () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 200; i++) {
    const t = makeTenant(a, i);
    assert.deepEqual(t, makeTenant(b, i));
    const type = TENANT_TYPES.find((x) => x.id === t.type);
    assert.ok(type && t.budget >= type.budget[0] && t.budget <= type.budget[1]);
    assert.ok(WISHES.includes(t.wish));
    assert.ok(t.look >= 0 && t.look < 3);
  }
});

test("with the starting budget bonus every tenant type can afford the starting rooms", () => {
  const rooms = startingRooms();
  const bonus = budgetBonus(rooms, cfg);
  assert.equal(bonus, 2);
  for (const type of TENANT_TYPES) assert.ok(type.budget[0] + bonus >= roomRent(rooms[0], cfg), type.id);
  assert.equal(makeTenant(makeRng(3), 1, 5).budget, makeTenant(makeRng(3), 1).budget + 5);
});

test("furniture catalog: every wish has an item, prices and appeal are positive", () => {
  for (const wish of WISHES) assert.ok(FURNITURE.some((item) => item.tag === wish), wish);
  for (const item of FURNITURE) assert.ok(item.price > 0 && item.appeal > 0, item.id);
  assert.equal(furnitureById("piano").tag, "music");
  assert.equal(furnitureById("nope"), null);
});

test("placing furniture: pays, fills the slot, raises rent, adds tags, refuses bad cases", () => {
  const rooms = startingRooms();
  const room = rooms[0];
  let r = placeFurniture(room, 1, "plant", 20, cfg);
  assert.deepEqual(r, { ok: true, coins: 14, reason: null, wishMet: false, loved: false });
  assert.equal(roomAppeal(room), 2);
  assert.equal(roomRent(room, cfg), 12);
  assert.deepEqual(roomTags(room), ["cozy", "green"]);
  assert.equal(placeFurniture(room, 1, "bed", 99, cfg).reason, "slot");
  assert.equal(placeFurniture(room, SLOTS, "bed", 99, cfg).reason, "slot");
  assert.equal(placeFurniture(room, 2, "piano", 39, cfg).reason, "coins");
  assert.equal(placeFurniture(room, 2, "sofa", 99, cfg).reason, "item");
  assert.equal(placeFurniture(rooms[2], 1, "bed", 99, cfg).reason, "locked");
});

test("a tenant whose wish arrives gets happier; losing it brings mood down", () => {
  const room = startingRooms()[1];
  const tenant = { id: 3, type: "musician", budget: 14, wish: "music", look: 0 };
  assert.equal(moveIn(tenant, room, cfg), "yellow");
  assert.equal(room.tenant.mood, cfg.moodYellow);
  const r = placeFurniture(room, 2, "piano", 40, cfg);
  assert.ok(r.ok && r.wishMet);
  assert.equal(room.tenant.mood, cfg.moodGreen);
  assert.equal(placeFurniture(room, 3, "piano", 40, cfg).wishMet, false);
  assert.deepEqual(sellFurniture(room, 2, cfg), { ok: true, refund: 20 });
  assert.equal(room.tenant.mood, cfg.moodGreen); // the second piano still plays
  sellFurniture(room, 3, cfg);
  assert.equal(room.tenant.mood, cfg.moodYellow);
  assert.deepEqual(sellFurniture(room, 3, cfg), { ok: false, refund: 0 });
});

test("budget bonus follows the average appeal of open rooms", () => {
  const rooms = startingRooms();
  placeFurniture(rooms[0], 1, "piano", 99, cfg);
  placeFurniture(rooms[1], 1, "kitchen", 99, cfg);
  assert.equal(budgetBonus(rooms, cfg), 2 * Math.floor((6 + 5) / 2));
  assert.equal(budgetBonus(rooms.map((r) => ({ ...r, open: false })), cfg), 0);
});

test("arrivals: one every arrivalEvery seconds, paused when the queue is full", () => {
  const s = { waiting: 0, timer: 0 };
  let n = 0;
  for (let i = 0; i < 310; i++) n += arrivalStep(s, 0.1, cfg); // 31 s
  assert.equal(n, 2);
  s.waiting = 3;
  for (let i = 0; i < 300; i++) n += arrivalStep(s, 0.1, cfg);
  assert.equal(n, 2);
});

test("coins pop, pay full when tapped, half when left alone", () => {
  const room = startingRooms()[0];
  moveIn(firstTenant(), room, cfg);
  let event = null;
  let steps = 0;
  for (; steps < 400 && !event; steps++) event = roomCoinStep(room, 0.1, cfg);
  assert.equal(event.kind, "pop");
  // the first coin comes firstCoinAfter seconds after moving in
  assert.ok(Math.abs(steps * 0.1 - cfg.firstCoinAfter) < 0.15, "first coin at " + steps * 0.1);
  assert.equal(event.value, coinValue(10 * moodCoinFactor(room.tenant.mood), cfg.coinShare));
  assert.equal(collectCoin(room), event.value);
  assert.equal(collectCoin(room), 0);
  // then one every coinEvery seconds
  event = null;
  for (steps = 0; steps < 400 && !event; steps++) event = roomCoinStep(room, 0.1, cfg);
  assert.ok(Math.abs(steps * 0.1 - cfg.coinEvery) < 0.15, "next coin at " + steps * 0.1);
  let auto = null;
  for (let i = 0; i < 400 && !auto; i++) auto = roomCoinStep(room, 0.1, cfg);
  assert.equal(auto.kind, "auto");
  assert.equal(auto.value, autoCollectValue(event.value, cfg.autoCollectRatio));
  assert.equal(room.coin, null);
});

test("unlocking needs enough coins", () => {
  const room = startingRooms()[2];
  assert.deepEqual(unlockRoom(room, 10, 30), { ok: false, coins: 10, reason: "coins" });
  assert.deepEqual(unlockRoom(room, 35, 30), { ok: true, coins: 5, reason: null });
  assert.equal(room.open, true);
  assert.equal(unlockRoom(room, 99, 30).reason, "open");
});

test("locked rooms get pricier floor by floor; open rooms cost nothing", () => {
  const rooms = startingRooms();
  assert.deepEqual(rooms.filter((r) => !r.open).map((r) => roomUnlockCost(r, cfg)), [30, 60]);
  assert.deepEqual(rooms.filter((r) => r.open).map((r) => r.id), [0, 1]);
});

const fixedRng = (value) => () => value;

test("a wish met lets the tenant accept higher rent", () => {
  const room = startingRooms()[0];
  moveIn(firstTenant(), room, cfg); // budget 12, wish cozy (the bed)
  assert.equal(rentLimit(room.tenant, room, cfg), 18);
  placeFurniture(room, 1, "tv", 99, cfg); // rent 16
  assert.equal(rentTooHigh(room, cfg), false);
  placeFurniture(room, 2, "bookshelf", 99, cfg); // rent 20
  assert.equal(rentTooHigh(room, cfg), true);
  sellFurniture(room, 0, cfg); // bed gone: wish lost, limit back to 12
  assert.equal(rentLimit(room.tenant, room, cfg), 12);
});

test("complaints come on a clock; rent trouble comes 4x sooner", () => {
  const room = startingRooms()[0];
  moveIn(firstTenant(), room, cfg);
  let event = null;
  for (let i = 0; i < 301 && !event; i++) event = moodStep(room, 0.1, cfg, fixedRng(0.1));
  assert.equal(event.kind, "complain");
  assert.ok(REPAIRS.includes(event.type));
  const pricey = startingRooms()[0];
  moveIn(firstTenant(), pricey, cfg);
  pricey.furniture = ["bed", "piano", "ac", null]; // rent 26 > 18
  event = null;
  let steps = 0;
  for (; steps < 300 && !event; steps++) event = moodStep(pricey, 0.1, cfg, fixedRng(0.1));
  assert.equal(event.type, "rent");
  assert.ok(steps <= 76);
});

test("ignored complaints cost hearts until the tenant moves out", () => {
  const room = startingRooms()[0];
  moveIn(firstTenant(), room, cfg);
  room.tenant.complaint = { type: "leak", age: 0 };
  const events = [];
  for (let i = 0; i < 2000 && room.tenant; i++) {
    const e = moodStep(room, 0.1, cfg, fixedRng(0.1));
    if (e) events.push(e.kind);
  }
  assert.deepEqual(events, ["moodDown", "moodDown", "moodDown", "leave"]);
  assert.equal(room.tenant, null);
});

test("repairs are fixed with a tap; rent and wish complaints need the room to change", () => {
  const room = startingRooms()[1]; // plant: green
  moveIn({ ...firstTenant(), wish: "music" }, room, cfg);
  assert.equal(room.tenant.mood, cfg.moodYellow);
  room.tenant.complaint = { type: "wifi", age: 3 };
  assert.equal(fixComplaint(room, 1, cfg.fixCost).reason, "coins");
  assert.deepEqual(fixComplaint(room, 5, cfg.fixCost), { ok: true, coins: 3, reason: null });
  assert.equal(room.tenant.mood, cfg.moodYellow + 1);
  room.tenant.complaint = { type: "wish", age: 0 };
  assert.equal(fixComplaint(room, 50, cfg.fixCost).reason, "needs");
  room.tenant.budget = 30;
  placeFurniture(room, 1, "piano", 99, cfg);
  assert.equal(moodStep(room, 0.1, cfg, fixedRng(0.9)).kind, "solved");
  assert.equal(room.tenant.complaint, null);
});

test("content tenants regain hearts; coins grow with hearts", () => {
  const room = startingRooms()[0];
  moveIn(firstTenant(), room, cfg);
  room.tenant.complaintTimer = -1000;
  let up = null;
  for (let i = 0; i < 401 && !up; i++) up = moodStep(room, 0.1, cfg, fixedRng(0.1));
  assert.deepEqual(up, { kind: "moodUp", mood: 5 });
  assert.deepEqual([1, 3, 5].map(moodCoinFactor), [0.5, 1, 1.5]);
});

test("the week clock warns once, then starts Rent Day and restarts", () => {
  const clock = { timer: 0, warned: false };
  const events = [];
  for (let i = 0; i < 2350; i++) { const e = rentDayStep(clock, 0.1, cfg); if (e) events.push([e, Math.round(i / 10)]); }
  assert.deepEqual(events.map((e) => e[0]), ["warn", "start", "warn"]);
  assert.equal(events[1][1], 120);
});

test("Rent Day coins add up to full rent x hearts; 5 hearts add a tip", () => {
  const room = startingRooms()[0];
  assert.deepEqual(rentDayCoins(room, cfg), []);
  moveIn(firstTenant(), room, cfg); // rent 10, mood 4
  let coins = rentDayCoins(room, cfg);
  assert.equal(coins.length, 6);
  assert.equal(coins.reduce((s, c) => s + c.value, 0), Math.round(10 * 1.25));
  assert.ok(coins.every((c) => !c.tip && c.value >= 2));
  room.tenant.mood = 5;
  coins = rentDayCoins(room, cfg);
  assert.equal(coins.length, 8);
  assert.deepEqual(coins[7], { value: 3, tip: true });
  room.tenant.mood = 1;
  coins = rentDayCoins(room, cfg);
  assert.equal(coins.length, 3);
  assert.equal(coins.reduce((s, c) => s + c.value, 0), 5);
});

test("combo chains within the window; results pay leftovers, combo and perfect bonus", () => {
  assert.equal(comboAfter(3, 0.5, cfg), 4);
  assert.equal(comboAfter(3, 1.5, cfg), 1);
  assert.deepEqual(rushResult(40, 40, 0, 12, cfg), { collected: 40, auto: 0, comboBonus: 2, perfectBonus: 8, perfect: true, stars: 3, payout: 50 });
  const partial = rushResult(25, 40, 15, 4, cfg);
  assert.equal(partial.stars, 2);
  assert.equal(partial.payout, 25 + 7);
  assert.equal(rushResult(0, 0, 0, 0, cfg).payout, 0);
});

// ---- stage 5: furniture catalogue, favourites, neighbours ----
test("catalogue: six slots, every item has a known tag, every tag has 2-3 items, favourites exist", () => {
  assert.equal(SLOTS, 6);
  assert.equal(startingRooms()[0].furniture.length, 6);
  for (const item of FURNITURE) assert.ok(WISHES.includes(item.tag), item.id);
  for (const tag of WISHES) {
    const items = itemsWithTag(tag);
    assert.ok(items.length >= 2 && items.length <= 3, tag);
    for (let k = 1; k < items.length; k++) assert.ok(items[k - 1].price <= items[k].price);
  }
  assert.equal(itemsWithTag("green")[0].id, "plant"); // the tutorial buys the first green card
  for (const type of TENANT_TYPES) {
    assert.ok(furnitureById(type.favorite), type.id);
    assert.ok(tenantType(type.likes) && tenantType(type.dislikes), type.id);
  }
});

test("favourite item: +1 heart when placed, and on move-in when already there", () => {
  const room = startingRooms()[1];
  moveIn({ id: 1, type: "student", budget: 30, wish: "green", look: 0 }, room, cfg);
  assert.equal(room.tenant.mood, cfg.moodGreen);
  assert.equal(favoriteOf(room.tenant), "desk");
  const r = placeFurniture(room, 3, "desk", 50, cfg);
  assert.ok(r.loved && !r.wishMet);
  assert.equal(room.tenant.mood, cfg.moodGreen + 1);
  assert.equal(placeFurniture(room, 4, "desk", 50, cfg).loved, false); // only the first one counts
  const other = startingRooms()[1];
  other.furniture[2] = "desk";
  moveIn({ id: 2, type: "student", budget: 30, wish: "pet", look: 0 }, other, cfg);
  assert.ok(hasFavorite(other.tenant, other));
  assert.equal(other.tenant.mood, cfg.moodYellow + 1);
});

test("tenant wishes lean towards their favourite item's tag", () => {
  const rng = makeRng(5);
  let match = 0;
  for (let i = 0; i < 400; i++) {
    const tenant = makeTenant(rng, i);
    assert.ok(WISHES.includes(tenant.wish));
    if (tenant.wish === furnitureById(favoriteOf(tenant)).tag) match++;
  }
  assert.ok(match > 220 && match < 320, String(match));
});

test("neighbours: across the hall and above / below, not diagonal, same floor only", () => {
  assert.deepEqual(neighbourRooms(0, 8), [1, 2]);
  assert.deepEqual(neighbourRooms(3, 8), [2, 1]);
  assert.deepEqual(neighbourRooms(5, 6), [4]); // room 7 does not exist
  assert.equal(relation("student", "chef"), "like");
  assert.equal(relation("chef", "student"), "like");
  assert.equal(relation("musician", "bookworm"), "dislike");
  assert.equal(relation("bookworm", "musician"), "dislike");
  assert.equal(relation("chef", "chef"), null);
  assert.equal(relation("student", "nurse"), null);
});

test("neighbour mood, Rent Day hearts and noise complaints", () => {
  const rooms = startingRooms();
  rooms[2].open = true;
  const put = (i, type, mood) => { rooms[i].tenant = { id: i, type, budget: 30, wish: "cozy", look: 0, mood, complaint: null, complaintTimer: 0, moodTimer: 0 }; };
  put(0, "student", 3);
  put(1, "chef", 5);
  put(2, "musician", 2);
  assert.deepEqual(neighbourMood(rooms, 0, "student"), { likes: 1, dislikes: 1 });
  assert.deepEqual(neighbourMood(rooms, 3, "gamer"), { likes: 1, dislikes: 1 }); // likes the musician, the chef dislikes gamers
  assert.deepEqual(neighbourHearts(rooms), [0]); // the chef is already at 5 hearts
  assert.equal(rooms[0].tenant.mood, 4);
  assert.equal(rooms[2].tenant.mood, 2);
  // a disliked neighbour: complaints come twice as fast, mostly noise; a free tap calms it without a heart
  const room = rooms[2];
  room.furniture[1] = "guitar";
  let event = null;
  let time = 0;
  const rng = makeRng(3);
  while (!event && time < 100) { event = moodStep(room, 0.5, cfg, rng, { dislikes: 1 }); time += 0.5; }
  assert.equal(event.kind, "complain");
  assert.equal(time, cfg.complaintEvery / cfg.noiseMult);
  let noise = 0;
  for (let i = 0; i < 200; i++) if (pickComplaint(room, cfg, rng, { dislikes: 1 }) === "noise") noise++;
  assert.ok(noise > 90, String(noise));
  room.tenant.complaint = { type: "noise", age: 3 };
  const mood = room.tenant.mood;
  const fixed = fixComplaint(room, 0, cfg.fixCost);
  assert.ok(fixed.ok && fixed.calmed);
  assert.equal(fixed.coins, 0);
  assert.equal(room.tenant.mood, mood);
});

test("building score counts hearts, tenants and furniture appeal", () => {
  const rooms = startingRooms();
  assert.equal(buildingScore(rooms), 2); // bed 1 + plant 1 (locked rooms do not count)
  moveIn(firstTenant(), rooms[0], cfg);
  assert.equal(buildingScore(rooms), 2 + 2 + rooms[0].tenant.mood);
});

test("stars follow the config thresholds", () => {
  assert.equal(starsFor(0, cfg), 1);
  assert.equal(starsFor(cfg.star2, cfg), 2);
  assert.equal(starsFor(cfg.star3 - 1, cfg), 2);
  assert.equal(starsFor(cfg.star5 + 50, cfg), 5);
  assert.equal(starProgress(cfg.star5, 5, cfg), 1);
  assert.ok(starProgress(cfg.star2 + 1, 2, cfg) > 0);
});

test("floors cost more each time and need stars", () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => floorCost(n, cfg)), [60, 90, 135, 203]);
  const rooms = startingRooms();
  assert.equal(buildFloor(rooms, 999, 1, cfg).reason, "stars");
  assert.equal(buildFloor(rooms, 10, 2, cfg).reason, "coins");
  const built = buildFloor(rooms, 100, 2, cfg);
  assert.equal(built.ok, true);
  assert.equal(built.coins, 40);
  assert.equal(floorsOf(rooms), 2);
  assert.deepEqual(rooms.slice(4).map((r) => r.open), [true, false, false, false]);
  assert.deepEqual(rooms.map((r) => r.id), [0, 1, 2, 3, 4, 5, 6, 7]);
  while (floorsOf(rooms) < MAX_FLOORS) assert.equal(buildFloor(rooms, 9999, 5, cfg).ok, true);
  assert.equal(buildFloor(rooms, 9999, 5, cfg).reason, "max");
});

test("new tenant types arrive with more stars", () => {
  assert.equal(TENANT_TYPES.length, 12);
  assert.equal(typesForStars(1).length, 6);
  assert.equal(typesForStars(5).length, 12);
  const rng = makeRng(7);
  for (let k = 0; k < 200; k++) {
    const type = makeTenant(rng, k).type;
    assert.ok(typesForStars(1).some((t) => t.id === type));
  }
  const seen = new Set();
  for (let k = 0; k < 400; k++) seen.add(makeTenant(rng, k, 0, 3).type);
  assert.ok(seen.has("painter") && seen.has("grandma") && !seen.has("office"));
  for (const type of TENANT_TYPES) {
    assert.ok(furnitureById(type.favorite), type.id);
    assert.ok(tenantType(type.likes) && tenantType(type.dislikes), type.id);
  }
});

test("event clock fires every eventEvery give or take 25%", () => {
  const rng = makeRng(3);
  const clock = { timer: 0, next: 0 };
  let fired = 0;
  for (let k = 0; k < 4000; k++) if (eventStep(clock, 0.1, cfg, rng)) fired++;
  assert.ok(fired >= Math.floor(400 / (cfg.eventEvery * 1.25)) && fired <= Math.ceil(400 / (cfg.eventEvery * 0.75)), String(fired));
  for (const kind of EVENT_KINDS) assert.ok(eventDuration(kind, cfg) > 0, kind);
});

test("events fit the shown floor", () => {
  const rooms = startingRooms();
  const rng = makeRng(11);
  for (let k = 0; k < 100; k++) assert.ok(["parcel", "boom"].includes(pickEvent(rooms, 0, rng).kind));
  moveIn(firstTenant(), rooms[0], cfg);
  const seen = new Set();
  for (let k = 0; k < 300; k++) {
    const ev = pickEvent(rooms, 0, rng, ["boom"]);
    seen.add(ev.kind);
    if (ev.kind === "roach" || ev.kind === "birthday") assert.equal(ev.room, 0);
  }
  assert.ok(seen.has("roach") && seen.has("birthday") && seen.has("parcel") && !seen.has("outage") && !seen.has("boom"));
  assert.equal(pickEvent(rooms, 0, rng, EVENT_KINDS), null);
});

test("missed events cost a heart but never evict; gifts and parcels pay", () => {
  const rooms = startingRooms();
  moveIn(firstTenant(), rooms[0], cfg);
  rooms[0].tenant.mood = 1;
  assert.deepEqual(eventHeartLoss(rooms, [0, 1]), []);
  assert.equal(rooms[0].tenant.mood, 1);
  rooms[0].tenant.mood = 3;
  assert.equal(birthdayGift(rooms[0], cfg), roomRent(rooms[0], cfg));
  assert.equal(rooms[0].tenant.mood, 4);
  assert.deepEqual(eventHeartLoss(rooms, [0]), [0]);
  assert.equal(parcelCoins(rooms, cfg), cfg.parcelCoins);
  buildFloor(rooms, 999, 5, cfg);
  assert.equal(parcelCoins(rooms, cfg), Math.round(cfg.parcelCoins * 1.5));
});
