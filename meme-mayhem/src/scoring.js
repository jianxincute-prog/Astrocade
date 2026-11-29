/**
 * Pure scoring, growth, crushability, fever, and joystick math for 3D Meme Rampage.
 */

import { MEMES } from './constants.js';

export function computeComboMultiplier(comboCount) {
  if (comboCount <= 1) return 1;
  return Math.min(6, 1 + Math.floor((comboCount - 1) * 0.4));
}

export function calculatePropPoints(basePoints, comboCount, isFever = false) {
  const mult = computeComboMultiplier(comboCount);
  const feverMult = isFever ? 2 : 1;
  return Math.round(basePoints * mult * feverMult);
}

export function canCrushProp(playerSize, propMinSize, isFever = false) {
  if (isFever) return true;
  return playerSize >= propMinSize;
}

export function computeNextSize(currentSize, growthAmount, growthMult = 1, maxSize = 4.2) {
  return Math.min(maxSize, currentSize + growthAmount * growthMult);
}

export function getSizeTierLabel(size) {
  if (size < 1.35) return 'SMOL';
  if (size < 1.9) return 'CHONK';
  if (size < 2.75) return 'GIANT';
  return 'TITAN';
}

export function getUnlockedMemeIds(bestScore) {
  return MEMES.filter((m) => bestScore >= m.unlockScore).map((m) => m.id);
}

export function getNewlyUnlockedMemes(prevBestScore, newBestScore) {
  return MEMES.filter(
    (m) => m.unlockScore > prevBestScore && m.unlockScore <= newBestScore
  );
}

/**
 * Normalizes a 2D joystick drag (dx, dy) with deadzone and max radius.
 */
export function normalizeJoystick(dx, dy, maxRadius = 85, deadzone = 8) {
  const dist = Math.hypot(dx, dy);
  if (dist < deadzone) return { x: 0, z: 0, mag: 0 };
  const clamped = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
  return {
    x: (dx / dist) * clamped,
    z: (dy / dist) * clamped,
    mag: clamped,
  };
}
