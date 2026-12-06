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
export const ITEM_TYPES = ['salt', 'charm', 'plank', 'battery'];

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
export function buildNightQueue(night, cfg, rng, ftue) {
  const n = spiritCount(night, cfg, ftue);
  const q = [];
  for (let i = 0; i < n; i++) {
    const r = rng();
    let k = 'wisp';
    if (night >= 5 && r < 0.2) k = 'giggler';
    else if (night >= 4 && r < 0.35) k = 'bat';
    else if (night >= 3 && r < 0.6) k = 'sheet';
    // the first spirits of a night are always gentle wisps
    if (i < 2) k = 'wisp';
    q.push(k);
  }
  if (cfg.bossEvery > 0 && night % cfg.bossEvery === 0) {
    q.splice(Math.floor(q.length * 0.6), 0, 'boss');
  }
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

export const ITEM_PRICE = { salt: 30, charm: 40, plank: 25, battery: 15 };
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
/** Warden HP on a night: normal HP growth, plus 35% for each earlier Warden night. */
export function bossHp(night, cfg) {
  const n = cfg.bossEvery > 0 ? Math.max(1, Math.floor(night / cfg.bossEvery)) : 1;
  return SPIRITS.boss.hp * hpMult(night, cfg) * (1 + BOSS.hpGrowthPerBoss * (n - 1));
}
