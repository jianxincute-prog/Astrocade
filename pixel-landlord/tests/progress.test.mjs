import test from "node:test";
import assert from "node:assert/strict";
import { PARAMS } from "../src/config.js";
import { startingRooms, moveIn, firstTenant, buildFloor, placeFurniture, roomRent, TENANT_TYPES, typesForStars } from "../src/logic.js";
import { dayKey, daysBetween, serializeGame, restoreGame, awayCoins, streakAfter, streakReward, STREAK_REWARDS, specialGuest, buildingValue } from "../src/progress.js";

const cfg = Object.fromEntries(Object.entries(PARAMS).map(([k, spec]) => [k, spec.def]));

function sampleGame() {
  const rooms = startingRooms();
  moveIn(firstTenant(), rooms[0], cfg);
  placeFurniture(rooms[0], 1, "desk", 99, cfg);
  buildFloor(rooms, 999, 2, cfg);
  return { rooms, coins: 123.6, stars: 2, album: { student: true, nope: true }, rentDays: 3, bestRentDay: 40, bestValue: 18, week: { timer: 42.04 }, nextId: 7 };
}

test("day keys and gaps", () => {
  assert.equal(dayKey(new Date(2026, 11, 7, 23, 59)), "2026-12-07");
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2026-03-01", "2026-03-08"), 7);
});

test("save and restore keep the building, tenants and progress", () => {
  const game = sampleGame();
  const data = JSON.parse(JSON.stringify(serializeGame(game, 1000)));
  assert.equal(data.coins, 123);
  assert.deepEqual(data.album, ["student"]);
  const back = restoreGame(data);
  assert.equal(back.rooms.length, 8);
  assert.deepEqual(back.rooms[0].furniture, game.rooms[0].furniture);
  assert.equal(back.rooms[0].tenant.type, "student");
  assert.equal(back.rooms[0].tenant.mood, game.rooms[0].tenant.mood);
  assert.deepEqual(back.rooms.map((r) => r.open), game.rooms.map((r) => r.open));
  assert.deepEqual(back.rooms.map((r) => r.unlockMult), game.rooms.map((r) => r.unlockMult));
  assert.equal(back.stars, 2);
  assert.equal(back.week, 42);
  assert.equal(back.time, 1000);
  assert.ok(back.nextId >= 7);
  assert.deepEqual(back.album, { student: true });
});

test("restore rejects broken saves and cleans odd values", () => {
  assert.equal(restoreGame(null), null);
  assert.equal(restoreGame({ v: 99, rooms: [] }), null);
  assert.equal(restoreGame({ v: 1, rooms: [{}, {}, {}] }), null);
  const back = restoreGame({ v: 1, coins: "x", rooms: [{ o: 1, f: ["bed", "laser", 0], t: { ty: "alien" } }, { o: 0, t: { ty: "chef" } }, {}, {}] });
  assert.equal(back.coins, 0);
  assert.deepEqual(back.rooms[0].furniture, ["bed", null, null, null, null, null]);
  assert.equal(back.rooms[0].tenant, null);
  assert.equal(back.rooms[1].tenant, null); // tenants only live in open rooms
});

test("away rent is one Rent Day per rentDayEvery, capped", () => {
  const game = sampleGame();
  assert.equal(awayCoins(game.rooms, 30, cfg), 0);
  const day = awayCoins(game.rooms, cfg.rentDayEvery, cfg);
  assert.ok(day > 0);
  assert.equal(awayCoins(game.rooms, cfg.rentDayEvery * 10, cfg), Math.floor(day * cfg.awayCap));
  assert.equal(awayCoins(startingRooms(), 99999, cfg), 0);
});

test("login streak counts days in a row and pays 20 / 40 / 80 on days 1 / 3 / 7", () => {
  let s = streakAfter(null, "2026-12-01");
  assert.deepEqual(s, { day: "2026-12-01", count: 1, isNew: true });
  assert.equal(streakAfter(s, "2026-12-01").isNew, false);
  s = streakAfter(s, "2026-12-02");
  assert.equal(s.count, 2);
  assert.equal(streakAfter(s, "2026-12-05").count, 1);
  assert.deepEqual([1, 3, 7].map(streakReward), [20, 40, 80]);
  assert.equal(streakReward(8), STREAK_REWARDS[0]);
});

test("special guest: same all day, unlocked types only, double budget", () => {
  const a = specialGuest("2026-12-07", 1, 5);
  assert.deepEqual(a, specialGuest("2026-12-07", 1, 5));
  assert.ok(typesForStars(1).some((type) => type.id === a.type));
  const type = TENANT_TYPES.find((t) => t.id === a.type);
  assert.equal(a.budget, type.budget[1] * 2);
  assert.equal(a.special, true);
  const seen = new Set();
  for (let d = 1; d <= 28; d++) seen.add(specialGuest("2026-02-" + String(d).padStart(2, "0"), 5, 1).type);
  assert.ok(seen.size >= 5);
});

test("building value is the sum of occupied rents", () => {
  const game = sampleGame();
  assert.equal(buildingValue(game.rooms, cfg), roomRent(game.rooms[0], cfg));
});
