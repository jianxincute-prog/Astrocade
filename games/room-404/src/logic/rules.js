// Pure game rules: economy, levels, waves, scoring. No DOM, unit-tested in tests/rules.test.mjs.

export const TURRET_TYPES = ['lantern', 'chime', 'torch', 'fairy', 'pillow'];
/** Finished runs needed before a turret type can be built (meta unlock). */
export const TURRET_RUN_UNLOCK = { fairy: 2, pillow: 3 };
export function turretTypeUnlocked(type, runs) { return runs >= (TURRET_RUN_UNLOCK[type] || 0); }
/** Turret types that became buildable when the run count went from `before` to `after`. */
export function turretsNewlyUnlocked(before, after) {
  return Object.keys(TURRET_RUN_UNLOCK).filter((k) => before < TURRET_RUN_UNLOCK[k] && after >= TURRET_RUN_UNLOCK[k]);
}
export const SUPPORT_TYPES = ['fridge', 'cat', 'radio', 'lamp', 'circle'];
export const DEFENSES = ['window', 'wall', 'door'];
export const ITEM_TYPES = ['salt', 'charm', 'plank', 'battery', 'nightlight', 'toolbox', 'confetti', 'globe', 'superlight'];
/** Finished runs needed before an item is sold (run 2, 3, 4 and 5). */
export const ITEM_RUN_UNLOCK = { nightlight: 1, toolbox: 2, confetti: 3, globe: 4, superlight: 4 };
export function itemUnlocked(type, runs) { return runs >= (ITEM_RUN_UNLOCK[type] || 0); }
export function itemsNewlyUnlocked(before, after) {
  return Object.keys(ITEM_RUN_UNLOCK).filter((k) => before < ITEM_RUN_UNLOCK[k] && after >= ITEM_RUN_UNLOCK[k]);
}
/** Items used the moment they are tapped (no spot to pick). */
export const INSTANT_ITEMS = ['battery', 'nightlight', 'toolbox', 'globe', 'superlight'];
export const ITEM_FX = {
  nightlight: { courage: 40, stun: 2 },       // courage back, spirits in the room freeze
  toolbox: { shield: 4 },                     // every defense to full HP, then shielded
  confetti: { radius: 150, base: 30, perNight: 8, bossMul: 0.5 }, // hallway blast, snaps chains
  globe: { freeze: 4, bossFreeze: 2 },        // all spirits in the hallway freeze
  superlight: { time: 10, dmgMul: 3, cdMul: 0.5 }, // flashlight costs nothing, hits x3
};
export function confettiDamage(night) { return ITEM_FX.confetti.base + ITEM_FX.confetti.perNight * night; }

export const TURRET_MAX = 10;
export const SUPPORT_MAX = 5;
export const DEFENSE_MAX = 10;

export const DEFENSE_BASE = {
  window: { hp: 60, per: 25 },
  wall: { hp: 150, per: 50 },
  door: { hp: 100, per: 40 },
};

export const SPIRITS = {
  wisp:    { hp: 20,  speed: 60,  dps: 4,  coins: 3,   from: 1, r: 26 },
  sheet:   { hp: 70,  speed: 35,  dps: 8,  coins: 8,   from: 3, r: 32 },
  bat:     { hp: 25,  speed: 80,  dps: 5,  coins: 5,   from: 4, r: 24 },
  giggler: { hp: 12,  speed: 120, dps: 3,  coins: 4,   from: 5, r: 22 },
  boss:    { hp: 400, speed: 25,  dps: 20, coins: 100, from: 5, r: 56 },
  // newer kinds: two minions, one elite, and a second boss
  sock:    { hp: 14,  speed: 95,  dps: 3,  coins: 2,   from: 2, r: 22 },
  blot:    { hp: 40,  speed: 40,  dps: 6,  coins: 5,   from: 3, r: 28 },
  rattler: { hp: 130, speed: 30,  dps: 12, coins: 25,  from: 6, r: 40, elite: true },
  bride:   { hp: 380, speed: 28,  dps: 18, coins: 120, from: 10, r: 54 },
};
/** The newer spirits stay away on the very first run; from run 2 they join one by one (by night). */
export const SPIRIT_RUN_UNLOCK = { sock: 1, blot: 1, rattler: 1, bride: 1 };
export function spiritUnlocked(kind, runs) { return (runs || 0) >= (SPIRIT_RUN_UNLOCK[kind] || 0); }
export const isBossKind = (k) => k === 'boss' || k === 'bride';
/** Boss of a night, or null: the Warden on nights 5, 15, 25…, the Crimson Bride on 10, 20, 30… */
export function bossKindFor(night, cfg, runs = 99) {
  if (!(cfg.bossEvery > 0) || night % cfg.bossEvery !== 0) return null;
  return (night / cfg.bossEvery) % 2 === 0 && spiritUnlocked('bride', runs) ? 'bride' : 'boss';
}
/**
 * Bosses of a night. A boss night has exactly one boss; on a vanishingly rare "Unlucky Night"
 * (cfg.doubleBossChance, default 0.001%) both bosses come together, the night's own boss first.
 */
export function nightBosses(night, cfg, rng, runs = 99) {
  const bk = bossKindFor(night, cfg, runs);
  if (!bk) return [];
  const p = cfg.doubleBossChance > 0 && spiritUnlocked('bride', runs) ? cfg.doubleBossChance : 0;
  if (p > 0 && rng() < p) return [bk, bk === 'boss' ? 'bride' : 'boss'];
  return [bk];
}
/** Queue positions (fraction of the night) where bosses enter. */
export const BOSS_AT = [0.6, 0.85];

/* ---------------- random day events ---------------- */
// One small surprise on some days: tap the pizza or the cat before they leave, enjoy a work rush,
// get free repairs, or accept a spooky omen (more spirits tonight, more coins per spirit).
export const DAY_EVENTS = ['pizza', 'rush', 'handy', 'omen', 'cat'];
export const DAY_EVENT = {
  fromDay: 2, startMin: 10, startMax: 30, life: 8,
  rushTime: 15, rushMul: 2, omenSpirits: 0.25, omenCoins: 1.5, catCoins: 20,
};
export function pizzaCoins(day) { return 15 + 5 * day; }
/** Rolls the day's event: null, or { kind, at } where `at` is seconds after the day starts. */
export function rollDayEvent(day, cfg, rng, ftue) {
  if (ftue && day === 1) return null;
  if (day < DAY_EVENT.fromDay) return null;
  const chance = cfg.dayEventChance >= 0 ? cfg.dayEventChance : 0.45;
  if (!(rng() < chance)) return null;
  const kind = DAY_EVENTS[Math.min(DAY_EVENTS.length - 1, Math.floor(rng() * DAY_EVENTS.length))];
  const at = DAY_EVENT.startMin + rng() * (DAY_EVENT.startMax - DAY_EVENT.startMin);
  return { kind, at };
}

/* ---------------- random night events (a little nasty) ---------------- */
export const NIGHT_EVENTS = ['blackout', 'wind', 'ambush', 'drain', 'fog'];
export const NIGHT_EVENT = {
  fromNight: 3, atMin: 0.35, atMax: 0.7, time: 8,
  blackoutFire: 0.5, windSpeed: 1.5, ambushBase: 3, drainTo: 20,
};
export function ambushCount(night) { return NIGHT_EVENT.ambushBase + Math.floor(night / 8); }
/** Rolls the night's event: null, or { kind, at } with `at` the share of the queue spawned before it hits. */
export function rollNightEvent(night, cfg, rng, ftue, bossNight) {
  if (ftue && night === 1) return null;
  if (night < NIGHT_EVENT.fromNight || bossNight) return null;
  const chance = cfg.nightEventChance >= 0 ? cfg.nightEventChance : 0.4;
  if (!(rng() < chance)) return null;
  const kind = NIGHT_EVENTS[Math.min(NIGHT_EVENTS.length - 1, Math.floor(rng() * NIGHT_EVENTS.length))];
  return { kind, at: NIGHT_EVENT.atMin + rng() * (NIGHT_EVENT.atMax - NIGHT_EVENT.atMin) };
}

/** Sockling queue entries spawn as a little group. */
export const SOCK_GROUP = 3;
/** Ink Blots split into this many small blots when banished (small ones do not split). */
export const BLOT_SPLIT = 2;
/** Chain Rattler (elite): chained armor cuts turret damage until the flashlight breaks it. */
export const ELITE = { armorCut: 0.5 };
/** Elite Rattlers in a night's queue. */
export function eliteCount(night, runs = 99) { if (!spiritUnlocked('rattler', runs)) return 0; return night >= 16 ? 2 : night >= 6 ? 1 : 0; }
// Crimson Bride: glides to another defense every few seconds, and sings a lullaby that slows the
// turrets; a flashlight hit during the song breaks it and stuns her. Inside she needs many taps.
export const BRIDE = {
  glideEvery: 7, glideTime: 0.9, songEvery: 11, songFirst: 4, songTime: 3.5, songSlow: 0.5, songBreakStun: 1.5,
  insideTaps: 12, insideDrainMul: 4,
};

/** Cost to raise something to level L (L >= 2): round(base * growth^(L-2)). */
export function levelCost(base, growth, L) {
  if (L < 2) return 0;
  return Math.round(base * Math.pow(growth, L - 2));
}

/** Total coins spent to build and raise to level L. */
export function totalSpent(build, base, growth, L) {
  let s = build;
  for (let k = 2; k <= L; k++) s += levelCost(base, growth, k);
  return s;
}

export function sellRefund(build, base, growth, L) {
  return Math.floor(totalSpent(build, base, growth, L) * 0.5);
}

export function defenseMaxHp(kind, lvl) {
  const d = DEFENSE_BASE[kind];
  return d.hp + d.per * (Math.max(1, lvl) - 1);
}

/** Turret stats for a type and level. fireMul >1 means faster (radio buff). */
export function turretStats(type, lvl, cfg, fireMul = 1) {
  const g = Math.pow(cfg.turretDmgGrowth, lvl - 1);
  const rangeMul = lvl >= 5 ? 1.2 : 1;
  if (type === 'lantern') {
    return { range: 260 * rangeMul, damage: 6 * g, period: 1 / fireMul, pierce: lvl >= 10 ? 2 : 1 };
  }
  if (type === 'chime') {
    return {
      range: 190 * rangeMul, damage: 4 * g,
      period: (3 * Math.pow(0.96, lvl - 1)) / fireMul,
      knock: 30, stun: lvl >= 10 ? 0.5 : 0,
    };
  }
  if (type === 'fairy') {
    // chain lightning: hits one spirit, then jumps to nearby ones for less damage
    return {
      range: 230 * rangeMul, damage: 5 * g, period: 1.4 / fireMul,
      chains: lvl >= 10 ? 4 : lvl >= 5 ? 3 : 2, hop: 160, falloff: 0.7,
    };
  }
  if (type === 'pillow') {
    // lobbed pillow: slow, heavy splash that briefly dazes everything it lands on
    return {
      range: 300 * rangeMul, damage: 14 * g, period: 2.6 / fireMul,
      splash: lvl >= 10 ? 100 : 70, stun: lvl >= 10 ? 0.8 : 0.4,
    };
  }
  // torch: continuous beam
  return {
    range: 240 * rangeMul, dps: 3 * g * fireMul,
    slow: Math.min(0.48, 0.3 + 0.02 * (lvl - 1)), beams: lvl >= 10 ? 2 : 1,
  };
}

/** Support building effect value at level (1..5). */
export function supportEffect(type, lvl) {
  const L = Math.max(1, lvl) - 1;
  switch (type) {
    case 'fridge': return 0.12 + 0.06 * L;   // attack reduction
    case 'cat': return 0.10 + 0.05 * L;      // work income bonus
    case 'radio': return 0.08 + 0.04 * L;    // turret fire-rate bonus
    case 'lamp': return 1 + 0.5 * L;         // HP/s regen at night
    case 'circle': return 3 + 0.5 * L;       // stun seconds on entry
    default: return 0;
  }
}

export function hpMult(night, cfg) { return 1 + cfg.spiritHpGrowth * (night - 1); }

export function spiritCount(night, cfg, ftue) {
  if (ftue && night === 1) return 4;
  return Math.min(cfg.spiritBaseCount + cfg.spiritPerNight * night, cfg.spiritMaxCount);
}

export function spawnInterval(night) { return Math.max(0.6, 2.5 - 0.1 * night); }

/** Day on which each slot unlocks. */
export const TURRET_UNLOCK = [1, 2, 3];
export const SUPPORT_UNLOCK = [2, 4, 6];

/** Builds the ordered list of spirit kinds for a night. rng() returns [0,1). */
export function buildNightQueue(night, cfg, rng, ftue, opt) {
  const o = opt || {};
  const runs = o.runs == null ? 99 : o.runs;
  const ok = (k) => spiritUnlocked(k, runs);
  const n = Math.round(spiritCount(night, cfg, ftue) * (1 + (o.extra || 0)));
  const q = [];
  for (let i = 0; i < n; i++) {
    const r = rng();
    let k = 'wisp';
    if (night >= 5 && r < 0.16) k = 'giggler';
    else if (night >= 4 && r < 0.3) k = 'bat';
    else if (night >= 3 && r < 0.48) k = 'sheet';
    else if (night >= 3 && r < 0.62) k = ok('blot') ? 'blot' : 'wisp';
    else if (night >= 2 && r < 0.74) k = ok('sock') ? 'sock' : 'wisp';
    // the first spirits of a night are always gentle wisps
    if (i < 2) k = 'wisp';
    q.push(k);
  }
  if (!(ftue && night === 1)) {
    const ne = eliteCount(night, runs);
    for (let e = 0; e < ne; e++) q.splice(Math.floor(q.length * (0.35 + 0.4 * e)), 0, 'rattler');
  }
  // exactly one boss on a boss night (two only when the caller rolled an Unlucky Night)
  const bosses = (o.bosses || (bossKindFor(night, cfg, runs) ? [bossKindFor(night, cfg, runs)] : [])).slice(0, 2);
  const len = q.length;
  bosses.forEach((bk, i) => q.splice(Math.min(q.length, Math.floor(len * BOSS_AT[i]) + i), 0, bk));
  return q;
}

/** Picks an attack target by weights; skips none (broken targets let spirits straight in). */
export function pickTarget(rng, w) {
  const tot = w.door + w.window + w.wall;
  let r = rng() * tot;
  if ((r -= w.door) < 0) return 'door';
  if ((r -= w.window) < 0) return 'window';
  return 'wall';
}

/** Grades a work tap from the shrinking ring radius vs. the target radius. */
export function workGrade(ringR, targetR) {
  const d = Math.abs(ringR - targetR);
  if (d <= 6) return 'perfect';
  if (d <= 13) return 'great';
  if (d <= 22) return 'good';
  return 'miss';
}

export function workPay(grade, combo, cfg, catBonus = 0) {
  const base = cfg.workPay[grade] || 0;
  if (!base) return 0;
  const comboMul = 1 + Math.min(cfg.comboMax, combo * cfg.comboStep);
  return Math.round(base * comboMul * (1 + catBonus));
}

export function runScore(nights, banished) { return nights * 1000 + banished; }
// only a better score is sent, so a weaker run never replaces the player's leaderboard entry
export function isNewBest(score, best) { return Number.isFinite(score) && score > (best || 0); }

export const ITEM_PRICE = { salt: 30, charm: 40, plank: 25, battery: 15, nightlight: 60, toolbox: 70, confetti: 55, globe: 80, superlight: 55 };
export const ITEM_MAX = 3;

/** Repair cost for missing HP during the day: 1 coin per 2 HP, rounded up. */
export function repairCost(missing) { return Math.ceil(Math.max(0, missing) / 2); }

/* ---------------- interns (meta unlock: finished runs) ---------------- */
/** Finished runs needed to open each intern desk. */
export const INTERN_UNLOCK_RUNS = [3, 5];
export const INTERN_MAX = 3;
export const INTERN_HIRE = 40;
const INTERN_RATE = [0, 1, 1.8, 2.8];
const INTERN_UP = [0, 100, 220];
/** Coins per second an intern earns during the day. */
export function internRate(lvl) { return INTERN_RATE[Math.max(0, Math.min(INTERN_MAX, lvl))] || 0; }
/** Cost to raise an intern from lvl to lvl + 1 (0 at max). */
export function internUpgradeCost(lvl) { return lvl >= 1 && lvl < INTERN_MAX ? INTERN_UP[lvl] : 0; }
export function internSlotsOpen(runs) { return INTERN_UNLOCK_RUNS.filter((n) => runs >= n).length; }

/* ---------------- boss (Warden) ---------------- */
// Every few seconds the Warden calls wisps, raises a ward that turrets cannot pierce (only the
// flashlight hurts it, x3), and smashes its target. Inside the room it needs many taps and drains fast.
export const BOSS = {
  summonEvery: 6, summonCount: 2, wardEvery: 9, wardTime: 3.5, wardFlashMul: 3,
  smashEvery: 4, smash: 22, insideTaps: 10, insideDrainMul: 4, hpGrowthPerBoss: 0.35,
};
/** Boss HP on a night: normal HP growth, plus 35% for each earlier boss night. */
export function bossHp(night, cfg, kind = 'boss') {
  const n = cfg.bossEvery > 0 ? Math.max(1, Math.floor(night / cfg.bossEvery)) : 1;
  return (SPIRITS[kind] || SPIRITS.boss).hp * hpMult(night, cfg) * (1 + BOSS.hpGrowthPerBoss * (n - 1));
}
