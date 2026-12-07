// Pure rules of Pixel Landlord (no DOM): tenants, rooms, furniture, matching, rent coins, complaints and mood,
// Rent Day (the weekly rush where every tenant pays full rent as a pile of coins), neighbours,
// and the building's star rating, which unlocks new floors and new tenant types.
// Unit-tested in tests/logic.test.mjs.

export const WISHES = ["cozy", "green", "quiet", "kitchen", "music", "pet", "fun"];

// Tenant types. Budget = the most rent a tenant will pay. Looks are drawn in sprites.js.
// favorite: the item that suits their character (+1 heart when it is in their room);
// their wish usually matches that item's tag. likes / dislikes: neighbour types (see relation()).
// star: the building rating at which this type starts to arrive.
export const TENANT_TYPES = [
  { id: "student", star: 1, budget: [8, 12], favorite: "desk", likes: "chef", dislikes: "musician" },
  { id: "chef", star: 1, budget: [10, 16], favorite: "kitchen", likes: "student", dislikes: "gamer" },
  { id: "musician", star: 1, budget: [9, 14], favorite: "guitar", likes: "gamer", dislikes: "bookworm" },
  { id: "bookworm", star: 1, budget: [8, 13], favorite: "bookshelf", likes: "nurse", dislikes: "musician" },
  { id: "nurse", star: 1, budget: [11, 16], favorite: "armchair", likes: "bookworm", dislikes: "gamer" },
  { id: "gamer", star: 1, budget: [9, 15], favorite: "tv", likes: "musician", dislikes: "nurse" },
  { id: "grandma", star: 2, budget: [14, 20], favorite: "piano", likes: "nurse", dislikes: "musician" },
  { id: "baker", star: 2, budget: [13, 19], favorite: "fridge", likes: "grandma", dislikes: "gamer" },
  { id: "painter", star: 3, budget: [15, 22], favorite: "easel", likes: "musician", dislikes: "office" },
  { id: "gardener", star: 3, budget: [15, 22], favorite: "monstera", likes: "painter", dislikes: "petlover" },
  { id: "office", star: 4, budget: [18, 26], favorite: "arcade", likes: "chef", dislikes: "painter" },
  { id: "petlover", star: 5, budget: [18, 28], favorite: "pethouse", likes: "student", dislikes: "gardener" }
];

export function typesForStars(stars) {
  return TENANT_TYPES.filter((type) => type.star <= stars);
}

export function tenantType(id) {
  return TENANT_TYPES.find((type) => type.id === id) || null;
}

// Furniture: each item adds appeal (raises rent) and carries a wish tag. Rooms have 6 slots:
// three against the back wall (0-2) and three at the front (3-5). Shop order = by tag, then price.
export const SLOTS = 6;
export const FURNITURE = [
  { id: "bed", price: 10, appeal: 1, tag: "cozy" },
  { id: "lamp", price: 8, appeal: 1, tag: "cozy" },
  { id: "armchair", price: 18, appeal: 2, tag: "cozy" },
  { id: "plant", price: 6, appeal: 1, tag: "green" },
  { id: "monstera", price: 16, appeal: 2, tag: "green" },
  { id: "desk", price: 12, appeal: 2, tag: "quiet" },
  { id: "bookshelf", price: 15, appeal: 2, tag: "quiet" },
  { id: "easel", price: 22, appeal: 3, tag: "quiet" },
  { id: "fridge", price: 14, appeal: 2, tag: "kitchen" },
  { id: "kitchen", price: 30, appeal: 4, tag: "kitchen" },
  { id: "guitar", price: 14, appeal: 2, tag: "music" },
  { id: "piano", price: 40, appeal: 5, tag: "music" },
  { id: "pethouse", price: 20, appeal: 2, tag: "pet" },
  { id: "aquarium", price: 28, appeal: 3, tag: "pet" },
  { id: "tv", price: 20, appeal: 3, tag: "fun" },
  { id: "arcade", price: 35, appeal: 4, tag: "fun" }
];

export function itemsWithTag(tag) {
  return FURNITURE.filter((item) => item.tag === tag).sort((a, b) => a.price - b.price);
}

export function furnitureById(id) {
  return FURNITURE.find((item) => item.id === id) || null;
}

// The building starts as one floor of four rooms (two open, two locked); more floors are built as the
// star rating grows (buildFloor). theme is only the look; wishes come from furniture. Every room starts
// with one item. unlockMult scales the unlock price: rooms further up cost more.
export const ROOMS_PER_FLOOR = 4;
export const MAX_FLOORS = 5;
const THEMES = ["cozy", "green", "quiet"];
const STARTERS = ["bed", "plant", "bookshelf", "lamp"];

function makeRoom(id, open) {
  return {
    id, open, theme: THEMES[(id + Math.floor(id / ROOMS_PER_FLOOR)) % 3], unlockMult: open ? 0 : id - 1,
    furniture: [STARTERS[id % 4], null, null, null, null, null], tenant: null, coin: null, coinTimer: 0
  };
}

export function startingRooms() {
  return [0, 1, 2, 3].map((id) => makeRoom(id, id < 2));
}

// ---- building rating, floors ----
// Score: every heart, 2 per occupied room, and the appeal of all furniture in open rooms.
export function buildingScore(rooms) {
  let score = 0;
  for (const room of rooms) {
    if (!room.open) continue;
    score += roomAppeal(room);
    if (room.tenant) score += 2 + Math.max(0, room.tenant.mood);
  }
  return score;
}

export function starThresholds(cfg) {
  return [0, cfg.star2, cfg.star3, cfg.star4, cfg.star5];
}

// Rating 1-5 from a score.
export function starsFor(score, cfg) {
  const steps = starThresholds(cfg);
  let stars = 1;
  for (let n = 1; n < steps.length; n++) if (score >= steps[n]) stars = n + 1;
  return stars;
}

// Share of the way from the current star to the next (1 at 5 stars).
export function starProgress(score, stars, cfg) {
  const steps = starThresholds(cfg);
  if (stars >= 5) return 1;
  const from = steps[stars - 1];
  const to = steps[stars];
  return Math.max(0, Math.min(1, (score - from) / (to - from)));
}

// Floor n (0 = ground) costs floorCost x 1.5^(n-1) and needs an n+1 star rating.
export function floorCost(n, cfg) {
  return Math.round(cfg.floorCost * Math.pow(1.5, n - 1));
}

export function floorsOf(rooms) {
  return Math.ceil(rooms.length / ROOMS_PER_FLOOR);
}

// Builds the next floor (its first room open, three locked). reason: "max" | "stars" | "coins".
export function buildFloor(rooms, coins, stars, cfg) {
  const n = floorsOf(rooms);
  if (n >= MAX_FLOORS) return { ok: false, coins, reason: "max" };
  if (stars < n + 1) return { ok: false, coins, reason: "stars" };
  const cost = floorCost(n, cfg);
  if (coins < cost) return { ok: false, coins, reason: "coins" };
  for (let k = 0; k < ROOMS_PER_FLOOR; k++) rooms.push(makeRoom(rooms.length, k === 0));
  return { ok: true, coins: coins - cost, reason: null, floor: n };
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
  const hadFavorite = room.tenant ? hasFavorite(room.tenant, room) : true;
  room.furniture[slot] = item.id;
  let wishMet = false;
  let loved = false;
  if (room.tenant && !hadWish && item.tag === room.tenant.wish) {
    room.tenant.mood = Math.max(room.tenant.mood, cfg.moodGreen);
    wishMet = true;
  }
  if (room.tenant && !hadFavorite && item.id === favoriteOf(room.tenant)) {
    room.tenant.mood = Math.min(MAX_MOOD, room.tenant.mood + 1);
    loved = true;
  }
  return { ok: true, coins: coins - item.price, reason: null, wishMet, loved };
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

// The item that suits a tenant's character, and whether their room has it.
export function favoriteOf(tenant) {
  const type = tenant && tenantType(tenant.type);
  return type ? type.favorite : null;
}

export function hasFavorite(tenant, room) {
  const id = favoriteOf(tenant);
  return !!id && room.furniture.includes(id);
}

// ---- neighbours ----
// Rooms on one floor sit in a 2x2 grid (0 1 / 2 3): neighbours share the hall (left / right) or a wall
// (above / below). Diagonal rooms are not neighbours.
export function neighbourRooms(index, roomCount, perFloor = 4) {
  const base = index - (index % perFloor);
  const local = index % perFloor;
  return [local ^ 1, local ^ 2].map((k) => base + k).filter((k) => k < roomCount);
}

// "like" when either tenant type likes the other, "dislike" when either dislikes the other (dislike wins).
export function relation(typeA, typeB) {
  const a = tenantType(typeA);
  const b = tenantType(typeB);
  if (!a || !b || typeA === typeB) return null;
  if (a.dislikes === typeB || b.dislikes === typeA) return "dislike";
  if (a.likes === typeB || b.likes === typeA) return "like";
  return null;
}

// How a tenant (or a tenant type about to move in) gets on with the neighbours of room index.
export function neighbourMood(rooms, index, type) {
  const result = { likes: 0, dislikes: 0 };
  for (const k of neighbourRooms(index, rooms.length)) {
    const other = rooms[k].tenant;
    if (!other) continue;
    const rel = relation(type, other.type);
    if (rel === "like") result.likes += 1;
    else if (rel === "dislike") result.dislikes += 1;
  }
  return result;
}

// Rent Day: every tenant with at least one liked neighbour gains a heart. Returns the room indices.
export function neighbourHearts(rooms) {
  const lifted = [];
  rooms.forEach((room, i) => {
    if (!room.tenant || room.tenant.mood >= MAX_MOOD) return;
    if (neighbourMood(rooms, i, room.tenant.type).likes > 0) {
      room.tenant.mood += 1;
      lifted.push(i);
    }
  });
  return lifted;
}

// ---- mood and complaints ----
// Repairs can be fixed with a tap (for fixCost coins). "rent" and "wish" complaints go away only when
// the room changes: rent back under the tenant's limit, or the wished item placed. "noise" comes from a
// disliked neighbour: a free tap calms it, but it gives no heart.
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

export function pickComplaint(room, cfg, rng, env = {}) {
  if (rentTooHigh(room, cfg)) return "rent";
  if (env.dislikes > 0 && rng() < 0.6) return "noise";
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
// env: { dislikes } disliked neighbours next door: complaints come noiseMult times sooner, often as noise.
export function moodStep(room, dt, cfg, rng, env = {}) {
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
  const speed = (rentTooHigh(room, cfg) ? 4 : 1) * (env.dislikes > 0 ? cfg.noiseMult : 1);
  tenant.complaintTimer += dt * speed;
  if (tenant.complaintTimer >= cfg.complaintEvery) {
    tenant.complaintTimer = 0;
    const type = pickComplaint(room, cfg, rng, env);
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
  if (complaint.type === "noise") {
    room.tenant.complaint = null;
    room.tenant.complaintTimer = 0;
    return { ok: true, coins, reason: null, calmed: true };
  }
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
// stars: only types unlocked by the building rating arrive; newer types come a little more often.
export function makeTenant(rng, id, bonus = 0, stars = 1) {
  const pool = typesForStars(stars);
  const weights = pool.map((type) => (type.star === stars && stars > 1 ? 2 : 1));
  let pick = rng() * weights.reduce((a, b) => a + b, 0);
  let type = pool[pool.length - 1];
  for (let k = 0; k < pool.length; k++) {
    pick -= weights[k];
    if (pick < 0) { type = pool[k]; break; }
  }
  const [low, high] = type.budget;
  return {
    id,
    type: type.id,
    budget: low + Math.floor(rng() * (high - low + 1)) + bonus,
    wish: rng() < 0.6 ? furnitureById(type.favorite).tag : WISHES[Math.floor(rng() * WISHES.length)],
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
  const mood = (result === "green" ? cfg.moodGreen : cfg.moodYellow) + (hasFavorite(tenant, room) ? 1 : 0);
  room.tenant = { ...tenant, mood: Math.min(MAX_MOOD, mood), complaint: null, complaintTimer: 0, moodTimer: 0 };
  // the first rent coin comes soon after moving in (firstCoinAfter), then every coinEvery
  room.coinTimer = cfg.firstCoinAfter >= 0 ? Math.max(0, cfg.coinEvery - cfg.firstCoinAfter) : 0;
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

// ---- random events (one at a time on the shown floor, every eventEvery seconds give or take 25%) ----
//  roach     a cockroach runs around an occupied room: tap it for coins, or the tenant loses a heart
//  parcel    a parcel at the entrance: tap it for coins (more with more floors)
//  birthday  a tenant's birthday cake: tap it for +1 heart and a tip of one rent
//  outage    a floor's power cuts out (no rent coins there): tap the fuse box, or every tenant there loses a heart
//  boom      the building is trending: tenants arrive twice as fast with a bigger budget for a while
export const EVENT_KINDS = ["roach", "parcel", "birthday", "outage", "boom"];

export function eventDuration(kind, cfg) {
  return { roach: cfg.roachTime, parcel: cfg.parcelTime, birthday: cfg.birthdayTime, outage: cfg.outageTime, boom: cfg.boomTime }[kind];
}

// Advances the event clock; true when an event is due. clock: { timer, next }.
export function eventStep(clock, dt, cfg, rng) {
  if (!(clock.next > 0)) clock.next = cfg.eventEvery * (0.75 + rng() * 0.5);
  clock.timer += dt;
  if (clock.timer < clock.next) return false;
  clock.timer = 0;
  clock.next = cfg.eventEvery * (0.75 + rng() * 0.5);
  return true;
}

// Picks an event that fits the shown floor: { kind, room, floor }. Room events need an occupied room
// there; an outage needs two. skip: kinds not to pick (one already running).
export function pickEvent(rooms, floor, rng, skip = []) {
  const occupied = [];
  for (let k = 0; k < ROOMS_PER_FLOOR; k++) {
    const i = floor * ROOMS_PER_FLOOR + k;
    if (rooms[i] && rooms[i].open && rooms[i].tenant) occupied.push(i);
  }
  const options = [];
  if (occupied.length) options.push(["roach", 3], ["birthday", 2]);
  if (occupied.length >= 2) options.push(["outage", 1.5]);
  options.push(["parcel", 2], ["boom", 1]);
  const pool = options.filter(([kind]) => !skip.includes(kind));
  if (!pool.length) return null;
  let pick = rng() * pool.reduce((sum, [, w]) => sum + w, 0);
  let kind = pool[pool.length - 1][0];
  for (const [k, w] of pool) {
    pick -= w;
    if (pick < 0) { kind = k; break; }
  }
  const room = kind === "roach" || kind === "birthday" ? occupied[Math.floor(rng() * occupied.length)] : -1;
  return { kind, room, floor };
}

// A missed event costs a heart, but never makes a tenant move out. Returns the rooms that lost one.
export function eventHeartLoss(rooms, indices) {
  const hit = [];
  for (const i of indices) {
    const tenant = rooms[i] && rooms[i].tenant;
    if (tenant && tenant.mood > 1) { tenant.mood -= 1; hit.push(i); }
  }
  return hit;
}

export function parcelCoins(rooms, cfg) {
  return Math.round(cfg.parcelCoins * (1 + 0.5 * (floorsOf(rooms) - 1)));
}

// Birthday: +1 heart and a tip of one rent.
export function birthdayGift(room, cfg) {
  if (!room.tenant) return 0;
  room.tenant.mood = Math.min(MAX_MOOD, room.tenant.mood + 1);
  return roomRent(room, cfg);
}
