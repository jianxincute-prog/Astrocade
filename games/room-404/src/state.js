// Shared mutable state for the whole game.
import { defaultSave } from './logic/save.js';

export const S = {
  mode: 'play',
  screen: 'loading', // loading | menu | game
  t: 0,
  save: defaultSave(),
  lang: 'en',
  dpr: 1,
  tier: 'med',        // effective quality tier
  autoTier: 'med',    // result of the FPS probe
  maxParticles: 120,
  overlay: null,      // { type: 'settings'|'lang'|'leaderboard'|'pause'|'dawn'|'over'|'confirm', ... }
  hits: [],
  pressed: null,
  shake: 0,
  run: null,
  particles: [],
  floaters: [],
  toasts: [],
  lb: null,           // leaderboard cache { entries, userRank, error, loading }
  loadP: 0,
};

export const TIERS = {
  low: { dprCap: 1, particles: 40, glow: false, flicker: false },
  med: { dprCap: 1.5, particles: 120, glow: true, flicker: true },
  high: { dprCap: 2, particles: 250, glow: true, flicker: true },
};

export function hap(p) {
  if (!S.save.settings.haptics) return;
  try { lib.haptics.play(p); } catch (e) { /* host without haptics */ }
}
