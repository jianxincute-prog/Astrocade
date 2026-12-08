// Pure layout data: current house-scene scaffold, task specs, supply crates and colliders.
// Harbor Haven redesign mapping: +z is the main pier; -z is the outer pier; the former house footprint
// is reserved as the boat/cabin work area. The nautical task vocabulary is in src/i18n.js. Geometry is
// still legacy in this pass; world/model replacement is a later visual step. Units are metres.

export const HOUSE = { x0: -7, x1: 7, z0: -5.5, z1: 5.5, h: 3.2, t: 0.2 };
export const LOT = { x0: -13, x1: 13, z0: -19, z1: 19 };
export const GATE = { x0: -1.5, x1: 1.5 };
export const PORCH = { x0: -4, x1: 4, z0: 5.5, z1: 7.9, roofY: 3.0 };
export const DOOR = { w: 1.0, h: 2.2, y0: 0 };
export const WIN = { w: 1.6, h: 1.3, y0: 0.9 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Wall segments run along `axis` at constant `at`. `out` is the outside normal sign (0 = interior wall).
// Outer walls run half a wall thickness past the corner lines so corners close with no slit.
export const WALLS = [
  { id: 'F', axis: 'x', at: 5.5, from: -7.1, to: 7.1, out: 1, zone: 'depan',
    openings: [{ kind: 'door', c: 0, slot: 'door_front' }, { kind: 'window', c: -4 }, { kind: 'window', c: 4 }] },
  { id: 'B1', axis: 'x', at: -5.5, from: -7.1, to: 0, out: -1, zone: 'belakang',
    openings: [{ kind: 'door', c: -4.5, slot: 'door_back' }, { kind: 'window', c: -1.8 }] },
  { id: 'B2', axis: 'x', at: -5.5, from: 0, to: 7.1, out: -1, zone: 'belakang', openings: [{ kind: 'window', c: 3.5 }] },
  { id: 'L1', axis: 'z', at: -7, from: -5.6, to: 0, out: -1, zone: 'belakang', openings: [{ kind: 'window', c: -2.75 }] },
  { id: 'L2', axis: 'z', at: -7, from: 0, to: 5.6, out: -1, zone: 'depan', openings: [{ kind: 'window', c: 2.75 }] },
  { id: 'R1', axis: 'z', at: 7, from: -5.6, to: 0, out: 1, zone: 'belakang', openings: [{ kind: 'window', c: -2.75 }] },
  { id: 'R2', axis: 'z', at: 7, from: 0, to: 5.6, out: 1, zone: 'depan', openings: [{ kind: 'window', c: 2.75 }] },
  { id: 'M1', axis: 'x', at: 0, from: -7, to: 0, out: 0, zone: 'dalam', openings: [{ kind: 'door', c: -3.5, slot: 'door_kitchen' }] },
  { id: 'M2', axis: 'x', at: 0, from: 0, to: 7, out: 0, zone: 'dalam', openings: [{ kind: 'door', c: 3.5, slot: 'door_bed' }] },
  { id: 'D', axis: 'z', at: 0, from: -5.5, to: 0, out: 0, zone: 'dalam', openings: [] },
];

export const openingSize = (o) => (o.kind === 'door' ? DOOR : WIN);

/** World position of a point `along` the wall axis at height y, offset `n` along the wall normal. */
export function wallPoint(w, along, y, n = 0) {
  return w.axis === 'x' ? [along, y, w.at + n] : [w.at + n, y, along];
}

// Floor/ceiling sections: [x0,x1,z0,z1]
export const ROOM_SECTIONS = [
  [-7, -3.5, 0, 5.5], [-3.5, 0, 0, 5.5], [0, 3.5, 0, 5.5], [3.5, 7, 0, 5.5],
  [-7, -3.5, -5.5, 0], [-3.5, 0, -5.5, 0], [0, 3.5, -5.5, 0], [3.5, 7, -5.5, 0],
];
const BROKEN_FLOORS = [0, 2, 3, 5, 6];
const BROKEN_CEILINGS = [1, 2, 4, 6, 7];

// Living room: TV on the wall between the two inner doors, sofa facing it, armchair to the side,
// all clear of the inner doors' swing (x ≈ ±2.7..4.3, z < 1.3) and of the windows.
export const FURNITURE = [
  { v: 'sofa', pos: [0, 0.03, 3.55], rot: Math.PI },
  { v: 'coffee', pos: [0, 0.03, 2.2], rot: 0 },
  { v: 'tv', pos: [0, 0.03, 0.38], rot: 0 },
  { v: 'armchair', pos: [-2.5, 0.03, 2.3], rot: Math.PI / 2 },
  { v: 'counter', pos: [-6.45, 0.03, -2.6], rot: Math.PI / 2 },
  { v: 'dining', pos: [-2.4, 0.03, -3.0], rot: 0 },
  { v: 'bed', pos: [4.6, 0.03, -3.6], rot: 0 },
  { v: 'wardrobe', pos: [0.45, 0.03, -3.8], rot: Math.PI / 2 },
];

export const DECOR = [
  { v: 'planter', pos: [-2.2, 0.08, 7.2], zone: 'depan' }, // on the porch deck
  { v: 'planter', pos: [2.2, 0.08, 7.2], zone: 'depan' },
  { v: 'lamp', pos: [-2.1, 0, 18.2], zone: 'depan' },
  { v: 'lamp', pos: [2.1, 0, 18.2], zone: 'depan' },
  { v: 'mailbox', pos: [3.4, 0, 18.4], zone: 'depan' },
  { v: 'bench', pos: [0, 0, -16.9], zone: 'belakang', rot: 0 }, // behind the dry-docked boat, facing it
];

export const POSTS = [[-3.75, 7.65], [3.75, 7.65]];

export const GRASS = [
  [-9, 11], [-5, 11], [5, 11], [9, 11], [-9, 15.5], [-5, 15.5], [5, 15.5], [9, 15.5],
  [-8.5, -9.5], [8.5, -9.5], [-8.5, -15], [8.5, -15],
];

/** The restorable boat hauled out on a cradle on the outer pier (hull runs along x). */
export const DRYDOCK = { x: 0, z: -12.3, L: 6.6, W: 2.5, H: 1.45, keelY: 0.6 };
export const inDrydock = (x, z, pad = 0) =>
  Math.abs(x - DRYDOCK.x) < DRYDOCK.L / 2 + 0.3 + pad && Math.abs(z - DRYDOCK.z) < DRYDOCK.W / 2 + 0.3 + pad;
/** Both sides of the boat's hull are jobs: scrub off algae, scrape old paint, repaint. */
export const hullSides = () => [1, -1].map((side) => ({ id: `hull_${side > 0 ? 'p' : 'n'}`, kind: 'hull', zone: 'belakang', side }));
export const GRASS_SIZE = [3.4, 3.6];

// Default supply crate positions (overridable from gameConfig.crates), ≥1.3 m apart so labels never overlap.
export const CRATES = {
  out_fence: { part: 'fence', pos: [-12.0, 7.6] },
  out_post: { part: 'post', pos: [-10.5, 7.6] },
  out_window: { part: 'window', pos: [-9.0, 7.6] },
  out_door: { part: 'door', pos: [-7.5, 7.6] },
  out_decor: { part: 'decor', pos: [-12.0, 9.6] },
  back_fence: { part: 'fence', pos: [11, -6.8] },
  back_decor: { part: 'decor', pos: [11, -8.7] },
  in_floor: { part: 'floor', pos: [6.3, 4.9] },
  in_ceiling: { part: 'ceiling', pos: [6.3, 3.55] },
  in_furniture: { part: 'furniture', pos: [6.3, 2.05] },
  in_window: { part: 'window', pos: [6.3, 0.7] },
  in_door: { part: 'door', pos: [-1.0, -0.8] },
};

/** Fence panels around the lot: { id, a:[x,z], b:[x,z], zone, broken } */
export function fencePanels() {
  const runs = [
    { name: 'fl', a: [LOT.x0, LOT.z1], b: [GATE.x0, LOT.z1], n: 3 },
    { name: 'fr', a: [GATE.x1, LOT.z1], b: [LOT.x1, LOT.z1], n: 3 },
    { name: 'l', a: [LOT.x0, LOT.z0], b: [LOT.x0, LOT.z1], n: 10 },
    { name: 'r', a: [LOT.x1, LOT.z0], b: [LOT.x1, LOT.z1], n: 10 },
    { name: 'b', a: [LOT.x0, LOT.z0], b: [LOT.x1, LOT.z0], n: 7 },
  ];
  const broken = { fl: [0, 2], fr: [0, 1], l: [2, 5, 8], r: [1, 4, 7], b: [1, 3, 5] };
  const out = [];
  for (const r of runs) {
    for (let i = 0; i < r.n; i++) {
      const t0 = i / r.n;
      const t1 = (i + 1) / r.n;
      const a = [r.a[0] + (r.b[0] - r.a[0]) * t0, r.a[1] + (r.b[1] - r.a[1]) * t0];
      const b = [r.a[0] + (r.b[0] - r.a[0]) * t1, r.a[1] + (r.b[1] - r.a[1]) * t1];
      const zmid = (a[1] + b[1]) / 2;
      out.push({ id: `fence_${r.name}${i}`, a, b, zone: zmid > 0 ? 'depan' : 'belakang', broken: broken[r.name].includes(i) });
    }
  }
  return out;
}

function inGrass(x, z, pad = 0.3) {
  return GRASS.some(([gx, gz]) => Math.abs(x - gx) < GRASS_SIZE[0] / 2 + pad && Math.abs(z - gz) < GRASS_SIZE[1] / 2 + pad);
}

export const TRASH_VARIANTS = ['bag', 'litter', 'box', 'tire', 'leaves', 'leaves', 'litter', 'bag', 'leaves'];

/** Build every task spec of the house. Deterministic. */
/** Every replaceable work slot (broken or not); currently legacy slots mapped to nautical jobs in the HUD. */
export function partSlots() {
  const out = [];
  for (const w of WALLS) {
    w.openings.forEach((o, i) => {
      const zone = w.out ? w.zone : 'dalam';
      if (o.kind === 'window') out.push({ id: `win_${w.id}_${i}`, kind: 'part', part: 'window', zone, wall: w.id, c: o.c });
      else out.push({ id: o.slot, kind: 'part', part: 'door', zone, wall: w.id, c: o.c });
    });
  }
  for (const f of fencePanels()) out.push({ id: f.id, kind: 'part', part: 'fence', zone: f.zone, a: f.a, b: f.b, broken1: f.broken });
  POSTS.forEach((p, i) => out.push({ id: `post_${i}`, kind: 'part', part: 'post', zone: 'depan', pos: [p[0], 0, p[1]] }));
  DECOR.forEach((d, i) => out.push({ id: `decor_${i}`, kind: 'part', part: 'decor', zone: d.zone, v: d.v, pos: d.pos, rot: d.rot || 0 }));
  FURNITURE.forEach((f) => out.push({ id: `furn_${f.v}`, kind: 'part', part: 'furniture', zone: 'dalam', v: f.v, pos: f.pos, rot: f.rot }));
  ROOM_SECTIONS.forEach((r, i) => out.push({ id: `floor_${i}`, kind: 'part', part: 'floor', zone: 'dalam', rect: r, sec: i }));
  ROOM_SECTIONS.forEach((r, i) => out.push({ id: `ceil_${i}`, kind: 'part', part: 'ceiling', zone: 'dalam', rect: r, sec: i }));
  return out;
}

export function wallSides() {
  const out = [];
  for (const w of WALLS) {
    const sides = w.out ? [[w.out, w.zone], [-w.out, 'dalam']] : [[1, 'dalam'], [-1, 'dalam']];
    for (const [sign, zone] of sides) out.push({ id: `wall_${w.id}_${sign > 0 ? 'p' : 'n'}`, kind: 'wall', zone, wall: w.id, side: sign });
  }
  return out;
}

/**
 * Look and feel of the n-th property. House 1 is the hand-made original; later houses get their own
 * colours, light, neighbourhood and damage so the stream of properties never feels like a repeat.
 */
export function houseVariant(n = 1) {
  if (n <= 1) return { n: 1, seed: 7, roof: 0x8a3a2a, wall: '#e8f1f2', time: 'golden', env: 3 };
  const seed = 1000 + n * 7919;
  const R = rng(seed + 1);
  const pick = (a) => a[Math.floor(R() * a.length)];
  return {
    n, seed, env: 3 + n * 101,
    roof: pick([0x8a3a2a, 0x2f5d73, 0x46525e, 0x6e4632, 0x2f6b5c]),
    wall: pick(['#e8f1f2', '#f3e6c8', '#cfe3ea', '#f1d9c6', '#d9ead7', '#fbf3df']),
    time: pick(['morning', 'noon', 'afternoon', 'golden']),
  };
}

/** Build every task spec of the n-th house. Deterministic per seed. */
export function buildTaskSpecs(seed = 7, n = 1) {
  const R = rng(seed);
  const S = rng(seed * 3 + 5); // damage selection, kept apart from placement randomness
  const first = n <= 1;
  const d = Math.min(0.9, 0.55 + n * 0.03); // later houses tend to need a bit more work
  const choose = (list, p, min) => {
    if (first) return list;
    const picked = list.filter(() => S() < p);
    for (const x of list) if (picked.length < Math.min(min, list.length) && !picked.includes(x)) picked.push(x);
    return picked;
  };
  const specs = [];

  specs.push(...choose(wallSides(), d, 8));
  specs.push(...hullSides());
  const slots = partSlots();
  const of = (part) => slots.filter((x) => x.part === part);
  specs.push(...choose(of('window'), d, 3));
  specs.push(...choose(of('door'), d, 1));
  specs.push(...(first ? of('fence').filter((f) => f.broken1) : choose(of('fence'), 0.28 + S() * 0.15, 5)));
  specs.push(...choose(of('post'), 0.7, 1));
  specs.push(...choose(of('decor'), 0.75, 2));
  specs.push(...choose(of('furniture'), d, 3));
  const floors = first ? of('floor').filter((x) => BROKEN_FLOORS.includes(x.sec)) : choose(of('floor'), 0.6, 3);
  const ceils = first ? of('ceiling').filter((x) => BROKEN_CEILINGS.includes(x.sec)) : choose(of('ceiling'), 0.6, 3);
  specs.push(...floors, ...ceils);
  const brokenFloors = floors.map((x) => x.sec);
  for (const x of specs) { delete x.broken1; delete x.sec; }

  const grass = GRASS.map(([x, z], i) => ({ id: `grass_${i}`, kind: 'grass', zone: z > 0 ? 'depan' : 'belakang', pos: [x, 0, z] }));
  specs.push(...choose(grass, 0.72, 6));

  // stains on the intact floor sections and on the porch / path
  const cleanFloors = ROOM_SECTIONS.map((r, i) => i).filter((i) => !brokenFloors.includes(i));
  let si = 0;
  for (const s of cleanFloors) {
    const [x0, x1, z0, z1] = ROOM_SECTIONS[s];
    for (let k = 0; k < 2; k++) {
      specs.push({ id: `stain_${si++}`, kind: 'stain', zone: 'dalam',
        pos: [x0 + 0.8 + R() * (x1 - x0 - 1.6), 0.045, z0 + 0.8 + R() * (z1 - z0 - 1.6)], size: 0.9 + R() * 0.6, rot: R() * 6.28 });
    }
  }
  for (const [x, z] of [[-2.8, 6.6], [1.2, 6.9], [3, 6.3], [0.2, 11], [-0.3, 15]]) {
    specs.push({ id: `stain_${si++}`, kind: 'stain', zone: 'depan', pos: [x, z < 8 ? 0.095 : 0.035, z], size: 0.9 + R() * 0.5, rot: R() * 6.28 });
  }

  // trash scattered across yards and rooms, never inside tall grass or walls
  let ti = 0;
  const place = (n, zone, x0, x1, z0, z1, y = 0) => {
    let guard = 0;
    for (let k = 0; k < n && guard < 500; guard++) {
      const x = x0 + R() * (x1 - x0);
      const z = z0 + R() * (z1 - z0);
      if (zone !== 'dalam' && inGrass(x, z)) continue;
      if (inDrydock(x, z, 0.4)) continue;
      if (zone === 'dalam' && (Math.abs(x) < 0.5 || Math.abs(z) < 0.5)) continue;
      let v = TRASH_VARIANTS[Math.floor(R() * TRASH_VARIANTS.length)];
      if (zone === 'dalam' && (v === 'tire' || v === 'leaves')) v = 'litter';
      specs.push({ id: `trash_${ti++}`, kind: 'trash', zone, v, pos: [x, y, z], rot: R() * 6.28, value: 5 + Math.floor(R() * 4) * 5 });
      k++;
    }
  };
  const count = (base) => (first ? base : base - 2 + Math.floor(S() * 5));
  place(count(10), 'depan', -12, 12, 8.6, 18.2);
  place(count(8), 'belakang', -12, 12, -18.2, -6.4);
  place(count(8), 'dalam', -6.4, 6.4, -4.9, 4.9, 0.04);
  return specs;
}

/** Static colliders: wall pieces (doors left open) and porch posts. */
export function buildColliders() {
  const boxes = [];
  const t = HOUSE.t / 2 + 0.02;
  for (const w of WALLS) {
    const doors = w.openings.filter((o) => o.kind === 'door').map((o) => [o.c - DOOR.w / 2, o.c + DOOR.w / 2]);
    let cur = w.from;
    const pieces = [];
    for (const [d0, d1] of doors.sort((a, b) => a[0] - b[0])) {
      pieces.push([cur, d0]);
      cur = d1;
    }
    pieces.push([cur, w.to]);
    for (const [a, b] of pieces) {
      if (b - a < 0.01) continue;
      if (w.axis === 'x') boxes.push({ x0: a, x1: b, z0: w.at - t, z1: w.at + t });
      else boxes.push({ x0: w.at - t, x1: w.at + t, z0: a, z1: b });
    }
  }
  boxes.push({ x0: DRYDOCK.x - DRYDOCK.L / 2 - 0.1, x1: DRYDOCK.x + DRYDOCK.L / 2 + 0.1, z0: DRYDOCK.z - DRYDOCK.W / 2 - 0.1, z1: DRYDOCK.z + DRYDOCK.W / 2 + 0.1 });
  for (const [x, z] of POSTS) boxes.push({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15 });
  return boxes;
}

export const PLAYER_START = { x: 0, z: 16.5, yaw: 0 };

/** Harbor work zone: center footprint = boat cabin, +z = main pier, -z = outer pier. */
export function zoneAt(x, z) {
  if (x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1) return 'dalam';
  return z >= 0 ? 'depan' : 'belakang';
}
