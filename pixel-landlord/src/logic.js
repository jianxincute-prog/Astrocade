// Pure rules of Pixel Landlord (no DOM): tenants, rooms, furniture, matching, rent coins.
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
    room.coin = { value: coinValue(roomRent(room, cfg), cfg.coinShare), age: 0 };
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
  room.tenant = { ...tenant, mood: result === "green" ? cfg.moodGreen : cfg.moodYellow };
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
