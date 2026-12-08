// Day / night cycle: a looping clock (phase 0..1, 0 = sunrise) sampled from a few hand-tuned keys.
// Pure data + interpolation so it can be tested without a renderer.

/** Light keys: sun = light direction (sun by day, moon by night), night = 0..1 (stars, lighthouse), lamps = 0..1. */
export const DAY_KEYS = [
  { at: 0.0, sun: [30, 8, 14], color: 0xffb27a, power: 0.85, top: 0x5c78b0, bottom: 0xf2b28a, fog: 0xd9b9a2, sky: 0xbfd0f0, hemi: 0.5, night: 0.15, lamps: 0.5 },
  { at: 0.12, sun: [26, 22, 18], color: 0xfff0dc, power: 1.3, top: 0x6fa8dc, bottom: 0xf6e6d0, fog: 0xe4e8e4, sky: 0xcfe4ff, hemi: 0.7, night: 0, lamps: 0 },
  { at: 0.3, sun: [-8, 40, 10], color: 0xffffff, power: 1.45, top: 0x3f86d6, bottom: 0xd9ecf7, fog: 0xdfe8ee, sky: 0xcfe4ff, hemi: 0.7, night: 0, lamps: 0 },
  { at: 0.45, sun: [-22, 30, 16], color: 0xffe2b8, power: 1.5, top: 0x4f8fd0, bottom: 0xf4dcb6, fog: 0xdfe3dc, sky: 0xcfe4ff, hemi: 0.65, night: 0, lamps: 0 },
  { at: 0.58, sun: [-30, 15, 8], color: 0xffc58a, power: 1.35, top: 0x5a7fc0, bottom: 0xf7c48e, fog: 0xe8d6c0, sky: 0xcfe4ff, hemi: 0.6, night: 0, lamps: 0.2 },
  { at: 0.68, sun: [-34, 7, 6], color: 0xff8a5a, power: 0.75, top: 0x3a4a80, bottom: 0xe08a6a, fog: 0xb08a80, sky: 0xa0a8d8, hemi: 0.48, night: 0.45, lamps: 1 },
  { at: 0.77, sun: [-12, 34, -14], color: 0xa9c0ff, power: 0.55, top: 0x0e1a36, bottom: 0x2a4470, fog: 0x22344f, sky: 0x7088c8, hemi: 0.42, night: 1, lamps: 1 },
  { at: 0.92, sun: [14, 34, -14], color: 0xa9c0ff, power: 0.55, top: 0x0e1a36, bottom: 0x2a4470, fog: 0x22344f, sky: 0x7088c8, hemi: 0.42, night: 1, lamps: 1 },
  { at: 1.0, sun: [30, 8, 14], color: 0xffb27a, power: 0.85, top: 0x5c78b0, bottom: 0xf2b28a, fog: 0xd9b9a2, sky: 0xbfd0f0, hemi: 0.5, night: 0.15, lamps: 0.5 },
];

/** Default phase when the cycle is frozen (dayLength 0): the warm golden hour the harbor was designed in. */
export const GOLDEN = 0.58;

const mixHex = (a, b, k) => {
  const ch = (h, s) => (h >> s) & 255;
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * k) << s;
  return out;
};

/** Interpolated light state at a phase (any number; wrapped into 0..1). */
export function sampleDay(phase) {
  const p = ((phase % 1) + 1) % 1;
  let i = 0;
  while (i < DAY_KEYS.length - 2 && DAY_KEYS[i + 1].at <= p) i++;
  const a = DAY_KEYS[i];
  const b = DAY_KEYS[i + 1];
  const raw = (p - a.at) / (b.at - a.at);
  const k = raw * raw * (3 - 2 * raw); // ease, so each look lingers a little
  const num = (n) => a[n] + (b[n] - a[n]) * k;
  return {
    phase: p,
    sun: a.sun.map((v, j) => v + (b.sun[j] - v) * k),
    color: mixHex(a.color, b.color, k),
    top: mixHex(a.top, b.top, k),
    bottom: mixHex(a.bottom, b.bottom, k),
    fog: mixHex(a.fog, b.fog, k),
    sky: mixHex(a.sky, b.sky, k),
    power: num('power'),
    hemi: num('hemi'),
    night: num('night'),
    lamps: num('lamps'),
  };
}
