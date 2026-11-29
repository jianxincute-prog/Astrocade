/**
 * Graphics quality presets, auto-detection and FPS-based downgrade logic.
 * Pure module (no DOM / THREE) so it can be unit-tested directly.
 */

export const TIERS = ['low', 'mid', 'high'];
export const QUALITY_SETTINGS = ['auto', ...TIERS];

export const QUALITY_PRESETS = {
  low: { pixelRatio: 1, shadows: false, shadowMapSize: 0, clouds: 6, particleScale: 0.5, antialias: false },
  mid: { pixelRatio: 1.5, shadows: true, shadowMapSize: 512, clouds: 14, particleScale: 0.75, antialias: true },
  high: { pixelRatio: 2, shadows: true, shadowMapSize: 1024, clouds: 28, particleScale: 1, antialias: true },
};

export const AUTO_DOWNGRADE_FPS = 40;

export function isValidSetting(value) {
  return QUALITY_SETTINGS.includes(value);
}

export function isValidTier(value) {
  return TIERS.includes(value);
}

/** One tier lower, or the same tier when already at 'low'. */
export function stepDown(tier) {
  const i = TIERS.indexOf(tier);
  return i <= 0 ? 'low' : TIERS[i - 1];
}

/** Starting tier guessed from device hints; the FPS monitor corrects it afterwards. */
export function detectInitialTier({ isTouch = false, cores = 8, memory = 8 } = {}) {
  if ((memory && memory <= 2) || (isTouch && cores && cores <= 4)) return 'low';
  if (isTouch || (cores && cores <= 4)) return 'mid';
  return 'high';
}

/**
 * Measures average FPS over a window after a warm-up (shader compiles and
 * first-frame hitches are ignored). push(dt) returns the average FPS once per
 * measurement, otherwise null. Call reset() to measure again.
 */
export function createFpsMonitor({ warmupSec = 0.6, windowSec = 2 } = {}) {
  let elapsed = 0;
  let sum = 0;
  let count = 0;
  let done = false;
  return {
    push(dt) {
      if (done) return null;
      elapsed += dt;
      if (elapsed < warmupSec) return null;
      sum += dt;
      count++;
      if (elapsed - warmupSec >= windowSec && count > 0) {
        done = true;
        return count / sum;
      }
      return null;
    },
    reset() {
      elapsed = 0;
      sum = 0;
      count = 0;
      done = false;
    },
    finish() {
      done = true;
    },
    get isDone() {
      return done;
    },
  };
}
