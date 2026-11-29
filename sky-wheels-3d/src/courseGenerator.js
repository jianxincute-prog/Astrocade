/**
 * Pure procedural course generator for Sky Wheels 3D.
 * Generates endless, randomized, guaranteed-passable floating plank segments.
 * Zero browser/DOM/lib dependencies so it can be unit-tested directly.
 */

export const WHEELCHAIR_WIDTH = 1.35;
export const MIN_CLEAR_LANE = WHEELCHAIR_WIDTH * 1.65; // ~2.23 units clear passage

export const SEGMENT_TYPES = [
  'straight',
  'narrow',
  'ramp_gap',
  'zigzag',
  'obstacle_cone',
  'obstacle_spinner',
  'moving_plank',
  'speed_pad',
];

/**
 * Deterministic-friendly PRNG helper (Mulberry32) if seed provided, else Math.random.
 */
export function createRng(seed) {
  if (typeof seed !== 'number') {
    return () => Math.random();
  }
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes difficulty factor 0..1 based on distance traveled.
 */
export function getDifficulty(distance) {
  return Math.min(1, Math.max(0, distance / 900));
}

/**
 * Maximum safe horizontal gap given current speed, jump velocity, and gravity.
 */
export function getMaxSafeGap(speed, jumpVel = 12.5, gravity = 26) {
  const airTime = (2 * jumpVel) / Math.max(10, gravity);
  return Math.max(3.2, Math.min(9.5, speed * airTime * 0.62));
}

/**
 * Generates the next course segment starting at zStart (moving toward -Z) and xCursor.
 * Returns { segment, nextZ, nextX }.
 */
export function generateNextSegment({
  index,
  zStart,
  xCursor,
  baseWidth = 5.2,
  baseSpeed = 14,
  gravity = 26,
  obstacleDensity = 0.65,
  rng = Math.random,
}) {
  const dist = Math.abs(zStart);
  const diff = getDifficulty(dist);
  const effectiveSpeed = baseSpeed + diff * 10;

  let type = 'straight';
  if (index >= 2) {
    const roll = rng();
    const obsScale = Math.max(0.1, Math.min(1, obstacleDensity));
    if (roll < 0.14) type = 'straight';
    else if (roll < 0.28) type = 'narrow';
    else if (roll < 0.44) type = 'ramp_gap';
    else if (roll < 0.56) type = 'zigzag';
    else if (roll < 0.56 + 0.16 * obsScale) type = 'obstacle_cone';
    else if (roll < 0.56 + 0.30 * obsScale) type = 'obstacle_spinner';
    else if (roll < 0.90) type = 'moving_plank';
    else type = 'speed_pad';
  }

  const minWidth = Math.max(2.6, baseWidth * 0.54);
  const normalWidth = Math.max(3.4, baseWidth * (1 - diff * 0.18));

  let length = 18 + rng() * 8;
  let width = normalWidth;
  let xOffset = 0;
  let gapAfter = 0;
  let rampAngle = 0;
  let movingAmp = 0;
  let movingSpeed = 0;
  const obstacles = [];
  const coins = [];
  let hasSpeedPad = false;

  switch (type) {
    case 'straight': {
      length = 18 + rng() * 6;
      break;
    }
    case 'narrow': {
      length = 14 + rng() * 6;
      width = Math.max(minWidth, normalWidth * 0.62);
      break;
    }
    case 'ramp_gap': {
      length = 14;
      rampAngle = 0.22;
      const maxGap = getMaxSafeGap(effectiveSpeed, 13.5, gravity);
      gapAfter = Math.min(maxGap, 4.2 + diff * 3.5 + rng() * 1.5);
      for (let i = 0; i < 3; i++) {
        coins.push({
          x: xCursor,
          y: 2.0 + Math.sin(((i + 1) / 4) * Math.PI) * 2.1,
          z: zStart - length - (gapAfter * (i + 1)) / 4,
        });
      }
      break;
    }
    case 'zigzag': {
      length = 13 + rng() * 4;
      width = Math.max(3.2, normalWidth * 0.85);
      const dir = index % 2 === 0 ? 1 : -1;
      xOffset = dir * Math.min(2.3, width * 0.55);
      gapAfter = 1.6 + rng() * 1.2;
      break;
    }
    case 'obstacle_cone': {
      length = 20 + rng() * 6;
      const numObs = diff > 0.5 ? 2 : 1;
      for (let i = 0; i < numObs; i++) {
        const oz = zStart - 6 - i * 8;
        const side = rng() < 0.5 ? -1 : 1;
        const maxObsHalfW = Math.max(0.45, (width - MIN_CLEAR_LANE) * 0.45);
        const obsKind = rng() < 0.4 ? 'duck' : rng() < 0.7 ? 'cone' : 'barrel';
        const ox = xCursor + side * Math.max(0.7, width * 0.5 - maxObsHalfW - 0.35);
        obstacles.push({
          kind: obsKind,
          x: ox,
          z: oz,
          radius: obsKind === 'duck' ? 0.75 : 0.6,
          height: obsKind === 'duck' ? 1.35 : 1.2,
        });
        coins.push({
          x: xCursor - side * (width * 0.25),
          y: 1.1,
          z: oz,
        });
      }
      break;
    }
    case 'obstacle_spinner': {
      length = 20;
      obstacles.push({
        kind: 'spinner',
        x: xCursor,
        z: zStart - length * 0.5,
        armLength: Math.min(width * 0.85, 3.6),
        speed: (1.5 + diff * 1.4) * (rng() < 0.5 ? 1 : -1),
        height: 0.75,
      });
      coins.push({
        x: xCursor,
        y: 2.3,
        z: zStart - length * 0.5,
      });
      break;
    }
    case 'moving_plank': {
      length = 15;
      width = Math.max(3.4, normalWidth * 0.85);
      movingAmp = 1.4 + diff * 0.9;
      movingSpeed = 1.3 + diff * 0.8;
      break;
    }
    case 'speed_pad': {
      length = 20;
      hasSpeedPad = true;
      for (let i = 0; i < 3; i++) {
        coins.push({
          x: xCursor,
          y: 1.1,
          z: zStart - 6 - i * 3.5,
        });
      }
      break;
    }
  }

  if (coins.length === 0 && index >= 1 && rng() < 0.65) {
    const laneX = xCursor + xOffset + (rng() - 0.5) * (width * 0.45);
    coins.push({ x: laneX, y: 1.1, z: zStart - length * 0.4 });
    coins.push({ x: laneX, y: 1.1, z: zStart - length * 0.65 });
  }

  const nextX = clamp(xCursor + xOffset, -6.5, 6.5);
  const centerX = xCursor + xOffset * 0.5;
  const centerZ = zStart - length * 0.5;

  const segment = {
    index,
    type,
    x: centerX,
    y: 0,
    z: centerZ,
    width,
    length,
    thickness: 0.6,
    rampAngle,
    gapAfter,
    movingAmp,
    movingSpeed,
    phase: rng() * Math.PI * 2,
    hasSpeedPad,
    obstacles,
    coins,
  };

  return {
    segment,
    nextZ: zStart - length - gapAfter,
    nextX,
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
