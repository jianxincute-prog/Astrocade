// Progress between sessions: save / restore, rent while away, the daily login streak, the daily
// special guest and the building value sent to the leaderboard. Pure functions (no DOM, no lib).
import {
  ROOMS_PER_FLOOR, SLOTS, MAX_MOOD, TENANT_TYPES, WISHES, furnitureById, roomRent, moodCoinFactor, typesForStars, makeRng
} from "./logic.js";

export const SAVE_VERSION = 1;

// Local calendar day as "YYYY-MM-DD".
export function dayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Whole calendar days from day key a to day key b (b later is positive).
export function daysBetween(a, b) {
  const parse = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((parse(b) - parse(a)) / 86400000);
}

// ---- save / restore ----
// Compact snapshot of what is needed to resume. Coins waiting on the floor, the queue and any running
// Rent Day are not kept (the queue refills, waiting coins are paid out as "away" rent).
export function serializeGame(game, now = Date.now()) {
  return {
    v: SAVE_VERSION,
    time: now,
    coins: Math.max(0, Math.floor(game.coins)),
    stars: game.stars,
    album: Object.keys(game.album).filter((id) => TENANT_TYPES.some((type) => type.id === id)),
    rentDays: game.rentDays,
    bestRentDay: game.bestRentDay,
    bestValue: game.bestValue || 0,
    week: Math.round(game.week.timer * 10) / 10,
    nextId: game.nextId,
    rooms: game.rooms.map((room) => {
      const out = { o: room.open ? 1 : 0, th: room.theme, u: room.unlockMult, f: room.furniture.slice(0, SLOTS).map((id) => id || 0) };
      const t = room.tenant;
      if (t) out.t = { id: t.id, ty: t.type, b: t.budget, w: t.wish, l: t.look, m: t.mood, s: t.special ? 1 : 0 };
      return out;
    })
  };
}

// Rebuilds rooms from a snapshot; null when the snapshot is missing or unusable.
export function restoreGame(data) {
  if (!data || data.v !== SAVE_VERSION || !Array.isArray(data.rooms) || !data.rooms.length) return null;
  if (data.rooms.length % ROOMS_PER_FLOOR !== 0) return null;
  const types = new Set(TENANT_TYPES.map((type) => type.id));
  const rooms = data.rooms.map((r, id) => {
    const furniture = [];
    for (let s = 0; s < SLOTS; s++) {
      const item = r.f && r.f[s];
      furniture.push(item && furnitureById(item) ? item : null);
    }
    const room = { id, open: !!r.o, theme: ["cozy", "green", "quiet"].includes(r.th) ? r.th : "cozy", unlockMult: Number(r.u) || 0,
      furniture, tenant: null, coin: null, coinTimer: 0 };
    const t = r.t;
    if (room.open && t && types.has(t.ty)) {
      room.tenant = {
        id: Number(t.id) || 0, type: t.ty, budget: Number(t.b) || 10, wish: WISHES.includes(t.w) ? t.w : "cozy",
        look: (Number(t.l) || 0) % 3, mood: Math.max(1, Math.min(MAX_MOOD, Number(t.m) || 3)), special: !!t.s,
        complaint: null, complaintTimer: 0, moodTimer: 0
      };
    }
    return room;
  });
  const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
  return {
    rooms,
    coins: Math.max(0, num(data.coins)),
    stars: Math.max(1, Math.min(5, num(data.stars, 1))),
    album: Object.fromEntries((Array.isArray(data.album) ? data.album : []).filter((id) => types.has(id)).map((id) => [id, true])),
    rentDays: num(data.rentDays),
    bestRentDay: num(data.bestRentDay),
    bestValue: num(data.bestValue),
    week: Math.max(0, num(data.week)),
    nextId: Math.max(num(data.nextId, 1), 1 + Math.max(0, ...rooms.map((room) => (room.tenant ? room.tenant.id : 0)))),
    time: num(data.time)
  };
}

// ---- while you were away ----
// Rent for the time away: one Rent Day's pay per rentDayEvery seconds, capped at awayCap Rent Days.
export function awayCoins(rooms, seconds, cfg) {
  if (!(seconds >= cfg.awayMin)) return 0;
  const days = Math.min(seconds / cfg.rentDayEvery, cfg.awayCap);
  let perDay = 0;
  for (const room of rooms) {
    if (!room.open || !room.tenant) continue;
    perDay += Math.max(1, Math.round(roomRent(room, cfg) * cfg.rentDayShare * moodCoinFactor(room.tenant.mood)));
  }
  return Math.floor(perDay * days);
}

// ---- daily login streak ----
// Rewards for days 1-7 of each week of the streak (big ones on days 1, 3 and 7), then it cycles.
export const STREAK_REWARDS = [20, 10, 40, 15, 20, 25, 80];

export function streakReward(count) {
  return STREAK_REWARDS[(Math.max(1, count) - 1) % STREAK_REWARDS.length];
}

// Streak after a visit on `today`: same day keeps it, the next day adds one, a gap restarts at 1.
// isNew: a new day was counted (pay its reward).
export function streakAfter(streak, today) {
  if (!streak || !streak.day) return { day: today, count: 1, isNew: true };
  const gap = daysBetween(streak.day, today);
  if (gap <= 0) return { day: streak.day, count: streak.count, isNew: false };
  return { day: today, count: gap === 1 ? streak.count + 1 : 1, isNew: true };
}

// ---- daily special guest ----
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The same rare guest all day for everyone with the same rating: one of the unlocked types, double the
// top of its budget, wishing for its favourite item's tag.
export function specialGuest(day, stars, id) {
  const rng = makeRng(hash("guest:" + day));
  const pool = typesForStars(stars);
  const type = pool[Math.floor(rng() * pool.length)];
  return { id, type: type.id, budget: type.budget[1] * 2, wish: furnitureById(type.favorite).tag, look: Math.floor(rng() * 3), special: true };
}

// ---- leaderboard ----
// Building value: the sum of the rents of occupied rooms.
export function buildingValue(rooms, cfg) {
  return rooms.reduce((sum, room) => sum + (room.open && room.tenant ? roomRent(room, cfg) : 0), 0);
}
