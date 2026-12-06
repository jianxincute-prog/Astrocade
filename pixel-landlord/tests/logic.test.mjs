import test from "node:test";
import assert from "node:assert/strict";
import { startingRooms, makeRng, roomRent, matchRoom, makeTenant, firstTenant, arrivalStep, roomCoinStep, collectCoin, moveIn, unlockRoom, roomUnlockCost, coinValue, FURNITURE, SLOTS, furnitureById, roomAppeal, roomTags, budgetBonus, placeFurniture, sellFurniture, autoCollectValue, TENANT_TYPES, WISHES } from "../src/logic.js";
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
  assert.deepEqual(rooms.map((r) => roomRent(r, cfg)), [10, 10, 12, 10, 10, 12]);
  assert.deepEqual(rooms.map((r) => roomTags(r)), [["cozy"], ["green"], ["quiet"], ["green"], ["cozy"], ["quiet"]]);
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
  assert.deepEqual(r, { ok: true, coins: 14, reason: null, wishMet: false });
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
  for (let i = 0; i < 121 && !event; i++) event = roomCoinStep(room, 0.1, cfg);
  assert.equal(event.kind, "pop");
  assert.equal(event.value, coinValue(10, 0.25));
  assert.equal(collectCoin(room), 3);
  assert.equal(collectCoin(room), 0);
  for (let i = 0; i < 121; i++) roomCoinStep(room, 0.1, cfg);
  let auto = null;
  for (let i = 0; i < 90 && !auto; i++) auto = roomCoinStep(room, 0.1, cfg);
  assert.equal(auto.kind, "auto");
  assert.equal(auto.value, autoCollectValue(3, 0.5));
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
  assert.deepEqual(rooms.filter((r) => !r.open).map((r) => roomUnlockCost(r, cfg)), [30, 60, 90, 120]);
  assert.deepEqual(rooms.filter((r) => r.open).map((r) => r.id), [0, 1]);
});
