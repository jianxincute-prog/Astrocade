/**
 * Pure physics & scoring math helpers for Sky Wheels 3D.
 * Zero browser/DOM/lib dependencies.
 */

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Computes target forward speed given baseSpeed, maxSpeed, distance, and boost state.
 */
export function computeTargetSpeed({
  baseSpeed = 14,
  maxSpeed = 26,
  distance = 0,
  isBoosting = false,
  speedPadTimer = 0,
}) {
  const progress = Math.min(1, Math.max(0, distance / 900));
  let speed = lerp(baseSpeed, maxSpeed, progress);
  if (isBoosting) speed *= 1.32;
  if (speedPadTimer > 0) speed *= 1.42;
  return speed;
}

/**
 * Computes steering lateral velocity and visual lean angle.
 */
export function computeSteering({
  steerInput = 0,
  lateralSpeed = 9.5,
  currentTilt = 0,
  dt = 0.016,
}) {
  const clampedInput = clamp(steerInput, -1, 1);
  const vx = clampedInput * lateralSpeed;
  const targetTilt = -clampedInput * 0.34;
  const nextTilt = lerp(currentTilt, targetTilt, Math.min(1, dt * 10));
  return { vx, tilt: nextTilt };
}

/**
 * Computes total score from distance traveled, coins collected, and air-time bonus.
 */
export function computeScore({ distance = 0, coins = 0, airBonus = 0 }) {
  return Math.max(0, Math.floor(distance) + coins * 15 + Math.floor(airBonus));
}

/**
 * Evaluates whether a point (px, pz) is supported by a segment at time t.
 * Returns { supported: boolean, surfaceY: number, currentSegX: number }.
 */
export function evaluateSegmentSupport(seg, px, pz, timeSec = 0) {
  const halfL = seg.length * 0.5;
  const halfW = seg.width * 0.5;
  const currentSegX =
    seg.movingAmp > 0
      ? seg.x + Math.sin(timeSec * seg.movingSpeed + seg.phase) * seg.movingAmp
      : seg.x;

  const dz = Math.abs(pz - seg.z);
  const dx = Math.abs(px - currentSegX);

  if (dz <= halfL + 0.35 && dx <= halfW + 0.25) {
    let surfaceY = seg.y;
    if (seg.rampAngle > 0) {
      const localProgress = clamp((seg.z + halfL - pz) / seg.length, 0, 1);
      surfaceY += localProgress * Math.sin(seg.rampAngle) * seg.length * 0.45;
    }
    return { supported: true, surfaceY, currentSegX };
  }
  return { supported: false, surfaceY: -999, currentSegX };
}

/**
 * Sideways wind speed (units/s, signed) a segment applies at depth pz, or 0 outside its gust zone.
 */
export function windPushAt(seg, pz) {
  const w = seg && seg.wind;
  if (!w) return 0;
  return pz <= w.zFrom && pz >= w.zTo ? w.dir * w.strength : 0;
}
