// Tunable values. Defaults merged with window.gameConfig.cfg (game_config.json).
export const DEFAULTS = {
  startCoins: 20,
  dayLength: 60,
  ftueDayLength: 30,
  workBeat: 1.4,
  workPay: { perfect: 12, great: 8, good: 5 },
  comboStep: 0.01,
  comboMax: 0.5,
  earlyBonusPerSec: 1,
  courageMax: 100,
  courageDrainPerSpirit: 5,
  flash: { damage: 5, cooldown: 0.4, cost: 4, recharge: 6 },
  emergencyRepair: { hp: 10, cost: 5, cooldown: 2 },
  targetWeights: { door: 0.5, window: 0.3, wall: 0.2 },
  spiritHpGrowth: 0.1,
  spiritBaseCount: 5,
  spiritPerNight: 2,
  spiritMaxCount: 60,
  spiritSpeedMul: 1,
  turretBuildCost: 50,
  turretUpgradeBase: 40,
  turretUpgradeGrowth: 1.35,
  turretDmgGrowth: 1.18,
  supportBuildCost: 80,
  supportUpgradeBase: 60,
  supportUpgradeGrowth: 1.5,
  defenseUpgradeBase: 30,
  defenseUpgradeGrowth: 1.3,
  bossEvery: 5,
  dayEventChance: 0.45,
  nightEventChance: 0.4,
  doubleBossChance: 0.00001,
};

export const CFG = JSON.parse(JSON.stringify(DEFAULTS));

function merge(dst, src) {
  if (!src || typeof src !== 'object') return;
  for (const k of Object.keys(dst)) {
    const v = src[k];
    if (v === undefined || v === null) continue;
    if (typeof dst[k] === 'object' && dst[k] !== null) merge(dst[k], v);
    else if (typeof dst[k] === 'number' && Number.isFinite(Number(v))) dst[k] = Number(v);
  }
}

export function applyConfig(gc) {
  const fresh = JSON.parse(JSON.stringify(DEFAULTS));
  for (const k of Object.keys(fresh)) CFG[k] = fresh[k];
  merge(CFG, gc && gc.cfg);
}

export function showParams(lib) {
  if (!lib || typeof lib.showGameParameters !== 'function') return;
  const p = (key, min, max, step) => ({ key: 'cfg.' + key, type: 'slider', min, max, step,
    onChange: (v) => { setPath(window.gameConfig, 'cfg.' + key, v); applyConfig(window.gameConfig); } });
  try {
    lib.showGameParameters({
      name: 'Room 404',
      params: {
        'Start coins': p('startCoins', 0, 500, 10),
        'Day length (s)': p('dayLength', 20, 120, 5),
        'Work beat (s)': p('workBeat', 0.8, 2.5, 0.1),
        'Spirit HP growth / night': p('spiritHpGrowth', 0, 0.4, 0.01),
        'Spirits per night': p('spiritPerNight', 1, 8, 1),
        'Spirit speed x': p('spiritSpeedMul', 0.5, 2, 0.1),
        'Courage drain / spirit': p('courageDrainPerSpirit', 1, 20, 1),
        'Turret build cost': p('turretBuildCost', 0, 200, 5),
        'Support build cost': p('supportBuildCost', 0, 300, 5),
        'Boss every N nights': p('bossEvery', 0, 10, 1),
        'Day event chance': p('dayEventChance', 0, 1, 0.05),
        'Night event chance': p('nightEventChance', 0, 1, 0.05),
      },
    });
  } catch (e) { /* host without panel */ }
}

function setPath(obj, path, v) {
  if (!obj) return;
  const ks = path.split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || !o[ks[i]]) o[ks[i]] = {}; o = o[ks[i]]; }
  o[ks[ks.length - 1]] = v;
}
