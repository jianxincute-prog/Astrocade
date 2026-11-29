/**
 * Premium 3D humanoid meme characters: real meme FACE (thick 3D "sticker" head that always
 * turns toward the camera) on a detailed articulated humanoid body.
 *
 * - Body: tapered torso, pelvis, belt, neck, shoulders, 2-segment arms (elbows), 2-segment legs
 *   (knees + ankles), gloves/thumbs, sneakers with soles, per-hero outfit + accessories + tail.
 * - Animation: phase-driven cycles (idle breathe, run, dash sprint, panic flail) blended smoothly,
 *   so the gait never "pops" when speed changes. Heel-strike / toe-off, knee flexion only in the
 *   swing phase, counter-rotating torso/pelvis, 2x-frequency body bob, head counter-lean.
 * - Quality: LOD tiers (low / mid / high) for PC + mobile. NPCs are lighter than the player.
 *
 * Coordinate convention: character faces +Z, origin at the feet (y = 0), height ~2.3 units.
 * On a limb hanging along -Y, NEGATIVE rotation.x swings it forward (+Z); positive swings back.
 */

const THREE = window.THREE;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/* ------------------------------------------------------------------ */
/* Quality / LOD                                                       */
/* ------------------------------------------------------------------ */

let quality = detectQuality();

function detectQuality() {
  try {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const touch = !!(window.lib && window.lib.shouldUseTouchControls && window.lib.shouldUseTouchControls());
    const score = cores + mem - (touch ? 2 : 0);
    return score <= 7 ? 'low' : score <= 12 ? 'mid' : 'high';
  } catch (e) {
    return 'mid';
  }
}

/** Force a tier: 'low' | 'mid' | 'high'. Call before building characters. */
export function setCharacterQuality(q) {
  if (q === 'low' || q === 'mid' || q === 'high') quality = q;
}

export function getCharacterQuality() {
  return quality;
}

let camRef = null;
/** The head sticker always turns to face this camera. */
export function setCharacterCamera(camera) {
  camRef = camera || null;
}

/* ------------------------------------------------------------------ */
/* Shared geometry / material caches (big win for many NPCs)           */
/* ------------------------------------------------------------------ */

const geoCache = new Map();
const matCache = new Map();

function G(key, make) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function M(color, rough = 0.55, metal = 0.05) {
  const key = `${color}|${rough}|${metal}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    matCache.set(key, m);
  }
  return m;
}

const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x160f2a, side: THREE.BackSide });
const OUTLINE_WORLD = 0.04; // outline thickness in world units

function segs() {
  return quality === 'low' ? [4, 8] : quality === 'mid' ? [5, 10] : [7, 14];
}

const capsule = (r, len) => {
  const [c, rad] = segs();
  return G(`cap|${r}|${len}|${c}`, () => new THREE.CapsuleGeometry(r, len, c, rad));
};
const sphere = (r) => {
  const [c, rad] = segs();
  return G(`sph|${r}|${rad}`, () => new THREE.SphereGeometry(r, rad, Math.max(4, c + 2)));
};
const box = (x, y, z) => G(`box|${x}|${y}|${z}`, () => new THREE.BoxGeometry(x, y, z));
const cyl = (rt, rb, h) => {
  const rad = segs()[1];
  return G(`cyl|${rt}|${rb}|${h}|${rad}`, () => new THREE.CylinderGeometry(rt, rb, h, rad));
};
const ringXZ = (r, tube) => {
  const rad = segs()[1];
  return G(`ring|${r}|${tube}|${rad}`, () => {
    const g = new THREE.TorusGeometry(r, tube, 6, Math.max(12, rad * 2));
    g.rotateX(Math.PI / 2);
    return g;
  });
};

/**
 * One solid body part. `rad` ≈ smallest radius of the part: it sets the outline thickness so the
 * toon outline looks equally thick on a fat torso and a thin finger.
 */
function solid(geo, mat, ctx, rad, castShadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  if (ctx.outline) {
    const o = new THREE.Mesh(geo, OUTLINE_MAT);
    o.scale.setScalar(1 + Math.min(0.9, OUTLINE_WORLD / Math.max(0.04, rad)));
    m.add(o);
  }
  return m;
}

function place(mesh, x, y, z) {
  mesh.position.set(x, y, z);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Meme FACE: crop the real meme art into a sticker head texture       */
/* ------------------------------------------------------------------ */

// Natural size of each meme asset + the crop that isolates the FACE (fractions of the image).
const HEADS = {
  doge: { asset: 'meme_doge', nat: [974, 1018], crop: [0, 0, 1, 1], height: 1.02, blob: false, fallback: '#f4a261' },
  frog: { asset: 'meme_frog', nat: [953, 994], crop: [0.02, 0, 0.98, 0.68], height: 0.86, blob: true, fallback: '#40c057' },
  cat: { asset: 'meme_cat', nat: [994, 980], crop: [0.04, 0, 0.96, 0.64], height: 0.86, blob: true, fallback: '#ff8c42' },
  banana: { asset: 'meme_banana', nat: [845, 996], crop: [0.26, 0, 0.8, 0.7], height: 1.1, blob: true, fallback: '#ffe600' },
  moai: { asset: 'meme_moai', nat: [748, 1018], crop: [0, 0, 1, 1], height: 1.16, blob: false, boost: 1.45, fallback: '#7d8597' },
};

function headAspect(cfg) {
  const [x0, y0, x1, y1] = cfg.crop;
  return ((x1 - x0) * cfg.nat[0]) / ((y1 - y0) * cfg.nat[1]);
}

const headTexCache = new Map();

function getHeadTexture(id) {
  const key = `${id}|${quality}`;
  if (headTexCache.has(key)) return headTexCache.get(key);
  const cfg = HEADS[id] || HEADS.doge;
  const ph = quality === 'low' ? 192 : quality === 'mid' ? 256 : 320;
  const pw = Math.round(ph * headAspect(cfg));
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d');

  // Placeholder (shown for a frame or two while the real art streams in)
  ctx.fillStyle = cfg.fallback;
  ctx.beginPath();
  ctx.ellipse(pw / 2, ph / 2, pw * 0.45, ph * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 2;
  headTexCache.set(key, tex);

  try {
    const asset = window.lib && window.lib.getAsset && window.lib.getAsset(cfg.asset);
    if (asset && asset.url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, pw, ph);
        const [x0, y0, x1, y1] = cfg.crop;
        const sx = x0 * img.naturalWidth;
        const sy = y0 * img.naturalHeight;
        const sw = (x1 - x0) * img.naturalWidth;
        const sh = (y1 - y0) * img.naturalHeight;
        if (cfg.blob) {
          // Rect on top, half-ellipse chin at the bottom => reads as a deliberate sticker cut
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(pw, 0);
          ctx.lineTo(pw, ph * 0.5);
          ctx.ellipse(pw / 2, ph * 0.5, pw / 2, ph * 0.5, 0, 0, Math.PI, false);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);
          ctx.restore();
          // Thin dark rim along the cut edge (reads as a deliberate sticker cut)
          const lw = pw * 0.02;
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#1b1230';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(pw / 2, ph * 0.5, pw / 2 - lw * 0.5, ph * 0.5 - lw * 0.5, 0, 0.02, Math.PI - 0.02, false);
          ctx.stroke();
        } else {
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);
        }
        tex.needsUpdate = true;
      };
      img.src = asset.url;
    }
  } catch (e) {
    /* keep placeholder */
  }
  return tex;
}

/** Thick 3D sticker head: crisp unlit face + dark extruded layers behind it (drop-extrusion). */
function buildMemeFaceHead(id, ctx) {
  const cfg = HEADS[id] || HEADS.doge;
  const h = cfg.height;
  const w = h * headAspect(cfg);
  const tex = getHeadTexture(id);
  const geo = G(`head|${id}`, () => new THREE.PlaneGeometry(w, h));
  const group = new THREE.Group();

  const front = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, color: cfg.boost ? new THREE.Color(cfg.boost, cfg.boost, cfg.boost) : 0xffffff })
  );
  front.renderOrder = 2;
  group.add(front);

  const layers = ctx.lod >= 2 ? (quality === 'high' ? 5 : 3) : ctx.lod === 1 ? 2 : 1;
  const sideMat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, color: 0x2d2248 });
  for (let i = 1; i <= layers; i++) {
    const l = new THREE.Mesh(geo, sideMat);
    l.position.set(0.011 * i, -0.011 * i, -0.022 * i);
    group.add(l);
  }
  group.userData.height = h;
  group.userData.width = w;
  return group;
}

/* ------------------------------------------------------------------ */
/* Outfits                                                             */
/* ------------------------------------------------------------------ */

const SPECS = {
  doge: {
    w: 1.0, skin: 0xf4c58a, suit: 0xffb703, suit2: 0xfff1d0, pants: 0x3a86ff, shoe: 0xffffff, sole: 0xe63946,
    glove: 0xfff1d0, style: { A: 1.0, B: 1.0, bob: 1.0, roll: 0.05, twist: 1.0, squash: 0.5 },
  },
  frog: {
    w: 0.95, skin: 0x40c057, suit: 0x2fb04a, suit2: 0xf4f9a8, pants: 0x1d3557, shoe: 0xef233c, sole: 0xffffff,
    glove: 0x40c057, style: { A: 0.95, B: 0.9, bob: 1.7, roll: 0.03, twist: 0.8, squash: 1.6 },
  },
  cat: {
    w: 1.28, skin: 0xff8c42, suit: 0xec7a24, suit2: 0xffe5cc, pants: 0x3b3d56, shoe: 0xffffff, sole: 0xffbe0b,
    glove: 0xffe5cc, style: { A: 0.85, B: 0.8, bob: 0.9, roll: 0.11, twist: 0.8, squash: 1.0 },
  },
  banana: {
    w: 0.88, skin: 0xffe600, suit: 0xffe600, suit2: 0xff006e, pants: 0x3a86ff, shoe: 0xff006e, sole: 0xffffff,
    glove: 0xffe600, style: { A: 1.1, B: 1.1, bob: 1.1, roll: 0.13, twist: 1.2, squash: 0.9 },
  },
  moai: {
    w: 1.25, skin: 0x8a93a6, suit: 0x14142b, suit2: 0xffffff, pants: 0x1f1f3d, shoe: 0x0a0a10, sole: 0x7d8597,
    glove: 0x8a93a6, style: { A: 0.72, B: 0.6, bob: 1.15, roll: 0.05, twist: 0.5, squash: 0.4 },
  },
};

const HIP_Y = 0.83;
const BODY_SCALE = 0.88;

function buildLeg(side, spec, ctx, hips) {
  const w = spec.w;
  const hip = new THREE.Group();
  hip.position.set(side * 0.15 * Math.min(1.15, w), -0.02, 0);
  const thigh = solid(capsule(0.115, 0.15), M(spec.pants, 0.7), ctx, 0.115, ctx.castAll);
  thigh.position.y = -0.19;
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.38;
  const shin = solid(capsule(0.1, 0.14), M(spec.pants, 0.7), ctx, 0.1, ctx.castAll);
  shin.position.y = -0.17;
  knee.add(shin);
  if (ctx.lod >= 1) {
    knee.add(place(solid(sphere(0.105), M(spec.pants, 0.7), ctx, 0.098), 0, 0, 0.0));
  }
  hip.add(knee);

  const ankle = new THREE.Group();
  ankle.position.y = -0.34;
  const shoe = solid(sphere(1), M(spec.shoe, 0.4, 0.05), ctx, 0.1);
  shoe.scale.set(0.15, 0.1, 0.25);
  shoe.position.set(0, -0.02, 0.07);
  ankle.add(shoe);
  if (ctx.lod >= 1) {
    const sole = new THREE.Mesh(sphere(1), M(spec.sole, 0.6));
    sole.scale.set(0.155, 0.04, 0.265);
    sole.position.set(0, -0.085, 0.07);
    ankle.add(sole);
    const toe = new THREE.Mesh(sphere(1), M(0xffffff, 0.5));
    toe.scale.set(0.1, 0.05, 0.08);
    toe.position.set(0, -0.005, 0.27);
    ankle.add(toe);
  }
  knee.add(ankle);
  hips.add(hip);
  return { hip, knee, ankle };
}

function buildArm(side, spec, ctx, torso, shoulderX, frog) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * shoulderX, 0.58, 0);
  if (ctx.lod >= 1) {
    shoulder.add(solid(sphere(0.125), M(spec.suit, 0.6), ctx, 0.125));
  }
  const upper = solid(capsule(0.08, 0.14), M(spec.suit, 0.6), ctx, 0.08, ctx.castAll);
  upper.position.y = -0.17;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.y = -0.31;
  const fore = solid(capsule(0.07, 0.12), M(spec.skin, 0.55), ctx, 0.07, ctx.castAll);
  fore.position.y = -0.13;
  elbow.add(fore);
  shoulder.add(elbow);

  const hand = new THREE.Group();
  hand.position.y = -0.27;
  const glove = solid(sphere(1), M(spec.glove, 0.5), ctx, 0.1);
  if (frog) glove.scale.set(0.16, 0.07, 0.15); // flat webbed paddle
  else glove.scale.set(0.105, 0.11, 0.105);
  glove.position.y = -0.04;
  hand.add(glove);
  if (ctx.lod >= 1) {
    const thumb = solid(sphere(0.045), M(spec.glove, 0.5), ctx, 0.045);
    thumb.position.set(side * -0.07, -0.02, 0.07);
    hand.add(thumb);
  }
  elbow.add(hand);
  torso.add(shoulder);
  return { shoulder, elbow, hand };
}

function buildTail(rig, torso, segCount, color, tip, ctx) {
  let parent = torso;
  const baseY = 0.0;
  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, baseY + 0.02, -0.2);
    else seg.position.set(0, 0.17, 0);
    const r = 0.075 - i * 0.012;
    const mesh = solid(capsule(r, 0.1), M(i === segCount - 1 && tip ? tip : color, 0.7), ctx, r);
    mesh.position.y = 0.1;
    seg.add(mesh);
    const baseRot = i === 0 ? -0.95 : -0.38;
    seg.rotation.x = baseRot;
    seg.userData.baseRot = baseRot;
    parent.add(seg);
    rig.tails.push(seg);
    parent = seg;
  }
}

/**
 * Builds a complete humanoid meme hero (meme face + humanoid body). origin = feet.
 * opts.npc = lighter LOD for the many background NPCs.
 */
export function buildHumanoidCharacter(id, opts = {}) {
  const spec = SPECS[id] || SPECS.doge;
  const npc = !!opts.npc;
  const ctx = {
    lod: npc ? (quality === 'high' ? 1 : 0) : 2,
    outline: npc ? false : quality !== 'low', // NPC outlines off: dozens of NPCs would double the draw calls
    castAll: !npc,
  };
  const w = spec.w;

  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(BODY_SCALE);
  root.add(inner);

  // Soft contact shadow so the character feels grounded (1 draw call)
  const blob = new THREE.Mesh(
    G('blobShadow', () => new THREE.CircleGeometry(0.75, 20)),
    G('blobShadowMat', () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }))
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  blob.scale.set(w * 0.95, w * 0.95, 1);
  root.add(blob);

  const rig = {
    root, inner, tails: [], style: spec.style, id,
    state: { lastT: -1, phase: Math.random() * 6.28, pPhase: 0, idleT: Math.random() * 10, run: 0, dash: 0, panic: 0 },
  };

  // ---- Hips / pelvis ----
  const hips = new THREE.Group();
  hips.position.y = HIP_Y;
  inner.add(hips);
  const pelvis = solid(sphere(1), M(spec.pants, 0.7), ctx, 0.2, ctx.castAll);
  pelvis.scale.set(0.2 * Math.min(1.35, w * 1.1), 0.15, 0.17 * Math.min(1.3, w));
  pelvis.position.y = 0.0;
  hips.add(pelvis);

  // ---- Legs ----
  const legL = buildLeg(-1, spec, ctx, hips);
  const legR = buildLeg(1, spec, ctx, hips);

  // ---- Torso (spine pivot) ----
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  hips.add(torso);
  const zk = Math.min(1.3, w);
  const chest = solid(capsule(0.26, 0.06), M(spec.suit, 0.6), ctx, 0.2, true);
  chest.scale.set(1.1 * w, 1, 0.8 * zk);
  chest.position.y = 0.4;
  torso.add(chest);
  const waist = solid(capsule(0.22, 0.08), M(spec.suit, 0.6), ctx, 0.2, true);
  waist.scale.set(0.98 * w, 1, 0.78 * zk);
  waist.position.y = 0.16;
  torso.add(waist);
  rig.chestBase = chest.scale.y;

  const belt = new THREE.Mesh(ringXZ(0.25, 0.034), M(0x2a2118, 0.35, 0.4));
  belt.scale.set(1.08 * w, 1, 0.8 * Math.min(1.3, w));
  belt.position.y = 0.03;
  if (ctx.lod >= 1) torso.add(belt);
  if (ctx.lod >= 2) {
    const buckle = new THREE.Mesh(box(0.1, 0.075, 0.03), M(0xffd166, 0.25, 0.8));
    buckle.position.set(0, 0.03, 0.2 * Math.min(1.3, w));
    torso.add(buckle);
  }

  const neck = new THREE.Mesh(cyl(0.09, 0.1, 0.14), M(spec.skin, 0.55));
  neck.position.y = 0.7;
  if (ctx.lod >= 1) torso.add(neck);

  // Collar / hood ring around the neck
  if (ctx.lod >= 1) {
    const collar = new THREE.Mesh(ringXZ(0.14, 0.045), M(spec.suit, 0.55));
    collar.scale.set(1.1 * w, 1, 0.9);
    collar.position.y = 0.67;
    torso.add(collar);
  }

  // ---- Arms ----
  const shoulderX = 0.3 * Math.min(1.35, w) + 0.08;
  const armL = buildArm(-1, spec, ctx, torso, shoulderX, id === 'frog');
  const armR = buildArm(1, spec, ctx, torso, shoulderX, id === 'frog');

  // ---- Hero-specific outfit & accessories ----
  const zf = 0.8 * Math.min(1.3, w) * 0.27; // front surface of chest
  const stripeCol = 0xc8501a;
  if (id === 'doge') {
    if (ctx.lod >= 1) {
      // Gold chain + coin pendant
      const chain = new THREE.Mesh(ringXZ(0.17, 0.016), M(0xffd166, 0.25, 0.85));
      chain.scale.set(1.1 * w, 1, 1.25);
      chain.rotation.x = 0.55;
      chain.position.set(0, 0.5, 0.1);
      torso.add(chain);
      const coin = new THREE.Mesh(cyl(0.06, 0.06, 0.02), M(0xffd166, 0.2, 0.9));
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, 0.36, zf + 0.02);
      torso.add(coin);
    }
    if (ctx.lod >= 2) {
      // Hoodie kangaroo pocket + drawstrings
      const pocket = new THREE.Mesh(box(0.34, 0.14, 0.03), M(0xe09f00, 0.7));
      pocket.position.set(0, 0.16, zf - 0.01);
      torso.add(pocket);
      for (const s of [-1, 1]) {
        const str = new THREE.Mesh(cyl(0.012, 0.012, 0.16), M(0xffffff, 0.6));
        str.position.set(s * 0.05, 0.5, zf + 0.0);
        torso.add(str);
      }
    }
    buildTail(rig, torso, 2, 0xf4a261, 0xfff1d0, ctx);
  } else if (id === 'frog') {
    const belly = new THREE.Mesh(sphere(1), M(spec.suit2, 0.6));
    belly.scale.set(0.2 * w, 0.27, 0.07);
    belly.position.set(0, 0.28, zf + 0.0);
    torso.add(belly);
    if (ctx.lod >= 2) {
      for (const s of [-1, 1]) {
        const stripe = new THREE.Mesh(box(0.04, 0.5, 0.02), M(0xffd60a, 0.5));
        stripe.position.set(s * 0.3 * w, 0.3, zf - 0.015);
        torso.add(stripe);
      }
      // Lily-pad belt charm
      const pad = new THREE.Mesh(cyl(0.08, 0.08, 0.02), M(0x2b9348, 0.6));
      pad.rotation.x = Math.PI / 2;
      pad.position.set(0, 0.03, 0.22);
      torso.add(pad);
    }
  } else if (id === 'cat') {
    // Chonky belly + tiger stripes
    const belly = new THREE.Mesh(sphere(1), M(spec.suit2, 0.65));
    belly.scale.set(0.2 * w, 0.17, 0.09);
    belly.position.set(0, 0.2, zf - 0.005);
    torso.add(belly);
    if (ctx.lod >= 1) {
      // Tabby chest stripes (flat tilted bars)
      for (let i = 0; i < 3; i++) {
        for (const sd of [-1, 1]) {
          const bar = new THREE.Mesh(box(0.1, 0.035, 0.02), M(stripeCol, 0.6));
          bar.position.set(sd * (0.13 + i * 0.045) * w, 0.5 - i * 0.075, zf - 0.03 - i * 0.012);
          bar.rotation.z = sd * (0.5 + i * 0.12);
          torso.add(bar);
        }
      }
    }
    if (ctx.lod >= 2) {
      const chain = new THREE.Mesh(ringXZ(0.18, 0.018), M(0xffd166, 0.25, 0.85));
      chain.scale.set(1.15 * w, 1, 1.2);
      chain.rotation.x = 0.55;
      chain.position.set(0, 0.5, 0.11);
      torso.add(chain);
    }
    buildTail(rig, torso, 3, 0xff8c42, 0xc8501a, ctx);
  } else if (id === 'banana') {
    // Tracksuit racing stripe + zipper
    const stripe = new THREE.Mesh(box(0.09, 0.56, 0.02), M(spec.suit2, 0.5));
    stripe.position.set(0, 0.3, zf + 0.0);
    torso.add(stripe);
  } else if (id === 'moai') {
    if (ctx.lod >= 1) {
      // Suit lapels, white shirt V, red tie
      const shirt = new THREE.Mesh(box(0.2, 0.46, 0.02), M(0xffffff, 0.5));
      shirt.position.set(0, 0.3, zf + 0.008);
      torso.add(shirt);
      for (const s of [-1, 1]) {
        const lapel = new THREE.Mesh(box(0.12, 0.46, 0.03), M(0x0b0b1a, 0.6));
        lapel.position.set(s * 0.13, 0.3, zf + 0.015);
        lapel.rotation.z = -s * 0.2;
        torso.add(lapel);
      }
      const tie = new THREE.Mesh(box(0.07, 0.34, 0.03), M(0xef233c, 0.45));
      tie.position.set(0, 0.28, zf + 0.025);
      torso.add(tie);
      const knot = new THREE.Mesh(box(0.09, 0.07, 0.035), M(0xc1121f, 0.45));
      knot.position.set(0, 0.5, zf + 0.027);
      torso.add(knot);
    }
    if (ctx.lod >= 2) {
      for (const s of [-1, 1]) {
        const pad = new THREE.Mesh(box(0.2, 0.06, 0.26), M(0x0b0b1a, 0.6));
        pad.position.set(s * shoulderX, 0.6, 0);
        torso.add(pad);
      }
    }
  }

  // ---- Head: real meme FACE sticker on the neck ----
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.72;
  torso.add(headPivot);
  const face = buildMemeFaceHead(id, ctx);
  face.position.set(0, face.userData.height * 0.5 - 0.06, 0.05);
  headPivot.add(face);

  rig.hips = hips;
  rig.torso = torso;
  rig.chest = chest;
  rig.headPivot = headPivot;
  rig.hipL = legL.hip; rig.hipR = legR.hip;
  rig.kneeL = legL.knee; rig.kneeR = legR.knee;
  rig.ankleL = legL.ankle; rig.ankleR = legR.ankle;
  rig.shL = armL.shoulder; rig.shR = armR.shoulder;
  rig.elL = armL.elbow; rig.elR = armR.elbow;
  // Legacy aliases (older call sites)
  rig.leftLeg = legL.hip; rig.rightLeg = legR.hip;
  rig.leftArm = armL.shoulder; rig.rightArm = armR.shoulder;
  rig.head = headPivot;
  rig.tail = rig.tails[0] || null;
  root.userData.rig = rig;
  return root;
}

/* ------------------------------------------------------------------ */
/* Animation                                                           */
/* ------------------------------------------------------------------ */

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/**
 * Advances one character's pose. Call every frame.
 * @param time       monotonic seconds (any offset per character is fine)
 * @param speedRatio 0..1+  how fast it is moving (0 = idle)
 * @param isPanicking NPC terror flail
 * @param isDashing   player turbo sprint
 */
export function animateCharacterRig(group, time, speedRatio = 0, isPanicking = false, isDashing = false) {
  const rig = group && group.userData && group.userData.rig;
  if (!rig) return;
  const st = rig.state;
  const S = rig.style;

  let dt = time - st.lastT;
  if (!(dt > 0) || dt > 0.25) dt = 1 / 60;
  st.lastT = time;

  const k = 1 - Math.exp(-dt * 12);
  const sp = speedRatio < 0.06 ? 0 : clamp01(speedRatio);
  st.run += (sp - st.run) * k;
  st.dash += ((isDashing && sp > 0 ? 1 : 0) - st.dash) * k;
  st.panic += ((isPanicking ? 1 : 0) - st.panic) * k;

  const panic = st.panic;
  const dash = st.dash;
  const run = Math.max(st.run, panic * 0.9); // panicking NPCs scurry even when cornered

  const cadence = lerp(8.5, 12.5, run) + dash * 3.2 + panic * 5;
  if (run > 0.04) st.phase += dt * cadence;
  st.idleT += dt;
  st.pPhase += dt * 21;

  const t = st.idleT;
  const ph = st.phase;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const c2 = Math.cos(2 * ph);
  const idle = 1 - run;
  const breath = Math.sin(t * 2.3);

  // ---- Legs: swing, knee flexion only in the swing phase, ankle keeps the foot flat + toe-off ----
  const A = (0.62 + 0.14 * dash) * S.A * run;
  const K = 1.35 * (1 + 0.2 * dash) * S.A;
  const hipL = -s * A;
  const hipR = s * A;
  const kneeL = run * (0.12 + K * Math.max(0, c));
  const kneeR = run * (0.12 + K * Math.max(0, -c));
  rig.hipL.rotation.x = hipL;
  rig.hipR.rotation.x = hipR;
  rig.kneeL.rotation.x = kneeL;
  rig.kneeR.rotation.x = kneeR;
  rig.ankleL.rotation.x = -(hipL + kneeL) * 0.8 + Math.max(0, -s) * 0.45 * run;
  rig.ankleR.rotation.x = -(hipR + kneeR) * 0.8 + Math.max(0, s) * 0.45 * run;

  // ---- Arms: counter-swing, elbows bend more when the hand is forward ----
  const B = (0.9 - 0.35 * dash) * S.B * run;
  let shL = s * B + Math.sin(t * 1.7) * 0.05 * idle;
  let shR = -s * B + Math.sin(t * 1.7 + 1.6) * 0.05 * idle;
  shL += 0.7 * dash;
  shR += 0.7 * dash;
  let elL = -(run * (0.95 + 0.55 * Math.max(0, -s)) + 0.14 * idle + 0.35 * dash);
  let elR = -(run * (0.95 + 0.55 * Math.max(0, s)) + 0.14 * idle + 0.35 * dash);
  let szL = -(0.09 + 0.07 * idle);
  let szR = 0.09 + 0.07 * idle;

  if (panic > 0.01) {
    const pp = st.pPhase;
    shL = lerp(shL, -2.65 + Math.sin(pp * 0.9) * 0.45, panic);
    shR = lerp(shR, -2.65 + Math.sin(pp * 0.9 + 2.2) * 0.45, panic);
    elL = lerp(elL, -0.5 + Math.sin(pp * 1.3) * 0.5, panic);
    elR = lerp(elR, -0.5 + Math.sin(pp * 1.3 + 1.7) * 0.5, panic);
    szL = lerp(szL, -0.4, panic);
    szR = lerp(szR, 0.4, panic);
  }
  rig.shL.rotation.set(shL, 0, szL);
  rig.shR.rotation.set(shR, 0, szR);
  rig.elL.rotation.x = elL;
  rig.elR.rotation.x = elR;

  // ---- Torso / pelvis ----
  const twist = s * 0.2 * run * S.twist;
  const lean = 0.1 * run + 0.3 * dash - 0.1 * panic;
  rig.torso.rotation.set(lean, twist, s * S.roll * run);
  rig.hips.rotation.y = -twist * 0.6;
  rig.hips.position.y =
    HIP_Y - 0.045 * run - 0.05 * dash + (0.5 + 0.5 * c2) * 0.1 * S.bob * run + breath * 0.012 * idle;
  rig.chest.scale.y = rig.chestBase * (1 + breath * 0.02 * idle);

  // Squash & stretch on landings
  const sq = 0.04 * c2 * run * S.squash;
  rig.inner.scale.set(BODY_SCALE * (1 + sq * 0.6), BODY_SCALE * (1 - sq), BODY_SCALE * (1 + sq * 0.6));

  // ---- Tail wag (faster when running) ----
  for (let i = 0; i < rig.tails.length; i++) {
    const seg = rig.tails[i];
    const wag = Math.sin(t * (4 + 7 * run) - i * 0.9) * (0.22 + 0.18 * run) * (1 + i * 0.5);
    seg.rotation.set(seg.userData.baseRot, wag, 0);
  }

  // ---- Head: counter-lean, nod, tilt, and face the camera ----
  rig.headPivot.rotation.x = -lean * 0.6 - c2 * 0.03 * run - 0.1 * panic;
  rig.headPivot.rotation.z =
    s * 0.07 * run + Math.sin(t * 1.2) * 0.05 * idle + Math.sin(st.pPhase * 0.8) * 0.22 * panic;

  if (camRef) {
    rig.torso.updateWorldMatrix(true, false);
    rig.headPivot.getWorldPosition(_v);
    rig.torso.getWorldQuaternion(_q);
    _e.setFromQuaternion(_q, 'YXZ');
    const camYaw = Math.atan2(camRef.position.x - _v.x, camRef.position.z - _v.z);
    // slight peek angle so the sticker's thickness reads as volume
    const target = wrapPi(camYaw - _e.y + 0.22 + Math.sin(t * 0.9) * 0.08);
    const cur = rig.headPivot.rotation.y;
    rig.headPivot.rotation.y = cur + wrapPi(target - cur) * 0.45;
    // Tip the sticker up toward the (high) camera so it is never seen foreshortened
    const horiz = Math.hypot(camRef.position.x - _v.x, camRef.position.z - _v.z);
    const elev = Math.atan2(camRef.position.y - _v.y, Math.max(0.5, horiz));
    rig.headPivot.rotation.x -= elev * 0.75;
  }
}

/* ------------------------------------------------------------------ */
/* Moai statue head (stone prop on the pedestal)                       */
/* ------------------------------------------------------------------ */

function buildSunglasses(width = 0.72, y = 0.08, z = 0.42) {
  const glasses = new THREE.Group();
  const frameMat = M(0x111111, 0.2, 0.3);
  const leftLens = new THREE.Mesh(box(width * 0.42, 0.18, 0.08), frameMat);
  leftLens.position.set(-width * 0.26, y, z);
  const rightLens = new THREE.Mesh(box(width * 0.42, 0.18, 0.08), frameMat);
  rightLens.position.set(width * 0.26, y, z);
  const bridge = new THREE.Mesh(box(width * 0.18, 0.06, 0.06), frameMat);
  bridge.position.set(0, y + 0.03, z);
  glasses.add(leftLens, rightLens, bridge);
  return glasses;
}

/** Stone Moai head for the city statues: chiseled 3D with deal-with-it shades. */
export function buildMoaiStatueHead() {
  const head = new THREE.Group();
  const stone = M(0x7d8597, 0.85, 0.05);
  const darkStone = M(0x5c6475, 0.9);
  const cranium = new THREE.Mesh(box(0.76, 1.05, 0.72), stone);
  cranium.position.y = 0.45;
  cranium.castShadow = true;
  head.add(cranium);
  const brow = new THREE.Mesh(box(0.8, 0.18, 0.22), darkStone);
  brow.position.set(0, 0.68, 0.34);
  head.add(brow);
  const nose = new THREE.Mesh(box(0.2, 0.42, 0.24), stone);
  nose.position.set(0, 0.42, 0.42);
  nose.rotation.x = -0.15;
  head.add(nose);
  const chin = new THREE.Mesh(box(0.68, 0.22, 0.68), darkStone);
  chin.position.set(0, 0.05, 0.06);
  head.add(chin);
  const mouth = new THREE.Mesh(box(0.34, 0.035, 0.05), M(0x3b4252, 0.9));
  mouth.position.set(0, 0.17, 0.37);
  head.add(mouth);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(box(0.08, 0.34, 0.16), darkStone);
    ear.position.set(s * 0.42, 0.42, 0.0);
    head.add(ear);
  }
  head.add(buildSunglasses(0.78, 0.58, 0.4));
  return head;
}
