// Card collection: pure rules, unit-tested in tests/cards.test.mjs.
// Cards are earned by fixed milestones only (no random packs): banish N spirits of a kind, or build and
// upgrade a turret / helper building. Progress lives in the save outside the run, so it survives game over.
import { TURRET_TYPES, SUPPORT_TYPES, TURRET_MAX, SUPPORT_MAX } from './rules.js';

export const SPIRIT_KINDS = ['wisp', 'sock', 'sheet', 'blot', 'bat', 'giggler', 'rattler', 'boss', 'bride'];
export const KILL_TIERS = {
  wisp: [10, 50, 200], sock: [15, 75, 300], sheet: [10, 50, 200], blot: [10, 50, 200], bat: [10, 50, 200], giggler: [10, 50, 200],
  rattler: [3, 10, 30], boss: [2, 5, 15], bride: [1, 3, 8],
};
/** Bosses also have a Holo card for the first win. */
export const HOLO_KINDS = ['boss', 'bride'];
export const TURRET_TIERS = [1, 5, 10];
export const SUPPORT_TIERS = [1, 3, 5];
export const BONUS_PER_TIER = 0.02; // +2% per Bronze/Silver/Gold card of a subject, max +6%

function build() {
  const out = [];
  for (const k of SPIRIT_KINDS) {
    if (HOLO_KINDS.includes(k)) out.push({ id: `${k}_4`, group: 'spirit', subject: k, tier: 4, need: 1 });
    KILL_TIERS[k].forEach((n, i) => out.push({ id: `${k}_${i + 1}`, group: 'spirit', subject: k, tier: i + 1, need: n }));
  }
  for (const k of TURRET_TYPES) TURRET_TIERS.forEach((n, i) => out.push({ id: `${k}_${i + 1}`, group: 'turret', subject: k, tier: i + 1, need: n }));
  for (const k of SUPPORT_TYPES) SUPPORT_TIERS.forEach((n, i) => out.push({ id: `${k}_${i + 1}`, group: 'support', subject: k, tier: i + 1, need: n }));
  return out;
}
export const CARDS = build();
export const CARD_COUNT = CARDS.length;
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** Player outfits unlocked by the number of cards owned. */
export const SKINS = [
  { id: 'classic', need: 0 },
  { id: 'midnight', need: 10 },
  { id: 'moon', need: 25 },
  { id: 'sunrise', need: CARD_COUNT },
];

const int = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };

export function defaultCollection() {
  return {
    kills: Object.fromEntries(SPIRIT_KINDS.map((k) => [k, 0])),
    best: Object.fromEntries([...TURRET_TYPES, ...SUPPORT_TYPES].map((k) => [k, 0])),
    got: [], fresh: [], skin: 'classic',
  };
}

export function have(col, card) {
  return card.group === 'spirit' ? col.kills[card.subject] : col.best[card.subject];
}
export function isUnlocked(col, card) { return have(col, card) >= card.need; }
export function ownedCount(col) { return CARDS.reduce((n, c) => n + (isUnlocked(col, c) ? 1 : 0), 0); }

/** Adds every newly reached card to got and fresh; returns their ids in album order. */
export function syncUnlocks(col) {
  const added = [];
  for (const c of CARDS) {
    if (isUnlocked(col, c) && !col.got.includes(c.id)) { col.got.push(c.id); col.fresh.push(c.id); added.push(c.id); }
  }
  return added;
}

export function addKill(col, kind) {
  if (!(kind in col.kills)) return [];
  col.kills[kind] = Math.min(1e7, col.kills[kind] + 1);
  return syncUnlocks(col);
}

export function noteLevel(col, type, lvl) {
  if (!(type in col.best)) return [];
  if (lvl > col.best[type]) col.best[type] = lvl;
  return syncUnlocks(col);
}

function tiersOwned(col, subject) {
  let n = 0;
  for (const c of CARDS) if (c.subject === subject && c.tier <= 3 && isUnlocked(col, c)) n += 1;
  return n;
}
/** Damage bonus against a spirit kind (fraction). */
export function spiritBonus(col, kind) { return col ? tiersOwned(col, kind) * BONUS_PER_TIER : 0; }
/** Power bonus for a turret or helper type (fraction). */
export function buildBonus(col, type) { return col ? tiersOwned(col, type) * BONUS_PER_TIER : 0; }

export function skinUnlocked(col, id) {
  const s = SKINS.find((k) => k.id === id);
  return !!s && ownedCount(col) >= s.need;
}

export function sanitizeCollection(raw) {
  const col = defaultCollection();
  if (!raw || typeof raw !== 'object') return col;
  for (const k of SPIRIT_KINDS) col.kills[k] = int(raw.kills && raw.kills[k], 0, 1e7);
  for (const k of TURRET_TYPES) col.best[k] = int(raw.best && raw.best[k], 0, TURRET_MAX);
  for (const k of SUPPORT_TYPES) col.best[k] = int(raw.best && raw.best[k], 0, SUPPORT_MAX);
  const got = Array.isArray(raw.got) ? raw.got : [];
  col.got = [...new Set(got.filter((id) => CARD_BY_ID[id] && isUnlocked(col, CARD_BY_ID[id])))];
  const fresh = Array.isArray(raw.fresh) ? raw.fresh : [];
  col.fresh = [...new Set(fresh.filter((id) => col.got.includes(id)))];
  // cards reached but missing from got (older saves) are added and marked new
  syncUnlocks(col);
  col.skin = SKINS.some((s) => s.id === raw.skin) && skinUnlocked(col, raw.skin) ? raw.skin : 'classic';
  return col;
}
