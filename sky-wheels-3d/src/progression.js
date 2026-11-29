/**
 * Meta progression for Sky Wheels 3D: coin wallet, skins, daily missions.
 * Pure module (no DOM / lib) so every rule can be unit-tested.
 * All functions return new objects; callers store the result and persist it.
 */

export const REVIVE_COST = 40;
export const CHECKPOINT_INTERVAL = 300; // metres between checkpoints
export const CHECKPOINT_BONUS_COINS = 10;

// 'classic' uses the creator's edit-mode colours (cfg.editor), so it has no fixed colours here.
// style picks the accessory set in the rig (cap, fins, headphones, helmet, wings, ...); accent is the glow colour.
export const SKINS = [
  { id: 'classic', style: 'classic', price: 0, chair: null, shirt: null, accent: '#ffd32a', trail: 0xffffff },
  { id: 'sunny', style: 'sunny', price: 100, chair: '#ffd32a', shirt: '#1e90ff', accent: '#ff9f1a', trail: 0xffe066 },
  { id: 'ocean', style: 'ocean', price: 250, chair: '#00b4d8', shirt: '#ffffff', accent: '#caf0f8', trail: 0x90e0ef },
  { id: 'candy', style: 'candy', price: 500, chair: '#ff6bcb', shirt: '#7bed9f', accent: '#ffe14d', trail: 0xffa6e7 },
  { id: 'neon', style: 'neon', price: 900, chair: '#00f5d4', shirt: '#7b2cbf', accent: '#ff2bd6', trail: 0x00f5d4 },
  { id: 'golden', style: 'golden', price: 1500, chair: '#ffd700', shirt: '#ff9f1a', accent: '#ffe066', trail: 0xffd700 },
];

export function getSkin(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export const MISSION_POOL = [
  { type: 'coins', targets: [20, 30, 40], reward: 50, scope: 'run' }, // best single run
  { type: 'distance', targets: [300, 450, 600], reward: 70, scope: 'run' },
  { type: 'boost', targets: [8, 12, 16], reward: 50, scope: 'total' }, // seconds
  { type: 'perfect', targets: [3, 5, 7], reward: 80, scope: 'total' },
  { type: 'jumps', targets: [6, 10, 14], reward: 60, scope: 'total' }, // gaps cleared
  { type: 'runs', targets: [3, 4, 5], reward: 40, scope: 'total' },
];

export const MISSIONS_PER_DAY = 3;

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Three distinct missions for a day; the same day always gives the same missions. */
export function generateMissions(day) {
  const rng = seededRng(hashString(day));
  const pool = MISSION_POOL.map((m, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    day,
    list: pool.slice(0, MISSIONS_PER_DAY).map((idx) => {
      const def = MISSION_POOL[idx];
      const target = def.targets[Math.floor(rng() * def.targets.length)];
      return { type: def.type, target, reward: def.reward, progress: 0, claimed: false };
    }),
  };
}

/** Keeps today's missions, otherwise rolls new ones (unclaimed old ones are dropped). */
export function ensureMissions(missions, day) {
  if (missions && missions.day === day && Array.isArray(missions.list) && missions.list.length) {
    return missions;
  }
  return generateMissions(day);
}

/**
 * Applies one finished run's stats: { coins, distance, boostSeconds, perfect, jumps }.
 * 'run' scoped missions keep the best single run, 'total' ones accumulate.
 */
export function applyRunStats(missions, stats) {
  const scopeOf = (type) => MISSION_POOL.find((m) => m.type === type).scope;
  const valueOf = (type) =>
    ({
      coins: stats.coins,
      distance: stats.distance,
      boost: stats.boostSeconds,
      perfect: stats.perfect,
      jumps: stats.jumps,
      runs: 1,
    })[type] || 0;
  return {
    ...missions,
    list: missions.list.map((m) => {
      if (m.claimed || m.progress >= m.target) return m;
      const v = valueOf(m.type);
      const next = scopeOf(m.type) === 'run' ? Math.max(m.progress, v) : m.progress + v;
      return { ...m, progress: Math.min(m.target, Math.floor(next)) };
    }),
  };
}

export function claimableCount(missions) {
  return missions.list.filter((m) => !m.claimed && m.progress >= m.target).length;
}

/** Claims one mission. Returns { missions, reward } (reward 0 when not claimable). */
export function claimMission(missions, index) {
  const m = missions.list[index];
  if (!m || m.claimed || m.progress < m.target) return { missions, reward: 0 };
  const list = missions.list.map((x, i) => (i === index ? { ...x, claimed: true } : x));
  return { missions: { ...missions, list }, reward: m.reward };
}

/** Buys a skin if affordable and not owned. Returns { ok, wallet, owned }. */
export function buySkin(wallet, owned, id) {
  const skin = SKINS.find((s) => s.id === id);
  if (!skin || owned.includes(id) || wallet < skin.price) return { ok: false, wallet, owned };
  return { ok: true, wallet: wallet - skin.price, owned: [...owned, id] };
}

/** Cleans untrusted saved data into a valid progression state. */
export function normalizeProgress(saved = {}, day = dayKey()) {
  const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const owned = Array.isArray(saved.skinsOwned)
    ? saved.skinsOwned.filter((id) => SKINS.some((s) => s.id === id))
    : [];
  if (!owned.includes('classic')) owned.unshift('classic');
  const selected = owned.includes(saved.skinSelected) ? saved.skinSelected : 'classic';
  return {
    wallet: num(saved.wallet),
    skinsOwned: owned,
    skinSelected: selected,
    missions: ensureMissions(saved.missions, day),
  };
}
