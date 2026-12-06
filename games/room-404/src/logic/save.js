// Save sanitizing (lib.saveUserGameState payload). Pure, unit-tested.
import { LANGS } from './lang.js';
import { defaultCollection, sanitizeCollection } from './cards.js';
import { INTERN_MAX, TURRET_TYPES, SUPPORT_TYPES, DEFENSES, ITEM_TYPES, TURRET_MAX, SUPPORT_MAX, DEFENSE_MAX, ITEM_MAX, defenseMaxHp } from './rules.js';

export const QUALITIES = ['auto', 'low', 'med', 'high'];

export function defaultSave() {
  return {
    v: 1,
    best: 0,
    bestNights: 0,
    ftueDone: false,
    settings: { sound: true, haptics: true, quality: 'auto', tips: true },
    language: null,
    run: null,
    runs: 0,
    col: defaultCollection(),
  };
}

const int = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

function slot(raw, types, max) {
  if (!raw || typeof raw !== 'object' || !types.includes(raw.type)) return null;
  return { type: raw.type, lvl: int(raw.lvl, 1, max, 1), spent: int(raw.spent, 0, 1e7, 0) };
}

export function sanitizeRun(r) {
  if (!r || typeof r !== 'object') return null;
  const out = {
    day: int(r.day, 1, 9999, 1),
    coins: int(r.coins, 0, 1e7, 0),
    banished: int(r.banished, 0, 1e7, 0),
    courage: int(r.courage, 1, 1000, 100),
    retryUsed: !!r.retryUsed,
    turrets: [0, 1, 2].map((i) => slot(r.turrets && r.turrets[i], TURRET_TYPES, TURRET_MAX)),
    supports: [0, 1, 2].map((i) => slot(r.supports && r.supports[i], SUPPORT_TYPES, SUPPORT_MAX)),
    defs: {},
    interns: [0, 1].map((i) => {
      const it = r.interns && r.interns[i];
      return it && typeof it === 'object' ? { lvl: int(it.lvl, 1, INTERN_MAX, 1), spent: int(it.spent, 0, 1e7, 0) } : null;
    }),
    items: Array.isArray(r.items) ? r.items.filter((k) => ITEM_TYPES.includes(k)).slice(0, ITEM_MAX) : [],
  };
  // a support type may only be built once
  const seen = new Set();
  out.supports = out.supports.map((s) => { if (!s || seen.has(s.type)) return null; seen.add(s.type); return s; });
  for (const k of DEFENSES) {
    const d = (r.defs && r.defs[k]) || {};
    const lvl = int(d.lvl, 1, DEFENSE_MAX, 1);
    const max = defenseMaxHp(k, lvl);
    out.defs[k] = { lvl, hp: int(d.hp, 0, max, max) };
  }
  return out;
}

export function sanitizeSave(raw) {
  const s = defaultSave();
  if (!raw || typeof raw !== 'object') return s;
  s.best = int(raw.best, 0, 1e9, 0);
  s.bestNights = int(raw.bestNights, 0, 1e6, 0);
  s.ftueDone = !!raw.ftueDone;
  const st = raw.settings || {};
  s.settings.sound = st.sound !== false;
  s.settings.haptics = st.haptics !== false;
  s.settings.tips = st.tips !== false;
  s.settings.quality = QUALITIES.includes(st.quality) ? st.quality : 'auto';
  s.language = LANGS.includes(raw.language) ? raw.language : null;
  s.run = sanitizeRun(raw.run);
  s.runs = int(raw.runs, 0, 1e7, 0);
  s.col = sanitizeCollection(raw.col);
  return s;
}
