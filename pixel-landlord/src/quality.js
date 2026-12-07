// Graphics quality: Auto picks Low / Mid / High from an FPS probe on the menu and steps down during play
// when the frame rate stays low. Pure functions (no DOM).

export const QUALITY_LEVELS = ["low", "mid", "high"];
export const QUALITY_SETTINGS = ["auto", "low", "mid", "high"];

// particles: live particle cap; clouds: parallax cloud layers on the menu sky (0 = off);
// scale: canvas render scale (Low draws 540x960 and lets CSS scale it up); sparkles: idle twinkles.
export const QUALITY = {
  low: { particles: 30, clouds: 0, scale: 0.75, sparkles: false, flyers: 4 },
  mid: { particles: 80, clouds: 2, scale: 1, sparkles: true, flyers: 8 },
  high: { particles: 160, clouds: 3, scale: 1, sparkles: true, flyers: 14 }
};

// Median of frame times in ms (robust to the odd long frame while assets settle).
export function medianFrame(samples) {
  const list = samples.filter((ms) => ms > 0 && ms < 1000).sort((a, b) => a - b);
  if (!list.length) return 16.7;
  return list[Math.floor(list.length / 2)];
}

// Level from the probe: under 40 FPS (or a 2 GB device) is Low, 55+ FPS on 4+ cores is High.
export function probeQuality(frameMs, hints = {}) {
  const fps = 1000 / Math.max(1, frameMs);
  if (fps < 40 || (hints.memory && hints.memory <= 2)) return "low";
  if (fps >= 55 && (hints.cores || 4) >= 4 && !(hints.memory && hints.memory < 4)) return "high";
  return "mid";
}

// Auto during play: one level down when the average over a window stays under 35 FPS. Never steps up
// (avoids flip-flopping); a fresh session probes again.
export function adaptQuality(level, avgFps) {
  if (avgFps >= 35) return level;
  const k = QUALITY_LEVELS.indexOf(level);
  return k > 0 ? QUALITY_LEVELS[k - 1] : level;
}

export function nextQualitySetting(setting) {
  const k = QUALITY_SETTINGS.indexOf(setting);
  return QUALITY_SETTINGS[(k + 1) % QUALITY_SETTINGS.length];
}

export function validSetting(setting) {
  return QUALITY_SETTINGS.includes(setting) ? setting : "auto";
}

// Adds an item to a capped list, dropping the oldest when full.
export function pushCapped(list, item, max) {
  if (max <= 0) return list;
  while (list.length >= max) list.shift();
  list.push(item);
  return list;
}

// Screen-safe flashes: at most one every 1/3 s (never more than 3 per second).
export const FLASH_GAP = 0.34;
export function canFlash(now, lastAt) {
  return now - lastAt >= FLASH_GAP;
}
