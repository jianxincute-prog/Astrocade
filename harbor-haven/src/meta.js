/**
 * Meta progression (menu redesign, stage 5): pure data and rules, no DOM, so tests can run it in Node.
 *
 * - Shells 🐚 are a cosmetic-only currency. They never touch coins, so the leaderboard (lifetime earnings) stays fair.
 * - Rank comes from harbors sold; daily reward pays shells on a 7-day cycle with a streak; badges pay once.
 * - Shells unlock extra paint colours and name plates (the frame around the player's rank plate).
 */

export const RANKS = [
  { id: 'deckhand', at: 0 },
  { id: 'sailor', at: 1 },
  { id: 'bosun', at: 3 },
  { id: 'mate', at: 6 },
  { id: 'captain', at: 10 },
  { id: 'master', at: 15 },
  { id: 'admiral', at: 25 },
];

/** Shells for streak days 1..7; day 8 starts the cycle again (the streak count keeps growing). */
export const DAILY = [20, 25, 30, 40, 50, 60, 100];

/** Extra paints on top of the base palette. rank: unlocked free at that rank index instead of bought. */
export const PAINTS = [
  { id: 'coral', c: '#e2574c', cost: 60 },
  { id: 'sunset', c: '#f0913a', cost: 80 },
  { id: 'navy', c: '#2b4a7a', cost: 100 },
  { id: 'mint', c: '#8fd6bf', cost: 120 },
  { id: 'lilac', c: '#b39ddb', cost: 150 },
  { id: 'gold', c: '#d9a521', rank: 4 },
];

export const PLATES = [
  { id: 'rope', cost: 0 },
  { id: 'oak', cost: 60 },
  { id: 'brass', cost: 120 },
  { id: 'pearl', cost: 200 },
  { id: 'captain', rank: 4 },
  { id: 'gold', rank: 6 },
];

export const BADGES = [
  { id: 'first', ic: '⚓', shells: 25, test: (m) => m.sold >= 1 },
  { id: 'five', ic: '⛵', shells: 50, test: (m) => m.sold >= 5 },
  { id: 'ten', ic: '🚢', shells: 75, test: (m) => m.sold >= 10 },
  { id: 'jobs100', ic: '🧽', shells: 25, test: (m) => m.tasks >= 100 },
  { id: 'jobs500', ic: '🛠', shells: 50, test: (m) => m.tasks >= 500 },
  { id: 'streak3', ic: '🔥', shells: 25, test: (m) => m.best >= 3 },
  { id: 'streak7', ic: '🌟', shells: 50, test: (m) => m.best >= 7 },
  { id: 'rich', ic: '💰', shells: 50, test: (m, coins) => coins >= 10000 },
];

export const LOG_MAX = 40;

export function newMeta() {
  return { shells: 0, streak: 0, best: 0, lastClaim: null, sold: 0, tasks: 0, log: [], paints: [], plates: ['rope'], plate: 'rope', badges: [] };
}

/** Clean a saved meta object (or build one for an older save from its house / won fields). */
export function loadMeta(raw, legacy = {}) {
  const m = newMeta();
  if (raw && typeof raw === 'object') {
    for (const k of ['shells', 'streak', 'best', 'sold', 'tasks']) if (Number.isFinite(raw[k]) && raw[k] >= 0) m[k] = Math.floor(raw[k]);
    if (typeof raw.lastClaim === 'string') m.lastClaim = raw.lastClaim;
    if (Array.isArray(raw.log)) m.log = raw.log.filter((e) => e && Number.isFinite(e.h) && Number.isFinite(e.s)).slice(-LOG_MAX);
    const ids = (list, src) => (Array.isArray(src) ? src.filter((id) => list.some((x) => x.id === id)) : []);
    m.paints = ids(PAINTS, raw.paints);
    m.plates = [...new Set(['rope', ...ids(PLATES, raw.plates)])];
    m.badges = ids(BADGES, raw.badges);
    if (m.plates.includes(raw.plate)) m.plate = raw.plate;
  } else {
    // saves from before stage 5: every harbor before the current one was sold
    const house = Number.isFinite(legacy.house) ? legacy.house : 1;
    m.sold = Math.max(0, house - 1 + (legacy.won ? 1 : 0));
  }
  grantRankUnlocks(m);
  return m;
}

export function rankOf(sold) {
  let i = 0;
  while (i + 1 < RANKS.length && sold >= RANKS[i + 1].at) i++;
  const next = RANKS[i + 1] || null;
  const from = RANKS[i].at;
  return { i, id: RANKS[i].id, next: next && next.id, left: next ? next.at - sold : 0, prog: next ? (sold - from) / (next.at - from) : 1 };
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function prevDay(key) {
  const [y, mo, d] = key.split('-').map(Number);
  return dayKey(new Date(y, mo - 1, d - 1));
}

/** Where the daily reward stands today: due or not, the streak it would make, which cycle day (0..6) and the pay. */
export function dailyState(m, now = new Date()) {
  const today = dayKey(now);
  if (m.lastClaim === today) {
    const day = (Math.max(1, m.streak) - 1) % 7;
    return { due: false, streak: m.streak, day, amount: DAILY[day] };
  }
  const streak = m.lastClaim && m.lastClaim === prevDay(today) ? m.streak + 1 : 1;
  const day = (streak - 1) % 7;
  return { due: true, streak, day, amount: DAILY[day] };
}

/** Claim today's reward; returns the shells paid (0 when already claimed). */
export function claimDaily(m, now = new Date()) {
  const d = dailyState(m, now);
  if (!d.due) return 0;
  m.lastClaim = dayKey(now);
  m.streak = d.streak;
  m.best = Math.max(m.best, m.streak);
  m.shells += d.amount;
  return d.amount;
}

/** Shells for selling harbor n. */
export const saleShells = (house) => 30 + Math.min(30, house * 2);

/** Record a sale; returns { shells, rankUp: rank id or null, unlocked: [{kind,id}] }. */
export function recordSale(m, house, sale, now = new Date()) {
  const before = rankOf(m.sold).i;
  m.sold += 1;
  const shells = saleShells(house);
  m.shells += shells;
  m.log.push({ h: house, s: Math.round(sale), d: dayKey(now) });
  if (m.log.length > LOG_MAX) m.log.splice(0, m.log.length - LOG_MAX);
  const r = rankOf(m.sold);
  const unlocked = r.i > before ? grantRankUnlocks(m) : [];
  return { shells, rankUp: r.i > before ? r.id : null, unlocked };
}

/** Give every paint / plate whose rank requirement is met; returns what was newly given. */
export function grantRankUnlocks(m) {
  const r = rankOf(m.sold).i;
  const out = [];
  for (const p of PAINTS) if (p.rank != null && r >= p.rank && !m.paints.includes(p.id)) { m.paints.push(p.id); out.push({ kind: 'paint', id: p.id }); }
  for (const p of PLATES) if (p.rank != null && r >= p.rank && !m.plates.includes(p.id)) { m.plates.push(p.id); out.push({ kind: 'plate', id: p.id }); }
  return out;
}

/** Award badges whose condition now holds; returns the new ones (their shells are already added). */
export function evalBadges(m, coins = 0) {
  const out = [];
  for (const b of BADGES) {
    if (m.badges.includes(b.id) || !b.test(m, coins)) continue;
    m.badges.push(b.id);
    m.shells += b.shells;
    out.push(b);
  }
  return out;
}

/** Buy a paint or plate with shells. Returns 'ok' | 'owned' | 'rank' | 'poor' | 'unknown'. */
export function buy(m, kind, id) {
  const list = kind === 'paint' ? PAINTS : PLATES;
  const own = kind === 'paint' ? m.paints : m.plates;
  const item = list.find((x) => x.id === id);
  if (!item) return 'unknown';
  if (own.includes(id)) return 'owned';
  if (item.rank != null) return 'rank';
  if (m.shells < item.cost) return 'poor';
  m.shells -= item.cost;
  own.push(id);
  return 'ok';
}

/** Base palette plus owned extra paints, in a stable order. */
export function paletteOf(m, base) {
  return [...base, ...PAINTS.filter((p) => m.paints.includes(p.id)).map((p) => p.c)];
}
