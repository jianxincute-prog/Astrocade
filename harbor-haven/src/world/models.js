// Procedural 3D models for every restorable element, in broken and new variants.
import { M, labelTexture } from './materials.js';
import { DOOR, WIN, HOUSE, wallPoint } from '../logic/layout.js';
import { t } from '../i18n.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

export function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, parent, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

function sphere(r, mat, x, y, z, parent, sy = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.position.set(x, y, z);
  m.scale.y = sy;
  m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}

/** A box standing on the ground at (x, z) and leaning by angle `a` (around z) from its base, so it never floats. */
function leanBox(w, h, d, mat, a, x, z, parent) {
  const m = box(w, h, d, mat, x - Math.sin(a) * h / 2, Math.cos(a) * h / 2, z, parent);
  m.rotation.z = a;
  return m;
}

// ---------- 2D sprite props ----------
const spriteTex = {};
export function spriteTexture(id) {
  if (!spriteTex[id]) {
    const a = lib.getAsset(id);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    spriteTex[id] = a ? loader.load(a.url) : null;
    if (spriteTex[id]) spriteTex[id].encoding = THREE.sRGBEncoding;
  }
  return spriteTex[id];
}

let shadowTex = null;
function blobShadow(w, d) {
  if (!shadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

// width, height (m) of each trash sprite
const TRASH_SIZE = { bag: [0.7, 0.9], litter: [0.9, 0.6], box: [0.85, 0.73], tire: [0.95, 0.6], leaves: [1.7, 0.67] };

export function trashModel(v) {
  const g = new THREE.Group();
  const [w, h] = TRASH_SIZE[v] || [0.8, 0.8];
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTexture(`trash_${v}`), alphaTest: 0.35, color: 0xeeeeee }));
  sp.center.set(0.5, 0.08);
  sp.scale.set(w, h, 1);
  g.add(sp);
  return g; // its soft ground shadow is one instance in World.trashShadows
}

export const trashSize = (v) => TRASH_SIZE[v] || [0.8, 0.8];

/** One instanced batch of soft contact shadows (a single draw call for all the trash). */
export function blobShadowBatch(count) {
  blobShadow(1, 1); // makes sure the shared radial texture exists
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), Math.max(1, count));
  im.frustumCulled = false;
  return im;
}

/** Two crossed vertical quads with up-facing normals: cheap, evenly lit foliage billboard. */
export function crossQuadGeometry(w, h, planes = 3) {
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const list = [a];
  for (let i = 1; i < planes; i++) list.push(a.clone().rotateY((i * Math.PI) / planes));
  const geo = mergeGeos(list);
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return geo;
}

function mergeGeos(list) {
  const pos = [];
  const uv = [];
  const nor = [];
  const idx = [];
  let off = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.push(...g.attributes.position.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array);
    else for (let i = 0; i < n; i++) uv.push(0, 0);
    nor.push(...g.attributes.normal.array);
    if (g.index) for (const i of g.index.array) idx.push(i + off);
    else for (let i = 0; i < n; i++) idx.push(i + off);
    off += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

const foliageCache = {};
export function foliageMaterial(id, color = 0xffffff) {
  const key = id + color;
  if (!foliageCache[key]) {
    // Lambert: foliage covers a lot of screen with overdraw, and a matte leaf needs no PBR maths
    const m = new THREE.MeshLambertMaterial({ map: spriteTexture(id), alphaTest: 0.32, side: THREE.DoubleSide, color });
    m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.32 });
    foliageCache[key] = m;
  }
  return foliageCache[key];
}

/**
 * Bake every mesh under `root` into one mesh per material (and shadow flags) and add them to `scene`.
 * Cuts draw calls for static scenery. Returns the merged meshes.
 */
export function compactGroup(g) {
  const pos = g.position.clone();
  const rot = g.rotation.clone();
  const scl = g.scale.clone();
  g.position.set(0, 0, 0);
  g.rotation.set(0, 0, 0);
  g.scale.set(1, 1, 1);
  const keep = [];
  g.traverse((o) => { if (o !== g && !o.isMesh && !o.isGroup) keep.push(o); });
  const tmp = new THREE.Group();
  const merged = mergeStatic(g, tmp);
  g.clear();
  for (const m of merged) { m.matrixAutoUpdate = true; m.matrix.identity(); g.add(m); }
  for (const k of keep) g.add(k);
  g.position.copy(pos);
  g.rotation.copy(rot);
  g.scale.copy(scl);
  return g;
}

export function mergeStatic(root, scene) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material)) return;
    const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, geos: [] });
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    buckets.get(key).geos.push(g);
  });
  const out = [];
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeos(b.geos), b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.recv;
    if (b.mat.userData.depth) mesh.customDepthMaterial = b.mat.userData.depth;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    out.push(mesh);
    b.geos.forEach((g) => g.dispose());
  }
  return out;
}

export function treeModel(id, height, aspect = 0.68) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(crossQuadGeometry(height * aspect, height, 4), foliageMaterial(id));
  m.castShadow = true;
  m.customDepthMaterial = m.material.userData.depth;
  g.add(m);
  return g;
}

// ---------- fence ----------
export function fenceModel(a, b, broken) {
  const g = new THREE.Group();
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  g.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  g.rotation.y = -Math.atan2(dz, dx);
  const h = 1.05; // waist-high pier railing: the sea stays in view
  const rail = 0.08;
  const geo = new THREE.PlaneGeometry(len - 0.12, h);
  geo.translate(0, h / 2, 0); // origin on the bottom edge
  const board = new THREE.Mesh(geo, broken ? M.fenceOld : M.fenceNew);
  board.castShadow = true;
  g.add(board);
  box(0.12, h + rail + 0.08, 0.12, broken ? M.oldWood : M.charcoal, -len / 2, (h + rail + 0.08) / 2, 0, g);
  if (broken) {
    // knocked loose: the panel leans out from its foot, still touching the ground
    board.rotation.x = 0.42;
    board.rotation.y = 0.06;
    board.position.set(0.05, 0, 0.06);
  } else {
    board.position.y = rail;
    box(len, rail, 0.1, M.charcoal, 0, rail / 2, 0, g);
    box(0.12, h + rail + 0.08, 0.12, M.charcoal, len / 2, (h + rail + 0.08) / 2, 0, g);
    box(len, 0.06, 0.1, M.charcoal, 0, h + rail + 0.03, 0, g);
  }
  return g;
}

// ---------- porch post ----------
export function postModel(broken) {
  const g = new THREE.Group();
  if (broken) {
    leanBox(0.2, 1.9, 0.2, M.oldWood, 0.22, 0.2, 0, g);
    const top = box(0.2, 0.9, 0.2, M.oldWood, 0, 3.0 - 0.45, 0, g);
    top.rotation.z = -0.12;
  } else {
    box(0.34, 0.25, 0.34, M.charcoal, 0, 0.125, 0, g);
    box(0.22, 2.8, 0.22, M.white, 0, 1.6, 0, g);
    box(0.32, 0.1, 0.32, M.white, 0, 2.95, 0, g);
  }
  return g;
}

// ---------- windows & doors (placed in wall openings) ----------
function openingFrame(w, c) {
  const g = new THREE.Group();
  const [x, , z] = wallPoint(w, c, 0);
  g.position.set(x, 0, z);
  if (w.axis === 'z') g.rotation.y = Math.PI / 2;
  return g;
}

export function windowModel(w, c, broken) {
  const g = openingFrame(w, c);
  const { w: W, h: H, y0 } = WIN;
  const t = HOUSE.t + 0.06;
  const fm = broken ? M.offWhite : M.charcoal;
  const f = 0.08;
  box(W, f, t, fm, 0, y0 + f / 2, 0, g);
  box(W, f, t, fm, 0, y0 + H - f / 2, 0, g);
  box(f, H, t, fm, -W / 2 + f / 2, y0 + H / 2, 0, g);
  box(f, H, t, fm, W / 2 - f / 2, y0 + H / 2, 0, g);
  if (broken) {
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.3 + i * 0.2, 0, 0), new THREE.Vector3(0.2 + i * 0.1, 0, 0), new THREE.Vector3(-0.05 + i * 0.25, 0.35 + i * 0.1, 0),
      ]), M.glassBroken);
      s.geometry.computeVertexNormals();
      s.position.set(-W / 2 + 0.25 + i * 0.3, y0 + f + (i % 2 ? H - 0.5 : 0), 0);
      if (i % 2) s.scale.y = -1;
      g.add(s);
    }
    // boards are nailed over the opening on the outside face of the wall
    const out = w.out || 1;
    box(W + 0.3, 0.16, 0.04, M.oldWood, 0, y0 + H * 0.35, out * (t / 2 + 0.03), g).rotation.z = 0.35;
    box(W + 0.3, 0.16, 0.04, M.oldWood, 0, y0 + H * 0.65, out * (t / 2 + 0.03), g).rotation.z = -0.3;
  } else {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * f, H - 2 * f), M.glass);
    glass.position.y = y0 + H / 2;
    g.add(glass);
    const back = glass.clone();
    back.rotation.y = Math.PI;
    g.add(back);
    box(0.04, H - 2 * f, 0.05, M.charcoal, 0, y0 + H / 2, 0, g);
    box(W + 0.2, 0.05, t + 0.16, M.white, 0, y0 - 0.02, 0, g);
  }
  return g;
}

export function doorModel(w, c, broken) {
  const g = openingFrame(w, c);
  const { w: W, h: H } = DOOR;
  const t = HOUSE.t + 0.06;
  const fm = broken ? M.offWhite : M.white;
  box(0.07, H, t, fm, -W / 2 - 0.035, H / 2, 0, g);
  box(0.07, H, t, fm, W / 2 + 0.035, H / 2, 0, g);
  box(W + 0.14, 0.08, t, fm, 0, H + 0.04, 0, g);
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, 0, 0);
  g.add(hinge);
  const slab = box(W - 0.02, H - 0.04, 0.05, broken ? M.oldWood : M.walnut, W / 2, H / 2, 0, hinge);
  if (broken) {
    hinge.rotation.y = -0.9;
    slab.rotation.z = 0.08;
    slab.position.y -= 0.1;
    box(0.35, 0.5, 0.06, M.hole, W / 2 + 0.15, H * 0.55, 0, hinge);
  } else {
    hinge.rotation.y = -1.75;
    box(0.04, 0.4, 0.06, M.metal, W - 0.12, 1.0, 0.04, hinge);
    box(0.04, 0.4, 0.06, M.metal, W - 0.12, 1.0, -0.04, hinge);
    for (let i = 0; i < 3; i++) box(W * 0.55, 0.02, 0.06, M.charcoal, W / 2, 0.6 + i * 0.5, 0, hinge);
  }
  return g;
}

// ---------- decor ----------
/** A ring (life ring, rope coil, wheel rim, hoop) lying in the XY plane unless rotated. */
function torus(r, tube, mat, x, y, z, parent, seg = 20) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}

/** Brass porthole ring with a glass disc, facing +z. */
function porthole(r, x, y, z, parent) {
  torus(r, r * 0.16, M.brass, x, y, z, parent, 18);
  const gl = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 18), M.glass);
  gl.position.set(x, y, z - 0.005);
  parent.add(gl);
}

/** Ship's wheel facing +z: rim, hub and eight handled spokes. */
export function shipWheel(r, mat, parent) {
  const g = new THREE.Group();
  torus(r, r * 0.07, mat, 0, 0, 0, g, 24);
  cyl(r * 0.16, r * 0.16, r * 0.14, M.brass, 0, 0, 0, g, 12).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sp = cyl(r * 0.035, r * 0.035, r * 1.5, mat, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0, g, 6);
    sp.rotation.z = a - Math.PI / 2;
  }
  if (parent) parent.add(g);
  return g;
}

// ---------- dock decor ----------
export function decorModel(v, broken) {
  const g = new THREE.Group();
  if (v === 'planter') {
    // half-barrel planter bound with iron hoops and a rope wrap, sea lavender and grasses
    if (broken) {
      const b = cyl(0.36, 0.3, 0.5, M.oldWood, 0.1, 0.3, 0, g, 14);
      b.rotation.z = 1.35;
      torus(0.35, 0.025, M.rust, 0.1, 0.3, 0, g).rotation.y = Math.PI / 2;
      box(0.5, 0.06, 0.4, M.dirt, -0.35, 0.03, 0.1, g);
      box(0.03, 0.5, 0.03, M.deadPlant, -0.4, 0.2, 0.15, g).rotation.z = 0.9;
      box(0.03, 0.4, 0.03, M.deadPlant, -0.3, 0.18, -0.05, g).rotation.z = -0.7;
    } else {
      cyl(0.36, 0.3, 0.52, M.hullWood, 0, 0.26, 0, g, 14);
      for (const y of [0.1, 0.42]) torus(y > 0.2 ? 0.355 : 0.31, 0.022, M.charcoal, 0, y, 0, g).rotation.x = Math.PI / 2;
      torus(0.335, 0.03, M.rope, 0, 0.27, 0, g).rotation.x = Math.PI / 2;
      cyl(0.33, 0.33, 0.04, M.dirt, 0, 0.5, 0, g, 14);
      const leaf = foliageMaterial('bush_a');
      const p = new THREE.Mesh(crossQuadGeometry(0.85, 0.85, 3), leaf);
      p.position.set(0, 0.5, 0);
      g.add(p);
      const lav = std2(0x8f7ac8);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        box(0.05, 0.16, 0.05, lav, Math.cos(a) * 0.2, 0.95 + (i % 3) * 0.06, Math.sin(a) * 0.2, g);
      }
    }
  } else if (v === 'lamp') {
    // dock post with a brass ship's lantern
    if (broken) {
      leanBox(0.12, 1.3, 0.12, M.oldWood, 0.5, 0.1, 0, g);
      const l = new THREE.Group();
      l.position.set(-0.55, 0.12, 0.25);
      l.rotation.z = 1.4;
      cyl(0.11, 0.11, 0.24, M.glassBroken, 0, 0, 0, l, 10);
      cyl(0.13, 0.13, 0.03, M.rust, 0, 0.13, 0, l, 10);
      g.add(l);
    } else {
      box(0.14, 1.15, 0.14, M.walnut, 0, 0.575, 0, g);
      torus(0.09, 0.025, M.rope, 0, 0.9, 0, g).rotation.x = Math.PI / 2;
      cyl(0.13, 0.13, 0.04, M.brass, 0, 1.17, 0, g, 12);
      cyl(0.1, 0.1, 0.26, M.lampGlow, 0, 1.32, 0, g, 12);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; box(0.018, 0.27, 0.018, M.brass, Math.cos(a) * 0.115, 1.32, Math.sin(a) * 0.115, g); }
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.13, 12), M.brass);
      cap.position.y = 1.51;
      g.add(cap);
      torus(0.05, 0.01, M.brass, 0, 1.62, 0, g, 10);
    }
  } else if (v === 'mailbox') {
    // life-ring stand by the gate
    if (broken) {
      leanBox(0.1, 1.2, 0.1, M.oldWood, 0.55, 0, 0, g);
      const r = torus(0.28, 0.07, M.navyOld, -0.25, 0.07, 0.3, g);
      r.rotation.x = Math.PI / 2;
    } else {
      box(0.1, 1.35, 0.1, M.white, 0, 0.675, 0, g);
      box(0.4, 0.06, 0.06, M.white, 0, 1.3, 0.05, g);
      torus(0.28, 0.07, M.lifeRing, 0, 0.98, 0.1, g, 24);
      torus(0.29, 0.012, M.rope, 0, 0.98, 0.1, g, 24);
      box(0.012, 0.3, 0.012, M.rope, 0, 1.18, 0.1, g);
    }
  } else {
    // dock bench: thick planks on rope-lashed timber legs, a coil of rope under it
    const wm = broken ? M.oldWood : M.walnut;
    for (const x of [-0.7, 0.7]) {
      box(0.14, 0.45, 0.5, wm, x, 0.225, 0, g);
      if (!broken) torus(0.1, 0.02, M.rope, x, 0.36, 0, g).rotation.y = Math.PI / 2;
    }
    for (let i = 0; i < 3; i++) {
      if (broken && i === 1) continue;
      const sl = box(1.8, 0.07, 0.16, wm, 0, 0.48, -0.17 + i * 0.17, g);
      if (broken && i === 2) { sl.rotation.z = 0.25; sl.position.y = 0.3; }
    }
    box(1.8, 0.14, 0.06, wm, 0, 0.78, -0.26, g).rotation.x = broken ? 0.6 : -0.12;
    for (const x of [-0.7, 0.7]) box(0.08, 0.34, 0.06, wm, x, 0.66, -0.26, g);
    if (!broken) {
      const coil = torus(0.16, 0.035, M.rope, 0.3, 0.035, 0.1, g);
      coil.rotation.x = Math.PI / 2;
      torus(0.1, 0.035, M.rope, 0.3, 0.07, 0.1, g).rotation.x = Math.PI / 2;
    }
  }
  return g;
}

const std2 = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });

// ---------- cabin furniture (boathouse interior) ----------
export function furnitureModel(v, broken) {
  const g = new THREE.Group();
  const wood = broken ? M.oldWood : M.walnut;
  const cushion = broken ? M.fabricOld : M.navy;
  const stripe = broken ? M.stripeOld : M.stripe;
  const brass = broken ? M.rust : M.brass;
  const skip = (i) => broken && i === 1;
  if (v === 'sofa') {
    // built-in settee: planked base with brass-knobbed lockers, navy seat, striped back cushions
    box(2.2, 0.4, 0.9, broken ? M.oldWood : M.hullWood, 0, 0.2, 0, g);
    for (const x of [-0.55, 0.55]) { box(0.8, 0.26, 0.02, wood, x, 0.2, 0.46, g); sphere(0.03, brass, x, 0.24, 0.48, g); }
    box(2.2, 0.14, 0.9, cushion, 0, 0.47, 0, g);
    box(2.3, 0.8, 0.12, wood, 0, 0.6, -0.42, g);
    for (let i = 0; i < 2; i++) if (!skip(i)) box(0.95, 0.42, 0.14, stripe, -0.5 + i * 1.0, 0.78, -0.3, g).rotation.x = -0.12;
    if (!broken) { const r = torus(0.13, 0.045, M.lifeRing, 0.85, 0.7, -0.18, g); r.rotation.x = -0.3; }
    else box(0.6, 0.1, 0.4, M.fabricOld, -0.6, 0.06, 0.7, g).rotation.y = 0.4; // a cushion slumped on the floor
  } else if (v === 'coffee') {
    // sea chest with brass corners, iron bands and rope handles
    box(1.0, 0.42, 0.55, wood, 0, 0.21, 0, g);
    const lid = box(1.02, 0.1, 0.57, wood, 0, 0.47, 0, g);
    if (broken) { lid.position.set(0, 0.62, -0.32); lid.rotation.x = -1.2; }
    for (const x of [-0.3, 0.3]) if (!(broken && x > 0)) box(0.06, 0.53, 0.58, broken ? M.rust : M.charcoal, x, 0.26, 0, g);
    for (const x of [-0.49, 0.49]) for (const z of [-0.27, 0.27]) box(0.06, 0.06, 0.06, brass, x, 0.49, z, g);
    for (const x of [-0.52, 0.52]) torus(0.07, 0.015, M.rope, x, 0.3, 0, g).rotation.y = Math.PI / 2;
    if (!broken) box(0.08, 0.1, 0.02, brass, 0, 0.42, 0.29, g);
  } else if (v === 'tv') {
    // chart table: wooden desk with drawers, a sea chart under brass weights, a marine radio with glowing dial
    box(1.8, 0.75, 0.6, wood, 0, 0.375, 0, g);
    for (let i = 0; i < 3; i++) { box(0.5, 0.2, 0.02, broken ? M.oldWood : M.hullWood, -0.6 + i * 0.6, 0.55, 0.31, g); sphere(0.025, brass, -0.6 + i * 0.6, 0.55, 0.33, g); }
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), broken ? M.ceilingOld : M.chart);
    chart.rotation.x = -Math.PI / 2;
    chart.position.set(-0.25, 0.755, 0.02);
    if (broken) chart.rotation.z = 0.3;
    g.add(chart);
    if (broken) {
      const radio = box(0.5, 0.3, 0.3, M.charcoal, 0.55, 0.15, 0.55, g); // knocked off the desk
      radio.rotation.set(0.3, 0.5, 1.2);
    } else {
      box(0.5, 0.32, 0.3, M.charcoal, 0.55, 0.91, -0.05, g);
      box(0.3, 0.12, 0.01, new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84d, emissiveIntensity: 0.9 }), 0.5, 0.95, 0.105, g);
      for (const x of [0.37, 0.72]) cyl(0.035, 0.035, 0.03, brass, x, 0.85, 0.11, g, 10).rotation.x = Math.PI / 2;
      box(0.01, 0.45, 0.01, M.metal, 0.75, 1.3, -0.15, g); // antenna
      for (const x of [-0.7, 0.2]) cyl(0.04, 0.04, 0.05, brass, x, 0.78, 0.15, g, 10);
      // framed chart on the wall above
      const fr = box(1.3, 0.8, 0.04, wood, -0.1, 1.65, -0.27, g);
      fr.castShadow = false;
      const wallChart = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), M.chart);
      wallChart.position.set(-0.1, 1.65, -0.245);
      g.add(wallChart);
    }
  } else if (v === 'armchair') {
    // captain's chair: spindle back, curved arms, navy cushion
    box(0.75, 0.08, 0.7, wood, 0, 0.45, 0, g);
    for (const x of [-0.32, 0.32]) for (const z of [-0.28, 0.28]) cyl(0.03, 0.035, 0.45, wood, x, 0.225, z, g, 8);
    box(0.7, 0.08, 0.62, cushion, 0, 0.52, 0.02, g);
    box(0.85, 0.08, 0.1, wood, 0, 1.05, -0.32, g);
    for (let i = 0; i < 6; i++) if (!(broken && (i === 2 || i === 3))) cyl(0.018, 0.018, 0.5, wood, -0.3 + i * 0.12, 0.78, -0.32, g, 6);
    for (const x of [-0.37, 0.37]) if (!(broken && x > 0)) { box(0.07, 0.05, 0.65, wood, x, 0.78, 0, g); cyl(0.02, 0.02, 0.26, wood, x, 0.64, 0.26, g, 6); }
  } else if (v === 'counter') {
    // galley: white planked cupboards, navy worktop with a brass sea-rail, a sink and a kettle
    box(3.2, 0.86, 0.65, broken ? M.oldWood : M.hullWood, 0, 0.43, 0, g);
    for (let i = 0; i < 4; i++) { box(0.72, 0.62, 0.02, broken ? M.oldWood : M.white, -1.2 + i * 0.8, 0.45, 0.33, g); if (!skip(i)) sphere(0.03, brass, -0.95 + i * 0.8, 0.6, 0.35, g); }
    box(3.3, 0.05, 0.7, broken ? M.concrete : M.navy, 0, 0.885, 0, g);
    box(0.6, 0.02, 0.4, M.metal, 0.6, 0.91, 0, g);
    if (!broken) {
      const rail = cyl(0.015, 0.015, 3.2, M.brass, 0, 0.97, 0.33, g, 8);
      rail.rotation.z = Math.PI / 2;
      for (const x of [-1.5, 0, 1.5]) box(0.02, 0.07, 0.02, M.brass, x, 0.93, 0.33, g);
      cyl(0.11, 0.13, 0.18, M.redPaint, -0.9, 1.0, -0.05, g, 14);
      cyl(0.04, 0.04, 0.03, M.charcoal, -0.9, 1.1, -0.05, g, 10);
      torus(0.13, 0.03, M.rope, 1.3, 0.93, -0.1, g).rotation.x = Math.PI / 2;
    }
  } else if (v === 'dining') {
    // round mess table on a single post, four barrel stools
    cyl(0.62, 0.62, 0.06, wood, 0, 0.75, 0, g, 24);
    if (!broken) torus(0.62, 0.025, M.brass, 0, 0.75, 0, g, 28).rotation.x = Math.PI / 2;
    cyl(0.07, 0.07, 0.72, M.charcoal, 0, 0.36, 0, g, 10);
    cyl(0.3, 0.34, 0.05, M.charcoal, 0, 0.025, 0, g, 16);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const st = new THREE.Group();
      st.position.set(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85);
      cyl(0.2, 0.17, 0.44, broken ? M.oldWood : M.hullWood, 0, 0.22, 0, st, 12);
      for (const y of [0.08, 0.36]) torus(y > 0.2 ? 0.195 : 0.175, 0.012, M.charcoal, 0, y, 0, st, 14).rotation.x = Math.PI / 2;
      cyl(0.2, 0.2, 0.04, cushion, 0, 0.46, 0, st, 12);
      if (broken && i === 1) { st.rotation.z = 1.5; st.position.y = 0.2; }
      g.add(st);
    }
  } else if (v === 'bed') {
    // bunk: high-sided planked berth with drawers, striped blanket, porthole above the pillow
    box(1.7, 0.45, 2.1, broken ? M.oldWood : M.hullWood, 0, 0.225, 0, g);
    for (const x of [-0.42, 0.42]) { box(0.7, 0.28, 0.02, wood, x, 0.22, 1.06, g); sphere(0.03, brass, x, 0.22, 1.08, g); }
    box(1.6, 0.18, 2.0, broken ? M.fabricOld : M.white, 0, 0.54, 0, g);
    box(1.8, 1.1, 0.1, wood, 0, 0.75, -1.05, g);
    box(0.08, 0.3, 2.1, wood, 0.86, 0.6, 0, g); // lee-board
    if (!broken) {
      box(0.6, 0.12, 0.35, M.fabricLight, -0.4, 0.69, -0.75, g);
      box(0.6, 0.12, 0.35, M.fabricLight, 0.4, 0.69, -0.75, g);
      box(1.62, 0.05, 1.15, M.stripe, 0, 0.65, 0.38, g);
      porthole(0.2, 0, 1.0, -0.995, g);
    } else box(1.2, 0.04, 0.8, M.stripeOld, -0.3, 0.05, 1.4, g).rotation.y = 0.3; // blanket dumped on the floor
  } else {
    // sea locker: tall planked cabinet, porthole windows in the doors, brass handles, a rope coil on a hook
    box(1.6, 2.1, 0.6, broken ? M.oldWood : M.hullWood, 0, 1.05, 0, g);
    box(1.7, 0.08, 0.66, wood, 0, 2.12, 0, g);
    const door = (x) => {
      const d = new THREE.Group();
      d.position.set(x, 1.05, 0.31);
      box(0.78, 2.0, 0.03, wood, 0, 0, 0, d);
      if (!broken) porthole(0.15, 0, 0.55, 0.03, d);
      box(0.03, 0.18, 0.04, brass, x < 0 ? 0.32 : -0.32, 0, 0.03, d);
      return d;
    };
    const l = door(-0.4);
    if (broken) { l.rotation.x = -0.18; l.position.set(-0.4, Math.cos(0.18) * 1.0, 0.33 + Math.sin(0.18) * 1.0); }
    g.add(l);
    g.add(door(0.4));
    if (!broken) { box(0.04, 0.04, 0.12, brass, 0.82, 1.5, 0, g); torus(0.16, 0.035, M.rope, 0.84, 1.35, 0, g).rotation.y = Math.PI / 2; }
  }
  return g;
}

// ---------- floor / ceiling sections ----------
// Floor sections tile edge to edge at one height; texture coordinates come from world position so the
// planks run on seamlessly from one section to the next.
export const FLOOR_Y = 0.03;
export function floorModel(rect, broken) {
  const [x0, x1, z0, z1] = rect;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const geo = new THREE.PlaneGeometry(w + 0.01, d + 0.01);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + pos.getX(i)) / 2.5, (pos.getY(i) - cz) / 2.5);
  const mat = new THREE.MeshStandardMaterial({ map: broken ? M._floorOldMap : M._floorMap, roughness: broken ? 1 : 0.55, color: broken ? 0x8a7a68 : 0xffffff });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, FLOOR_Y, cz);
  m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  if (broken) {
    // a patch of missing boards (flush dark gap) and one loose plank lying on top
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), M.hole);
    gap.rotation.x = -Math.PI / 2;
    gap.position.set(cx + 0.4, FLOOR_Y + 0.003, cz - 0.6);
    g.add(gap);
    const plank = box(1.4, 0.04, 0.2, M.oldWood, cx - 0.6, FLOOR_Y + 0.03, cz + 0.8, g);
    plank.rotation.set(0, 0.5, 0.03);
  }
  return g;
}

export function ceilingModel(rect, broken) {
  const [x0, x1, z0, z1] = rect;
  const g = new THREE.Group();
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const y = HOUSE.h - 0.02;
  if (!broken) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.01, d + 0.01), M.ceilingNew);
    m.rotation.x = Math.PI / 2;
    m.position.set(cx, y, cz);
    g.add(m);
    // two recessed downlights: a slim trim ring with a warm glowing lens
    for (const dz of [-d / 4, d / 4]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.15, 24), M.trim);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, y - 0.005, cz + dz);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), M.downlight);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(cx, y - 0.006, cz + dz);
      g.add(lens);
    }
    return g;
  }
  // broken: the board has come loose along one edge and sags into the room, hinged at the other edge;
  // through the gap the old timber joists show, and a bare bulb dangles on its cord
  const hinge = new THREE.Group();
  hinge.position.set(cx, y, z0 + 0.1);
  g.add(hinge);
  const geo = new THREE.PlaneGeometry(w - 0.2, d - 0.2);
  geo.translate(0, (d - 0.2) / 2, 0); // pivot on its z0 edge; rotating about x swings the free edge down
  const m = new THREE.Mesh(geo, M.ceilingOld);
  m.rotation.set(Math.PI / 2 + 0.09, 0, 0);
  hinge.add(m);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 7), M.hole);
  hole.position.set(0.4, (d - 0.2) * 0.55, 0.01);
  m.add(hole);
  for (let k = 0; k < 4; k++) {
    const jz = z0 + 0.5 + (k * (d - 1)) / 3;
    box(w - 0.1, 0.12, 0.09, M.oldWood, cx, HOUSE.h - 0.04, jz, g).castShadow = false;
  }
  const cordLen = 0.75;
  box(0.012, cordLen, 0.012, M.charcoal, cx - 0.6, HOUSE.h - cordLen / 2, cz + d * 0.3, g);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.charcoal); // same material as the cord: one draw
  bulb.position.set(cx - 0.6, HOUSE.h - cordLen - 0.04, cz + d * 0.3);
  g.add(bulb);
  return g;
}

// ---------- supply crate ----------
export function crateModel(part) {
  // wooden ship's supply crate: stencilled anchor, corner battens, rope handles, lid propped open
  const g = new THREE.Group();
  box(0.8, 0.6, 0.8, M.crate, 0, 0.3, 0, g);
  for (const x of [-0.41, 0.41]) torus(0.08, 0.018, M.rope, x, 0.42, 0, g, 12).rotation.y = Math.PI / 2;
  const lid = box(0.84, 0.05, 0.84, M.crate, 0, 0.66, -0.25, g);
  lid.rotation.x = -0.55;
  box(0.6, 0.06, 0.6, M.oldWood, 0, 0.55, 0, g); // straw-packed inside
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(t(`part.${part}`).toLocaleUpperCase()), depthTest: true }));
  label.scale.set(1.0, 0.31, 1);
  label.position.y = 1.15;
  compactGroup(g);
  g.add(label);
  return g;
}

export function ghostBox(w, h, d) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(boxGeo, M.ghost);
  m.scale.set(w, h, d);
  g.add(m);
  const wf = new THREE.Mesh(boxGeo, M.ghostWire);
  wf.scale.set(w, h, d);
  g.add(wf);
  return g;
}
