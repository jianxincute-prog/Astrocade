// Pure rules of Pixel Landlord (no DOM): tenants, rooms, furniture, matching, rent coins, complaints and mood,
// and Rent Day (the weekly rush where every tenant pays full rent as a pile of coins).
// Unit-tested in tests/logic.test.mjs.

export const WISHES = ["quiet", "pet", "kitchen", "music", "green", "cozy"];

// Tenant types of stage 1. Budget = the most rent a tenant will pay. Looks are drawn in sprites.js.
export const TENANT_TYPES = [
  { id: "student", budget: [8, 12] },
  { id: "chef", budget: [10, 16] },
  { id: "musician", budget: [9, 14] },
  { id: "bookworm", budget: [8, 13] },
  { id: "nurse", budget: [11, 16] },
  { id: "gamer", budget: [9, 15] }
];

// Furniture: each item adds appeal (raises rent) and may carry a wish tag. Rooms have 4 slots.
export const SLOTS = 4;
export const FURNITURE = [
  { id: "plant", price: 6, appeal: 1, tag: "green" },
  { id: "bed", price: 10, appeal: 1, tag: "cozy" },
  { id: "bookshelf", price: 15, appeal: 2, tag: "quiet" },
  { id: "tv", price: 20, appeal: 3, tag: null },
  { id: "pethouse", price: 20, appeal: 2, tag: "pet" },
  { id: "ac", price: 25, appeal: 3, tag: "quiet" },
  { id: "kitchen", price: 30, appeal: 4, tag: "kitchen" },
  { id: "piano", price: 40, appeal: 5, tag: "music" }
];

export function furnitureById(id) {
  return FURNITURE.find((item) => item.id === id) || null;
}

// The building: ground floor (two open rooms, two locked) and a locked second floor.
// theme is only the look (wallpaper, floor); wishes come from furniture. Every room starts with one item.
// unlockMult scales the unlock price.
export function startingRooms() {
  const room = (id, open, theme, starter, unlockMult) => ({
    id, open, theme, unlockMult, furniture: [starter, null, null, null], tenant: null, coin: null, coinTimer: 0
  });
  return [
    room(0, true, "cozy", "bed", 0),
    room(1, true, "green", "plant", 0),
    room(2, false, "quiet", "bookshelf", 1),
    room(3, false, "green", "plant", 2),
    room(4, false, "cozy", "bed", 3),
    room(5, false, "quiet", "bookshelf", 4)
  ];
}

export function roomAppeal(room) {
  let total = 0;
  for (const id of room.furniture) {
    const item = furnitureById(id);
    if (item) total += item.appeal;
  }
  return total;
}

export function roomTags(room) {
  const tags = [];
  for (const id of room.furniture) {
    const item = furnitureById(id);
    if (item && item.tag && !tags.includes(item.tag)) tags.push(item.tag);
  }
  return tags;
}

export function roomUnlockCost(room, cfg) {
  return Math.max(0, Math.round(cfg.unlockCost * (room.unlockMult || 1)));
}

// Richer tenants come as the building gets nicer: budget bonus from the average appeal of open rooms.
export function budgetBonus(rooms, cfg) {
  const open = rooms.filter((room) => room.open);
  if (!open.length) return 0;
  const average = open.reduce((sum, room) => sum + roomAppeal(room), 0) / open.length;
  return Math.max(0, Math.round(cfg.budgetPerAppeal * Math.floor(average)));
}

// Puts an item in an empty slot. Returns { ok, coins, reason, wishMet }.
// reason: "locked" | "slot" | "item" | "coins". wishMet: the tenant living there got their wish.
export function placeFurniture(room, slot, itemId, coins, cfg) {
  const item = furnitureById(itemId);
  if (!room || !room.open) return { ok: false, coins, reason: "locked", wishMet: false };
  if (!item) return { ok: false, coins, reason: "item", wishMet: false };
  if (slot < 0 || slot >= SLOTS || room.furniture[slot]) return { ok: false, coins, reason: "slot", wishMet: false };
  if (coins < item.price) return { ok: false, coins, reason: "coins", wishMet: false };
  const hadWish = room.tenant ? roomTags(room).includes(room.tenant.wish) : true;
  room.furniture[slot] = item.id;
  let wishMet = false;
  if (room.tenant && !hadWish && item.tag === room.tenant.wish) {
    room.tenant.mood = Math.max(room.tenant.mood, cfg.moodGreen);
    wishMet = true;
  }
  return { ok: true, coins: coins - item.price, reason: null, wishMet };
}

// Removes an item for a share of its price. A tenant who loses their wish drops to plain-match mood.
export function sellFurniture(room, slot, cfg) {
  const item = room && furnitureById(room.furniture[slot]);
  if (!item) return { ok: false, refund: 0 };
  room.furniture[slot] = null;
  if (room.tenant && !roomTags(room).includes(room.tenant.wish)) {
    room.tenant.mood = Math.min(room.tenant.mood, cfg.moodYellow);
  }
  return { ok: true, refund: Math.floor(item.price * cfg.sellRatio) };
}

// ---- mood and complaints ----
// Repairs can be fixed with a tap (for fixCost coins). "rent" and "wish" complaints go away only when
// the room changes: rent back under the tenant's limit, or the wished item placed.
export const REPAIRS = ["leak", "light", "wifi"];
export const MAX_MOOD = 5;

// A tenant who has their wish pays a premium before complaining about rent.
export function rentLimit(tenant, room, cfg) {
  return roomTags(room).includes(tenant.wish) ? Math.round(tenant.budget * (1 + cfg.wishPremium)) : tenant.budget;
}

export function rentTooHigh(room, cfg) {
  return !!room.tenant && roomRent(room, cfg) > rentLimit(room.tenant, room, cfg);
}

// Rent coins grow with hearts: 1 heart pays half, 3 hearts the base, 5 hearts one and a half.
export function moodCoinFactor(mood) {
  if (!Number.isFinite(mood)) return 1;
  return [0.5, 0.5, 0.75, 1, 1.25, 1.5][Math.max(0, Math.min(MAX_MOOD, Math.round(mood)))];
}

export function pickComplaint(room, cfg, rng) {
  if (rentTooHigh(room, cfg)) return "rent";
  if (!roomTags(room).includes(room.tenant.wish) && rng() < 0.5) return "wish";
  return REPAIRS[Math.floor(rng() * REPAIRS.length)];
}

function complaintSolved(room, cfg) {
  const type = room.tenant.complaint.type;
  if (type === "rent") return !rentTooHigh(room, cfg);
  if (type === "wish") return roomTags(room).includes(room.tenant.wish);
  return false;
}

// Advances one occupied room's mood clock. Returns an event or null:
// { kind: "complain", type } a new complaint bubble; { kind: "solved", mood } it went away (+1 heart);
// { kind: "moodDown", mood } a complaint waited too long (-1 heart); { kind: "leave", tenant } mood hit 0;
// { kind: "moodUp", mood } a content tenant (wish met, fair rent) slowly regains hearts.
export function moodStep(room, dt, cfg, rng) {
  const tenant = room.tenant;
  if (!tenant) return null;
  if (!Number.isFinite(tenant.complaintTimer)) tenant.complaintTimer = 0;
  if (!Number.isFinite(tenant.moodTimer)) tenant.moodTimer = 0;
  if (tenant.complaint) {
    if (complaintSolved(room, cfg)) {
      tenant.complaint = null;
      tenant.complaintTimer = 0;
      tenant.mood = Math.min(MAX_MOOD, tenant.mood + 1);
      return { kind: "solved", mood: tenant.mood };
    }
    tenant.complaint.age += dt;
    if (tenant.complaint.age < cfg.complaintTimeout) return null;
    tenant.complaint.age = 0;
    tenant.mood -= 1;
    if (tenant.mood <= 0) {
      room.tenant = null;
      room.coin = null;
      room.coinTimer = 0;
      return { kind: "leave", tenant };
    }
    return { kind: "moodDown", mood: tenant.mood };
  }
  // rent trouble speaks up four times sooner
  tenant.complaintTimer += dt * (rentTooHigh(room, cfg) ? 4 : 1);
  if (tenant.complaintTimer >= cfg.complaintEvery) {
    tenant.complaintTimer = 0;
    const type = pickComplaint(room, cfg, rng);
    tenant.complaint = { type, age: 0 };
    return { kind: "complain", type };
  }
  const content = roomTags(room).includes(tenant.wish) && !rentTooHigh(room, cfg);
  if (content && tenant.mood < MAX_MOOD) {
    tenant.moodTimer += dt;
    if (tenant.moodTimer >= cfg.moodUpEvery) {
      tenant.moodTimer = 0;
      tenant.mood += 1;
      return { kind: "moodUp", mood: tenant.mood };
    }
  } else {
    tenant.moodTimer = 0;
  }
  return null;
}

// Tapping a repair complaint. reason: "none" (nothing to fix) | "needs" (rent / wish: change the room) | "coins".
export function fixComplaint(room, coins, cost) {
  const complaint = room.tenant && room.tenant.complaint;
  if (!complaint) return { ok: false, coins, reason: "none" };
  if (!REPAIRS.includes(complaint.type)) return { ok: false, coins, reason: "needs" };
  if (coins < cost) return { ok: false, coins, reason: "coins" };
  room.tenant.complaint = null;
  room.tenant.complaintTimer = 0;
  room.tenant.mood = Math.min(MAX_MOOD, room.tenant.mood + 1);
  return { ok: true, coins: coins - cost, reason: null };
}

export function makeRng(seed) {
  let value = seed >>> 0 || 1;
  return function () {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roomRent(room, cfg) {
  return Math.max(1, Math.round(cfg.rentBase + roomAppeal(room) * cfg.rentPerAppeal));
}

// "none": cannot take anyone (locked or taken). "red": rent above budget (drop refused).
// "green": affordable and the room has the tenant's wish. "yellow": affordable, wish missing.
export function matchRoom(tenant, room, cfg) {
  if (!room || !room.open || room.tenant) return "none";
  if (roomRent(room, cfg) > tenant.budget) return "red";
  return roomTags(room).includes(tenant.wish) ? "green" : "yellow";
}

// Coins in one rent pop: a share of the rent, at least 1.
export function coinValue(rent, share) {
  return Math.max(1, Math.round(rent * share));
}

// What an untouched coin pays when it collects itself.
export function autoCollectValue(value, ratio) {
  return Math.max(0, Math.floor(value * ratio));
}

// bonus: extra budget from budgetBonus(), so nicer buildings attract richer tenants.
export function makeTenant(rng, id, bonus = 0) {
  const type = TENANT_TYPES[Math.floor(rng() * TENANT_TYPES.length)];
  const [low, high] = type.budget;
  return {
    id,
    type: type.id,
    budget: low + Math.floor(rng() * (high - low + 1)) + bonus,
    wish: WISHES[Math.floor(rng() * WISHES.length)],
    look: Math.floor(rng() * 3)
  };
}

// The very first tenant always fits room 0 perfectly, so the first drag is a sure win.
export function firstTenant() {
  return { id: 0, type: "student", budget: 12, wish: "cozy", look: 0 };
}

// Advances the arrival clock; returns how many tenants should arrive now (0 or 1).
export function arrivalStep(state, dt, cfg) {
  if (state.waiting >= cfg.maxWaiting) {
    state.timer = 0;
    return 0;
  }
  state.timer += dt;
  if (state.timer >= cfg.arrivalEvery) {
    state.timer = 0;
    return 1;
  }
  return 0;
}

// Advances one occupied room's rent clock and pops a coin when due. Returns an event or null:
// { kind: "pop", value } when a new coin appears, { kind: "auto", value } when an untouched coin collects itself.
export function roomCoinStep(room, dt, cfg) {
  if (!room.tenant) return null;
  if (room.coin) {
    room.coin.age += dt;
    if (room.coin.age >= cfg.autoCollectAfter) {
      const value = autoCollectValue(room.coin.value, cfg.autoCollectRatio);
      room.coin = null;
      room.coinTimer = 0;
      return { kind: "auto", value };
    }
    return null;
  }
  room.coinTimer += dt;
  if (room.coinTimer >= cfg.coinEvery) {
    room.coinTimer = 0;
    room.coin = { value: coinValue(roomRent(room, cfg) * moodCoinFactor(room.tenant.mood), cfg.coinShare), age: 0 };
    return { kind: "pop", value: room.coin.value };
  }
  return null;
}

// Tapping a coin pays its full value.
export function collectCoin(room) {
  if (!room.coin) return 0;
  const value = room.coin.value;
  room.coin = null;
  room.coinTimer = 0;
  return value;
}

// Moves a tenant into a room if the match allows it. Returns the match result.
export function moveIn(tenant, room, cfg) {
  const result = matchRoom(tenant, room, cfg);
  if (result !== "green" && result !== "yellow") return result;
  room.tenant = { ...tenant, mood: result === "green" ? cfg.moodGreen : cfg.moodYellow, complaint: null, complaintTimer: 0, moodTimer: 0 };
  room.coinTimer = 0;
  room.coin = null;
  return result;
}

export function unlockRoom(room, coins, cost) {
  if (!room || room.open) return { ok: false, coins, reason: "open" };
  if (coins < cost) return { ok: false, coins, reason: "coins" };
  room.open = true;
  return { ok: true, coins: coins - cost, reason: null };
}

// ---- Rent Day ----
// The week clock. Returns "warn" once when warnBefore seconds are left, "start" when Rent Day arrives
// (the clock then restarts), or null.
export function rentDayStep(clock, dt, cfg, warnBefore = 10) {
  clock.timer += dt;
  if (clock.timer >= cfg.rentDayEvery) {
    clock.timer = 0;
    clock.warned = false;
    return "start";
  }
  if (!clock.warned && cfg.rentDayEvery - clock.timer <= warnBefore) {
    clock.warned = true;
    return "warn";
  }
  return null;
}

// The coins one room drops on Rent Day: full rent x share x hearts, split into 2 + hearts coins
// (3 to 7); a 5-heart tenant adds a tip coin. Each entry: { value, tip }.
export function rentDayCoins(room, cfg) {
  if (!room.tenant) return [];
  const mood = room.tenant.mood;
  const total = Math.max(1, Math.round(roomRent(room, cfg) * cfg.rentDayShare * moodCoinFactor(mood)));
  const count = Math.max(1, Math.min(total, Math.max(3, Math.min(7, 2 + Math.round(mood)))));
  const base = Math.floor(total / count);
  const coins = [];
  for (let i = 0; i < count; i++) coins.push({ value: base + (i < total - base * count ? 1 : 0), tip: false });
  if (mood >= MAX_MOOD && cfg.tipShare > 0) coins.push({ value: Math.max(1, Math.round(roomRent(room, cfg) * cfg.tipShare)), tip: true });
  return coins;
}

// Combo: collects within comboWindow seconds of each other chain up. Returns the new combo count.
export function comboAfter(combo, sinceLast, cfg) {
  return sinceLast <= cfg.comboWindow ? combo + 1 : 1;
}

// End of the rush. collected / total are coin values; left is the value still on the floor.
// Leftovers auto-collect at rushAutoRatio; every 5 combo pays +1; picking up everything pays perfectShare of total.
export function rushResult(collected, total, left, bestCombo, cfg) {
  const auto = Math.floor(left * cfg.rushAutoRatio);
  const comboBonus = Math.floor(bestCombo / 5);
  const perfect = total > 0 && left === 0;
  const perfectBonus = perfect ? Math.max(1, Math.round(total * cfg.perfectShare)) : 0;
  const share = total > 0 ? collected / total : 0;
  const stars = share >= 0.9 ? 3 : share >= 0.6 ? 2 : 1;
  return { collected, auto, comboBonus, perfectBonus, perfect, stars, payout: collected + auto + comboBonus + perfectBonus };
}
