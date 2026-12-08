// Builds the scene: lot, house shell, environment, and the visuals for every task.
import { M, T, initMaterials, signTexture } from './materials.js';
import * as Mod from './models.js';
import { DRYDOCK, hullSides, HOUSE, LOT, PORCH, WALLS, WIN, DOOR, GRASS_SIZE, CRATES, ROOM_SECTIONS, openingSize, wallPoint, partSlots, wallSides } from '../logic/layout.js';
import { t as tr } from '../i18n.js';
import { isDone, taskFraction, strikesFor, PAINT_STEP } from '../logic/tasks.js';
import { Surface, useMask } from './surfaces.js';
import { sampleDay, GOLDEN } from './daynight.js';

const BARE = new THREE.Color(0xb59a78); // bare, scraped wood planks
// where a replacement starts while it is being hammered in (metres above/below its final spot)
// how a replacement goes in while it is hammered: windows/doors/posts are pushed into place, furniture,
// decor and fence panels build up from the ground, floor and ceiling boards are laid across the room
const INSTALL_MODE = { furniture: 'grow', decor: 'grow', fence: 'grow', floor: 'spread', ceiling: 'spread' };
// where a pushed replacement starts while it is being hammered in, relative to its final spot:
// windows & doors are pushed into the opening from outside, posts slid in from the yard,
// fence panels / boards / furniture lowered into place, ceiling panels pushed up
function installOffset(t, wall) {
  if (wall) {
    const n = (wall.out || 1) * 0.9;
    return wall.axis === 'x' ? new THREE.Vector3(0, 0, n) : new THREE.Vector3(n, 0, 0);
  }
  return {
    post: new THREE.Vector3(0, 0, 0.9), fence: new THREE.Vector3(0, 1.0, 0), floor: new THREE.Vector3(0, 0.35, 0),
    ceiling: new THREE.Vector3(0, -0.8, 0), furniture: new THREE.Vector3(0, 1.0, 0), decor: new THREE.Vector3(0, 0.9, 0),
  }[t.part];
}
const tmpC = new THREE.Color();

// wooden boat hull: a subdivided box pinched to a bow, narrowed to a keel, with a rising sheer line
function hullGeometry(L, W, Hh) {
  const g = new THREE.BoxGeometry(L, Hh, W, 20, 4, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = Math.max(-1, Math.min(1, p.getX(i) / (L / 2))); // -1 stern .. 1 bow (clamped: float noise would NaN the powers)
    const y = Math.max(-1, Math.min(1, p.getY(i) / (Hh / 2))); // -1 keel .. 1 gunwale
    let z = p.getZ(i);
    const bow = x > 0 ? 1 - Math.pow(x, 2.2) : 1 - 0.35 * Math.pow(-x, 3); // pointed bow, squarer stern
    const keel = 0.35 + 0.65 * Math.pow((y + 1) / 2, 0.7); // narrows towards the keel
    z *= Math.max(0.02, bow) * keel;
    p.setZ(i, z);
    p.setY(i, p.getY(i) + (x > 0 ? Math.pow(x, 3) * Hh * 0.35 : 0) * ((y + 1) / 2)); // sheer line rises at the bow
  }
  g.computeVertexNormals();
  return g;
}

/** A copy of `g` holding only the given groups' triangles (BoxGeometry groups: px, nx, py, ny, pz, nz). */
function subGeometry(g, groups) {
  const idx = [];
  for (const i of groups) { const gr = g.groups[i]; for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.array[k]); }
  const out = g.clone();
  out.setIndex(idx);
  out.clearGroups();
  return out;
}

function planeUV(w, d, tile) {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
  return g;
}

function wallShape(w, mirror) {
  const L = w.to - w.from;
  const H = HOUSE.h;
  const m = (u) => (mirror ? L - u : u);
  const s = new THREE.Shape();
  const doors = w.openings.filter((o) => o.kind === 'door').map((o) => o.c - w.from).sort((a, b) => a - b);
  const pts = [[0, 0]];
  for (const c of doors) {
    pts.push([c - DOOR.w / 2, 0], [c - DOOR.w / 2, DOOR.h], [c + DOOR.w / 2, DOOR.h], [c + DOOR.w / 2, 0]);
  }
  pts.push([L, 0], [L, H], [0, H]);
  const P = pts.map(([u, v]) => [m(u), v]);
  if (mirror) P.reverse();
  s.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]);
  for (const o of w.openings.filter((o) => o.kind === 'window')) {
    const c = o.c - w.from;
    const h = new THREE.Path();
    const a = m(c - WIN.w / 2);
    const b = m(c + WIN.w / 2);
    const [u0, u1] = [Math.min(a, b), Math.max(a, b)];
    h.moveTo(u0, WIN.y0); h.lineTo(u0, WIN.y0 + WIN.h); h.lineTo(u1, WIN.y0 + WIN.h); h.lineTo(u1, WIN.y0); h.lineTo(u0, WIN.y0);
    s.holes.push(h);
  }
  return s;
}

function placeOnWall(mesh, w, side, off) {
  if (w.axis === 'x') {
    if (side > 0) { mesh.position.set(w.from, 0, w.at + off); }
    else { mesh.rotation.y = Math.PI; mesh.position.set(w.to, 0, w.at - off); }
  } else if (side < 0) { mesh.rotation.y = -Math.PI / 2; mesh.position.set(w.at - off, 0, w.from); }
  else { mesh.rotation.y = Math.PI / 2; mesh.position.set(w.at + off, 0, w.to); }
}

// light & sky per time of day, so each property feels like a different visit
const TIMES = {
  morning: { sun: [26, 22, 18], color: 0xfff0dc, power: 1.3, top: 0x6fa8dc, bottom: 0xf6e6d0, fog: 0xe4e8e4, hemi: 0.7 },
  noon: { sun: [-8, 40, 10], color: 0xffffff, power: 1.45, top: 0x3f86d6, bottom: 0xd9ecf7, fog: 0xdfe8ee, hemi: 0.7 },
  afternoon: { sun: [-22, 30, 16], color: 0xffe2b8, power: 1.5, top: 0x4f8fd0, bottom: 0xf4dcb6, fog: 0xdfe3dc, hemi: 0.65 },
  golden: { sun: [-30, 15, 8], color: 0xffc58a, power: 1.35, top: 0x5a7fc0, bottom: 0xf7c48e, fog: 0xe8d6c0, hemi: 0.6 },
};

let materialsReady = false;

export class World {
  constructor(scene, variant = { roof: 0x8a3a2a, wall: '#e8f1f2', time: 'golden', env: 3 }) {
    this.variant = variant;
    this.scene = scene;
    this.views = new Map();
    this.blockers = [];
    this.staticRoot = new THREE.Group();
    this.coreRoot = new THREE.Group();
    this.shadowDirty = true;
    this.collectTo = new THREE.Vector3(); // where picked-up items fly to (the player's hand), set each frame
    this.crates = {};
    this.targetsDirty = true;
    this.targets = [];
    this.anims = [];
    if (!materialsReady) {
      initMaterials();
      T.peel.repeat.set(0.4, 0.4);
      materialsReady = true;
    }
    M.roof.color.set(variant.roof);
    this.buildEnvironment();
    this.buildHouse();
    this.buildDrydock();
    this.setDayPhase(GOLDEN);
  }

  buildEnvironment() {
    const s = this.scene;
    const L = TIMES.golden;
    s.background = new THREE.Color(L.top);
    s.fog = new THREE.Fog(0xe9c9a4, 60, 260);
    // sky dome: gradient by day, a field of twinkling stars fading in at night
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(L.top) }, bottom: { value: new THREE.Color(L.bottom) }, night: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float night; uniform float time; varying vec3 vp;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main(){ vec3 d = normalize(vp); float h = clamp(d.y*1.6+0.05,0.0,1.0); vec3 c = mix(bottom, top, h);
          if (night > 0.01 && d.y > 0.05) { vec3 cell = floor(d * 180.0); float r = hash(cell);
            if (r > 0.996) { float tw = 0.6 + 0.4 * sin(time * 2.0 + r * 900.0); c += vec3(1.0, 0.97, 0.9) * night * tw * smoothstep(0.05, 0.3, d.y); } }
          gl_FragColor = vec4(c,1.0); }`,
    }));
    s.add(sky);
    this.sky = sky;

    this.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x6b5a45, L.hemi);
    s.add(this.hemi);
    const sun = new THREE.DirectionalLight(L.color, L.power);
    sun.position.set(...L.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    s.add(sun);
    this.sun = sun;
    // a single interior fill light (each extra light costs every lit pixel)
    this.roomLight = new THREE.PointLight(0xfff0d8, 0.5, 15, 1.2);
    this.roomLight.position.set(0, 2.7, 0);
    s.add(this.roomLight);

    // --- harbor: sea, wooden pier deck, bollards, lanterns, distant islands ---
    const plank = (base, gap) => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      for (let i = 0; i < 8; i++) {
        const v = (i * 37) % 24;
        g.fillStyle = `rgb(${base[0] + v - 10},${base[1] + v * 0.7 - 7},${base[2] + v * 0.4 - 5})`;
        g.fillRect(0, i * 32, 256, 32);
        g.fillStyle = gap;
        g.fillRect(0, i * 32, 256, 2);
        g.fillStyle = 'rgba(0,0,0,0.12)';
        for (let k = 0; k < 6; k++) g.fillRect(((i * 53 + k * 47) % 240), i * 32 + 6 + ((k * 11) % 18), 14 + (k % 3) * 10, 1);
        g.fillStyle = 'rgba(40,30,20,0.6)';
        g.fillRect(((i * 91) % 220) + 10, i * 32 + 15, 3, 3);
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const seaTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#2a6f8f';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 2;
      for (let i = 0; i < 40; i++) {
        const x = (i * 71) % 256, y = (i * 37) % 256;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(30, 30);
      return t;
    })();
    this.seaTex = seaTex;
    // sea: rolling swell in the vertex shader, a scrolling ripple normal map for the sun / moon glints
    const seaNormal = (() => {
      const N = 128;
      const c = document.createElement('canvas');
      c.width = c.height = N;
      const g = c.getContext('2d');
      const img = g.createImageData(N, N);
      const hgt = (x, y) => {
        const a = (x / N) * Math.PI * 2;
        const b = (y / N) * Math.PI * 2;
        return Math.sin(a * 3 + Math.sin(b * 2) * 1.5) * 0.5 + Math.sin(b * 5 + a * 2) * 0.3 + Math.sin(a * 7 - b * 4) * 0.2;
      };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = hgt(x + 1, y) - hgt(x - 1, y);
        const dy = hgt(x, y + 1) - hgt(x, y - 1);
        const len = Math.hypot(dx, dy, 0.6);
        const i = (y * N + x) * 4;
        img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
        img.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255;
        img.data[i + 2] = (0.6 / len * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(60, 60);
      return t;
    })();
    this.seaNormal = seaNormal;
    const seaMat = new THREE.MeshPhongMaterial({ map: seaTex, color: 0x9fd2e6, normalMap: seaNormal, normalScale: new THREE.Vector2(0.55, 0.55), shininess: 70, specular: 0x8a7a66 });
    this.seaMat = seaMat;
    this.seaTime = { value: 0 };
    seaMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.seaTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float fall = 1.0 - smoothstep(60.0, 160.0, length(position.xy));
        transformed.z += (sin(position.x * 0.32 + uTime * 1.3) * 0.07 + sin(position.y * 0.26 - uTime * 1.05) * 0.06 + sin((position.x + position.y) * 0.6 + uTime * 2.1) * 0.025) * fall;`);
    };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 120, 120), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.7;
    s.add(sea);
    // foam lapping along the pier edge
    const foamTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 32;
      const g = c.getContext('2d');
      for (let i = 0; i < 70; i++) {
        g.fillStyle = `rgba(255,255,255,${0.25 + (i % 5) * 0.12})`;
        g.beginPath();
        g.ellipse((i * 47) % 256, 8 + ((i * 13) % 16), 6 + (i % 4) * 3, 2 + (i % 3), 0, 0, Math.PI * 2);
        g.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.set(5, 1);
      return t;
    })();
    this.foamTex = foamTex;
    const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false });
    this.foamMat = foamMat;
    const foamStrip = (len, x, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), foamMat);
      m.rotation.set(-Math.PI / 2, 0, rotY);
      m.position.set(x, -0.62, z);
      s.add(m);
    };
    const fw = LOT.x1 - LOT.x0 + 1.4;
    const fd = LOT.z1 - LOT.z0 + 1.4;
    foamStrip(fw, 0, LOT.z1 + 0.6, 0);
    foamStrip(fw, 0, LOT.z0 - 0.6, Math.PI);
    foamStrip(fd, LOT.x0 - 0.6, 0, Math.PI / 2);
    foamStrip(fd, LOT.x1 + 0.6, 0, -Math.PI / 2);
    const deckTex = plank([150, 112, 76], 'rgba(30,20,12,0.7)');
    deckTex.repeat.set((LOT.x1 - LOT.x0) / 2, (LOT.z1 - LOT.z0) / 2);
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0), new THREE.MeshLambertMaterial({ map: deckTex, color: 0xffffff }));
    lot.rotation.x = -Math.PI / 2;
    lot.receiveShadow = true;
    s.add(lot);
    this.ground = lot;
    // pier edge beam + pilings under the deck
    const beamMat = new THREE.MeshLambertMaterial({ color: 0x4a3524 });
    this.staticRoot.add(Mod.box(LOT.x1 - LOT.x0 + 0.6, 0.35, 0.3, beamMat, 0, -0.18, LOT.z1 + 0.15));
    this.staticRoot.add(Mod.box(0.3, 0.35, LOT.z1 - LOT.z0, beamMat, LOT.x0 - 0.15, -0.18, 0));
    this.staticRoot.add(Mod.box(0.3, 0.35, LOT.z1 - LOT.z0, beamMat, LOT.x1 + 0.15, -0.18, 0));
    for (let x = LOT.x0; x <= LOT.x1; x += 4) for (let z = LOT.z0; z <= LOT.z1; z += 4) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.8, 8), beamMat);
      p.position.set(x, -0.9, z);
      this.staticRoot.add(p);
    }
    // mooring bollards + rope, and lantern posts along the edges
    const iron = new THREE.MeshLambertMaterial({ color: 0x2d3138 });
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0xc9b48a });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    this.lampMat = lampMat;
    this.lamps = [];
    for (let z = LOT.z0 + 2; z < LOT.z1; z += 6) for (const sx of [-1, 1]) {
      const x = sx * (LOT.x1 - 0.4);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10), iron);
      b.position.set(x, 0.28, z);
      b.castShadow = true;
      this.staticRoot.add(b);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 12), ropeMat);
      r.rotation.x = Math.PI / 2;
      r.position.set(x, 0.5, z);
      this.staticRoot.add(r);
      if (((z - LOT.z0) / 6) % 2 === 1) {
        this.staticRoot.add(Mod.box(0.09, 2.2, 0.09, iron, x, 1.1, z + 1.5));
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lampMat);
        lamp.position.set(x, 2.3, z + 1.5);
        this.staticRoot.add(lamp);
        this.lamps.push(lamp);
      }
    }
    // stacked crates & barrels for atmosphere
    const crateMat = new THREE.MeshLambertMaterial({ map: plank([170, 130, 90], 'rgba(30,20,12,0.8)'), color: 0xffffff });
    const bar = (x, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), new THREE.MeshLambertMaterial({ color: 0x6b4a2e })); m.position.set(x, 0.45, z); m.castShadow = true; this.staticRoot.add(m); };
    bar(-11.5, -17); bar(-10.7, -17.4); bar(11.6, 17); 
    this.staticRoot.add(Mod.box(1.1, 1.1, 1.1, crateMat, -11.3, 0.55, 16));
    this.staticRoot.add(Mod.box(0.8, 0.8, 0.8, crateMat, -11.1, 1.5, 16));
    // porch becomes the boathouse landing
    const deck = Mod.box(PORCH.x1 - PORCH.x0, 0.08, PORCH.z1 - PORCH.z0, new THREE.MeshLambertMaterial({ map: plank([120, 92, 64], 'rgba(30,20,12,0.7)') }), 0, 0.04, (PORCH.z0 + PORCH.z1) / 2);
    this.staticRoot.add(deck);
    this.staticRoot.add(Mod.box(PORCH.x1 - PORCH.x0 + 0.6, 0.14, PORCH.z1 - PORCH.z0 + 0.4, M.roof, 0, PORCH.roofY + 0.07, (PORCH.z0 + PORCH.z1) / 2 + 0.2));
    // welcome sign
    const sign = new THREE.Group();
    sign.position.set(5.2, 0, 18.2);
    sign.rotation.y = -0.25;
    Mod.box(0.08, 1.9, 0.08, M.oldWood, -0.6, 0.95, 0, sign);
    Mod.box(0.08, 1.9, 0.08, M.oldWood, 0.6, 0.95, 0, sign);
    this.signMat = new THREE.MeshStandardMaterial({ map: signTexture(tr('sign.forSale'), '#1f6f8b'), roughness: 0.7 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.04), [M.oldWood, M.oldWood, M.oldWood, M.oldWood, this.signMat, M.oldWood]);
    board.position.y = 1.45;
    board.castShadow = true;
    sign.add(board);
    s.add(sign);
    // moored wooden boats alongside the pier (the old hull paint matches what the player scrapes off)
    const hullGeo = hullGeometry;
    const hullPaint = new THREE.MeshStandardMaterial({ map: T.peel, roughness: 1 });
    hullPaint.map = T.peel.clone();
    hullPaint.map.needsUpdate = true;
    hullPaint.map.repeat.set(0.35, 0.35);
    const keelMat = new THREE.MeshLambertMaterial({ color: 0x6e2a1f });
    const makeBoat = (L, W, Hh, cabin) => {
      const b = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo(L, W, Hh), hullPaint);
      hull.castShadow = true;
      b.add(hull);
      const bottom = new THREE.Mesh(hullGeo(L * 0.98, W * 0.98, Hh * 0.5), keelMat);
      bottom.position.y = -Hh * 0.28;
      b.add(bottom);
      const deck = Mod.box(L * 0.8, 0.06, W * 0.7, new THREE.MeshLambertMaterial({ map: plank([140, 105, 72], 'rgba(30,20,12,0.7)') }), -L * 0.05, Hh / 2 - 0.05, 0, b);
      deck.castShadow = false;
      Mod.box(L * 0.92, 0.1, 0.08, beamMat, 0, Hh / 2 + 0.03, W * 0.42, b);
      Mod.box(L * 0.92, 0.1, 0.08, beamMat, 0, Hh / 2 + 0.03, -W * 0.42, b);
      if (cabin) {
        const c = Mod.box(L * 0.3, 1.1, W * 0.6, M.hullWood, -L * 0.12, Hh / 2 + 0.55, 0, b);
        c.castShadow = true;
        Mod.box(L * 0.34, 0.08, W * 0.7, keelMat, -L * 0.12, Hh / 2 + 1.14, 0, b);
        for (const zz of [W * 0.301, -W * 0.301]) {
          const port = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 16), ringMat2);
          port.position.set(-L * 0.12, Hh / 2 + 0.6, zz);
          b.add(port);
        }
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 8), beamMat);
        mast.position.set(L * 0.12, Hh / 2 + 2.25, 0);
        b.add(mast);
      }
      return b;
    };
    const ringMat2 = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.6, roughness: 0.4 });
    this.boats = [];
    const big = makeBoat(7.5, 2.6, 1.4, true);
    big.position.set(1.5, -0.15, LOT.z1 + 2.1);
    big.rotation.y = 0.04;
    s.add(big);
    this.boats.push({ obj: big, ph: 0 });
    const small = makeBoat(3.6, 1.4, 0.7, false);
    small.position.set(LOT.x0 - 1.6, -0.6, 8);
    small.rotation.y = -Math.PI / 2 + 0.15;
    s.add(small);
    this.boats.push({ obj: small, ph: 1.7 });
    // mooring lines from bollards to the big boat
    for (const dx of [-1.2, 1.2]) {
      const a = new THREE.Vector3(dx * 1.4, 0.1, LOT.z1 + 0.05);
      const c = new THREE.Vector3(1.5 + dx * 2.4, 0.5, LOT.z1 + 1.2);
      const mid = a.clone().lerp(c, 0.5); mid.y -= 0.25;
      this.staticRoot.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, c), 10, 0.025, 4), ropeMat));
    }
    // distant islands + lighthouse
    const R = (() => { let a = this.variant.env || 3; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x3f5a52, fog: true });
    for (let i = 0; i < 9; i++) {
      const ang = -0.9 + i * 0.5 + R() * 0.2;
      const d = 150 + R() * 70;
      const m = new THREE.Mesh(new THREE.ConeGeometry(14 + R() * 18, 10 + R() * 14, 7), rockMat);
      m.position.set(Math.sin(ang) * d, 3, -Math.cos(ang) * d);
      s.add(m);
    }
    const lh = new THREE.Group();
    lh.position.set(46, -0.7, -60);
    const lhB = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 14, 10), new THREE.MeshLambertMaterial({ color: 0xf2ece0 }));
    lhB.position.y = 7;
    lh.add(lhB);
    const lhT = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 10), new THREE.MeshLambertMaterial({ color: 0xc0392b }));
    lhT.position.y = 14.6;
    lh.add(lhT);
    const lhL = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), lampMat);
    lhL.position.y = 15.8;
    lh.add(lhL);
    // the lighthouse sweeps a soft beam across the bay after dusk
    const beamGeo = new THREE.ConeGeometry(5, 60, 16, 1, true);
    beamGeo.translate(0, -30, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beam.position.y = 15.8;
    this.beam.visible = false;
    lh.add(this.beam);
    s.add(lh);
    // glow halos around every lantern (and the lighthouse lamp) at night
    const haloTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(255,230,170,1)');
      gr.addColorStop(0.35, 'rgba(255,200,120,0.45)');
      gr.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.haloMat = haloMat;
    this.halos = new THREE.Group();
    for (const l of this.lamps) {
      const h = new THREE.Sprite(haloMat);
      h.position.copy(l.position);
      h.scale.setScalar(1.8);
      this.halos.add(h);
    }
    const lhHalo = new THREE.Sprite(haloMat);
    lhHalo.position.set(46, 15.1, -60);
    lhHalo.scale.setScalar(9);
    this.halos.add(lhHalo);
    this.halos.visible = false;
    s.add(this.halos);
    this.buildWildlife();
    // no trees or sheds any more: colliders are only the crates/barrels
    this.treeBoxes = [
      { x0: -11.9, x1: -10.7, z0: 15.4, z1: 16.6 },
      { x0: -11.9, x1: -10.3, z0: -17.8, z1: -16.6 },
    ];
    this.shedBox = { x0: 11.2, x1: 12, z0: 16.6, z1: 17.4 };
  }

  buildHouse() {
    const s = this.scene;
    const H = HOUSE.h;
    // subfloor & foundation
    // subfloor shows where boards were pulled up; it and the foundation stay just below the floor boards (y 0.02–0.03)
    const sub = Mod.box(HOUSE.x1 - HOUSE.x0, 0.06, HOUSE.z1 - HOUSE.z0, M.concrete, 0, -0.025, 0);
    this.staticRoot.add(sub);
    const base = Mod.box(HOUSE.x1 - HOUSE.x0 + 0.3, 0.12, HOUSE.z1 - HOUSE.z0 + 0.3, M.concrete, 0, -0.065, 0);
    this.staticRoot.add(base);
    // intact floor & ceiling sections
    const brokenF = new Set();
    const brokenC = new Set();
    this.pendingSections = { brokenF, brokenC };

    // walls: extruded cores + paintable skins
    this.wallSkins = {};
    for (const w of WALLS) {
      const core = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape(w, false), { depth: HOUSE.t, bevelEnabled: false }), M.plaster);
      if (w.axis === 'x') core.position.set(w.from, 0, w.at - HOUSE.t / 2);
      else { core.rotation.y = -Math.PI / 2; core.position.set(w.at + HOUSE.t / 2, 0, w.from); }
      core.castShadow = true;
      core.receiveShadow = true;
      this.coreRoot.add(core);
      for (const side of [1, -1]) {
        const geo = new THREE.ShapeGeometry(wallShape(w, side > 0 ? (w.axis === 'z') : (w.axis === 'x')));
        const baseMat = new THREE.MeshStandardMaterial({ color: BARE.clone(), map: T.planks, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 });
        const baseM = new THREE.Mesh(geo, baseMat);
        placeOnWall(baseM, w, side, HOUSE.t / 2 + 0.004);
        baseM.receiveShadow = true;
        const peelMat = new THREE.MeshStandardMaterial({ map: T.peel, alphaMap: T.noise, alphaTest: 0.001, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
        const peel = new THREE.Mesh(geo, peelMat);
        placeOnWall(peel, w, side, HOUSE.t / 2 + 0.008);
        peel.receiveShadow = true;
        const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: T.noise, alphaTest: 0.999, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
        const paint = new THREE.Mesh(geo, paintMat);
        placeOnWall(paint, w, side, HOUSE.t / 2 + 0.006);
        paint.receiveShadow = true;
        paint.visible = false;
        s.add(baseM, peel, paint);
        this.wallSkins[`wall_${w.id}_${side > 0 ? 'p' : 'n'}`] = { base: baseM, peel, paint };
      }
    }
    // finishing trim: wooden thresholds in doorways, corner boards and a plinth along the outer walls
    const t = HOUSE.t;
    for (const w of WALLS) {
      const doors = w.openings.filter((o) => o.kind === 'door');
      for (const o of doors) {
        const [x, , z] = wallPoint(w, o.c, 0);
        const th = Mod.box(w.axis === 'x' ? DOOR.w + 0.12 : t + 0.14, 0.04, w.axis === 'x' ? t + 0.14 : DOOR.w + 0.12, M.walnut, x, 0.02, z);
        th.castShadow = false;
        this.staticRoot.add(th);
      }
      if (!w.out) continue;
      // plinth pieces between doorways, just proud of the wall face
      let cur = w.from;
      const cuts = doors.map((o) => [o.c - DOOR.w / 2 - 0.07, o.c + DOOR.w / 2 + 0.07]).sort((a, b) => a[0] - b[0]);
      cuts.push([w.to, w.to]);
      for (const [c0, c1] of cuts) {
        if (c0 - cur > 0.05) {
          const mid = (cur + c0) / 2;
          const len = c0 - cur;
          const [x, , z] = wallPoint(w, mid, 0, (t / 2 + 0.025) * w.out);
          const pl = Mod.box(w.axis === 'x' ? len : 0.05, 0.2, w.axis === 'x' ? 0.05 : len, M.charcoal, x, 0.1, z);
          pl.castShadow = false;
          this.staticRoot.add(pl);
        }
        cur = c1;
      }
    }
    for (const x of [HOUSE.x0 - t / 2, HOUSE.x1 + t / 2]) {
      for (const z of [HOUSE.z0 - t / 2, HOUSE.z1 + t / 2]) this.staticRoot.add(Mod.box(0.16, H, 0.16, M.white, x, H / 2, z));
    }
    // barrel-vault boathouse roof: curved corrugated shell with a wooden underside fascia
    const ov = 0.6;
    const inner = HOUSE.t / 2;
    const half = (HOUSE.z1 - HOUSE.z0) / 2 + ov;
    const rise = 2.1;
    const arc = (k) => { const u = -1 + 2 * k; return [u * half, H + rise * (1 - u * u)]; };
    const shell = new THREE.Shape();
    shell.moveTo(HOUSE.z0 - ov, H - 0.25);
    shell.lineTo(HOUSE.z0 + inner, H - 0.25);
    shell.lineTo(HOUSE.z0 + inner, H + 0.07);
    shell.lineTo(HOUSE.z1 - inner, H + 0.07);
    shell.lineTo(HOUSE.z1 - inner, H - 0.25);
    shell.lineTo(HOUSE.z1 + ov, H - 0.25);
    for (let k = 24; k >= 0; k--) { const [z, y] = arc(k / 24); shell.lineTo(z, y); }
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shell, { depth: HOUSE.x1 - HOUSE.x0 + 2 * ov, bevelEnabled: false, curveSegments: 4 }), M.roof);
    roof.rotation.y = Math.PI / 2;
    roof.position.set(HOUSE.x0 - ov, 0, 0);
    roof.castShadow = true;
    this.staticRoot.add(roof);
    // corrugation ribs over the vault
    for (let x = HOUSE.x0 - ov + 0.3; x < HOUSE.x1 + ov; x += 0.7) {
      const pts = [];
      for (let k = 0; k <= 20; k++) { const [z, y] = arc(k / 20); pts.push(new THREE.Vector3(x, y + 0.04, z)); }
      const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.035, 4, false), M.roof);
      this.staticRoot.add(rib);
    }
    // arched end walls under the vault, clad in the same weathered planks
    const gable = new THREE.Shape();
    gable.moveTo(HOUSE.z0, H);
    for (let k = 0; k <= 24; k++) {
      const u = -1 + 2 * (k / 24);
      const z = u * (HOUSE.z1 - HOUSE.z0) / 2;
      const y = H + (rise - 0.15) * Math.max(0, 1 - ((z * z) / (half * half)));
      gable.lineTo(z, y);
    }
    gable.lineTo(HOUSE.z0, H);
    for (const x of [HOUSE.x0, HOUSE.x1]) {
      const g = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: HOUSE.t, bevelEnabled: false }), M.hullWood);
      g.rotation.y = Math.PI / 2;
      g.scale.x = -1;
      g.position.set(x - HOUSE.t / 2, 0, 0);
      g.castShadow = true;
      this.staticRoot.add(g);
    }
    // round porthole vents in each arch
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.6, roughness: 0.4 });
    for (const x of [HOUSE.x0 - HOUSE.t / 2 - 0.02, HOUSE.x1 + HOUSE.t / 2 + 0.02]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 20), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(x, H + 1.0, 0);
      this.staticRoot.add(ring);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), M.glass);
      glass.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
      glass.position.set(x, H + 1.0, 0);
      this.staticRoot.add(glass);
    }
    // ceiling slab blocks light & rays from above
    const slab = Mod.box(HOUSE.x1 - HOUSE.x0, 0.05, HOUSE.z1 - HOUSE.z0, M.plaster, 0, H + 0.03, 0);
    this.staticRoot.add(slab);
  }

  /** The restorable boat, hauled out on a timber cradle on the outer pier. Each hull side is a task. */
  buildDrydock() {
    const D = DRYDOCK;
    const s = this.scene;
    const root = new THREE.Group();
    root.position.set(D.x, D.keelY + D.H / 2, D.z);
    s.add(root);
    this.drydockRoot = root;
    const g = hullGeometry(D.L, D.W, D.H);
    const timber = new THREE.MeshLambertMaterial({ color: 0x5a4130 });
    // ends, keel and gunwale top: plain weathered wood (not a job)
    const rest = new THREE.Mesh(subGeometry(g, [0, 1, 3]), new THREE.MeshLambertMaterial({ color: 0x6e2a1f }));
    rest.castShadow = true;
    root.add(rest);
    const deck = Mod.box(D.L * 0.82, 0.06, D.W * 0.66, M.hullWood, -D.L * 0.05, D.H / 2 - 0.06, 0);
    root.add(deck);
    for (const zs of [1, -1]) Mod.box(D.L * 0.9, 0.1, 0.08, timber, 0, D.H / 2 + 0.03, zs * D.W * 0.41, root);
    // cradle: two V-shaped timber stands and keel blocks
    for (const x of [-D.L * 0.28, D.L * 0.22]) {
      Mod.box(0.25, D.keelY, 0.3, timber, D.x + x, D.keelY / 2, D.z, s);
      for (const zs of [1, -1]) {
        const arm = Mod.box(0.18, 1.1, 0.18, timber, D.x + x, 0.55, D.z + zs * D.W * 0.42, s);
        arm.rotation.x = zs * 0.32;
      }
      Mod.box(0.22, 0.12, D.W * 1.1, timber, D.x + x, 0.06, D.z, s);
    }
    // paint tins and a ladder for flavour
    const tin = new THREE.MeshLambertMaterial({ color: 0x2f5d73 });
    for (const [x, z] of [[D.L / 2 + 0.6, D.z - 0.4], [D.L / 2 + 0.85, D.z - 0.1]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12), tin);
      m.position.set(D.x + x, 0.13, z);
      s.add(m);
    }
    // algae & barnacle growth, densest near the old waterline
    const algae = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const q = c.getContext('2d');
      const gr = q.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#4d6a3a');
      gr.addColorStop(1, '#2c4226');
      q.fillStyle = gr;
      q.fillRect(0, 0, 256, 256);
      // hanging weed streaks
      for (let k = 0; k < 70; k++) {
        const x = (k * 37) % 256, y = (k * 89) % 200;
        q.fillStyle = k % 2 ? 'rgba(90,120,60,0.45)' : 'rgba(20,35,20,0.4)';
        q.fillRect(x, y, 2 + (k % 3), 25 + (k % 5) * 12);
      }
      // soft blotches
      for (let k = 0; k < 60; k++) {
        q.fillStyle = 'rgba(110,130,70,0.25)';
        q.beginPath();
        q.ellipse((k * 137) % 256, (k * 59) % 256, 8 + (k % 7) * 2, 4 + (k % 4), 0, 0, Math.PI * 2);
        q.fill();
      }
      // a few barnacle clusters
      for (let k = 0; k < 24; k++) {
        const x = (k * 71) % 256, y = 120 + ((k * 173) % 130);
        q.fillStyle = '#b9b19c';
        q.beginPath(); q.arc(x, y, 2.5 + (k % 2), 0, Math.PI * 2); q.fill();
        q.fillStyle = '#5d584c';
        q.beginPath(); q.arc(x, y, 1, 0, Math.PI * 2); q.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(D.L / 1.5, D.H / 1.5);
      return t;
    })();
    const peelTex = T.peel.clone();
    peelTex.needsUpdate = true;
    peelTex.repeat.set(D.L * 0.4, D.H * 0.4);
    const planks = T.planks.clone();
    planks.needsUpdate = true;
    planks.repeat.set(D.L * 0.62, D.H * 0.62);
    this.hullSkins = {};
    for (const { id, side } of hullSides()) {
      const geo = subGeometry(g, [side > 0 ? 4 : 5]);
      const mk = (mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };
      const base = mk(new THREE.MeshStandardMaterial({ color: BARE.clone(), map: planks, roughness: 0.85 }));
      base.castShadow = true;
      const paint = mk(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
      paint.visible = false;
      const peel = mk(new THREE.MeshStandardMaterial({ map: peelTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }));
      const growth = mk(new THREE.MeshStandardMaterial({ map: algae, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
      // growth starts below a ragged line about two thirds up the hull
      const algaeSurf = new Surface(D.L, D.H, [], true);
      for (let u = 0; u <= D.L; u += 0.25) algaeSurf.erase(u, D.H - 0.05, 0.32 + ((u * 7) % 3) * 0.06, 1.2);
      useMask(growth.material, algaeSurf, 1, 1);
      this.hullSkins[id] = { base, paint, peel, growth, algaeSurf };
    }
  }

  /** Sponge (algae), scraper (old paint) or roller (new coat) on one hull side. Returns coverage 0..1. */
  brushHull(t, uv, tool, amount, color) {
    const v = this.views.get(t.id);
    const k = v.skin;
    const D = DRYDOCK;
    const u = uv.x * D.L;
    const w = uv.y * D.H;
    if (tool === 'sponge') {
      k.algaeSurf.erase(u, w, 0.7, amount);
      return k.algaeSurf.coverage();
    }
    if (tool === 'scraper') {
      if (!k.peelSurf) {
        k.peelSurf = new Surface(D.L, D.H, [], true);
        useMask(k.peel.material, k.peelSurf, 1, 1);
      }
      k.peelSurf.erase(u, w, 0.75, amount);
      return k.peelSurf.coverage();
    }
    if (!k.paintSurf) {
      k.paintSurf = new Surface(D.L, D.H, [], false);
      useMask(k.paint.material, k.paintSurf, 1, 1);
    }
    k.paint.material.color.set(color);
    k.paint.visible = true;
    k.paintSurf.paint(u, w, 0.75, amount);
    return k.paintSurf.coverage();
  }

  /** Create the visual for each task. */
  addTasks(tasks) {
    const usedF = new Set(tasks.filter((t) => t.part === 'floor').map((t) => t.rect.join()));
    const usedC = new Set(tasks.filter((t) => t.part === 'ceiling').map((t) => t.rect.join()));
    for (const r of ROOM_SECTIONS) {
      if (!usedF.has(r.join())) {
        this.staticRoot.add(Mod.floorModel(r, false));
      }
      if (!usedC.has(r.join())) this.staticRoot.add(Mod.ceilingModel(r, false));
      // white cornice where the ceiling meets a wall (open-plan section joins get none)
      const [x0, x1, z0, z1] = r;
      const cy = HOUSE.h - 0.065;
      const inset = HOUSE.t / 2 + 0.045;
      const nearD = z1 <= 0; // the kitchen/bedroom partition at x = 0
      const addTrim = (w, d, x, z) => { const m = Mod.box(w, 0.09, d, M.trim, x, cy, z); m.castShadow = false; this.staticRoot.add(m); };
      if (x0 === HOUSE.x0 || (x0 === 0 && nearD)) addTrim(0.09, z1 - z0, x0 + inset, (z0 + z1) / 2);
      if (x1 === HOUSE.x1 || (x1 === 0 && nearD)) addTrim(0.09, z1 - z0, x1 - inset, (z0 + z1) / 2);
      addTrim(x1 - x0, 0.09, (x0 + x1) / 2, z0 + inset);
      addTrim(x1 - x0, 0.09, (x0 + x1) / 2, z1 - inset);
    }
    // everything this house doesn't need fixing is already in good shape
    const ids = new Set(tasks.map((t) => t.id));
    for (const slot of partSlots()) {
      if (ids.has(slot.id) || slot.part === 'floor' || slot.part === 'ceiling') continue;
      this.staticRoot.add(this.partModel(slot, false));
    }
    for (const side of wallSides()) {
      if (ids.has(side.id)) continue;
      const skin = this.wallSkins[side.id];
      skin.peel.visible = false;
      skin.base.material.color.set(this.variant.wall);
    }
    const trash = tasks.filter((t) => t.kind === 'trash');
    this.trashShadows = Mod.blobShadowBatch(trash.length);
    this.trashShadows.count = trash.length;
    this.scene.add(this.trashShadows);
    for (const t of tasks) this.views.set(t.id, this.createView(t));
    for (const t of tasks) this.refresh(t, true);
    Mod.mergeStatic(this.staticRoot, this.scene);
    const cores = this.coreRoot.children.slice();
    Mod.mergeStatic(this.coreRoot, this.scene); // drawn as one mesh...
    // ...but rays test the separate wall pieces: each has a tight bounding sphere, so most are skipped at once
    this.blockers = cores;
    this.staticRoot = this.coreRoot = null;
  }

  createView(t) {
    const s = this.scene;
    const v = { t };
    const tag = (obj) => obj.traverse((o) => { if (o.isMesh || o.isInstancedMesh || o.isSprite) o.userData.taskId = t.id; });
    if (t.kind === 'trash') {
      v.obj = Mod.trashModel(t.v);
      v.obj.position.set(...t.pos);
      v.obj.rotation.y = t.rot;
      s.add(v.obj);
      tag(v.obj);
      v.shadowIdx = this.trashShadowN = (this.trashShadowN ?? -1) + 1;
      this.setTrashShadow(v, t, true);
    } else if (t.kind === 'grass') {
      const n = 90;
      const im = new THREE.InstancedMesh(Mod.crossQuadGeometry(1.15, 1, 3), Mod.foliageMaterial(t.id.endsWith('1') || t.id.endsWith('3') || t.id.endsWith('5') ? 'grass_b' : 'grass_a', 0xf0f0e6), n);
      im.receiveShadow = true;
      v.blades = [];
      for (let i = 0; i < n; i++) {
        // denser in the middle, thinning out at the rim so patches blend into the lawn
        const rx = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const rz = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const edge = Math.max(Math.abs(rx), Math.abs(rz));
        v.blades.push({ x: rx * GRASS_SIZE[0] * 0.62, z: rz * GRASS_SIZE[1] * 0.62, h: (0.8 + Math.random() * 0.5) * (1 - edge * 0.35), s: 0.75 + Math.random() * 0.5, ry: Math.random() * 6, cut: 0 });
      }
      im.position.set(...t.pos);
      v.im = im;
      s.add(im);
      v.hit = new THREE.Mesh(new THREE.BoxGeometry(GRASS_SIZE[0], 1.0, GRASS_SIZE[1]), new THREE.MeshBasicMaterial({ visible: false }));
      v.hit.position.set(t.pos[0], 0.5, t.pos[2]);
      v.hit.userData.taskId = t.id;
      s.add(v.hit);
      v.lastH = -1;
      v.cutDecal = null;
    } else if (t.kind === 'stain') {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(t.size, t.size), new THREE.MeshStandardMaterial({ map: T.stain, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.rotation.set(-Math.PI / 2, 0, t.rot);
      m.position.set(...t.pos);
      m.receiveShadow = true;
      v.obj = m;
      s.add(m);
      tag(m);
    } else if (t.kind === 'wall') {
      v.skin = this.wallSkins[t.id];
      tag(v.skin.base);
      tag(v.skin.peel);
    } else if (t.kind === 'hull') {
      v.skin = this.hullSkins[t.id];
      for (const m of [v.skin.base, v.skin.paint, v.skin.peel, v.skin.growth]) tag(m);
    } else {
      this.createPartView(t, v);
      tag(v.broken);
      tag(v.ghost);
      tag(v.fresh);
    }
    return v;
  }

  /** Model of a part slot, broken or new. */
  partModel(t, broken) {
    const wall = t.wall && WALLS.find((w) => w.id === t.wall);
    switch (t.part) {
      case 'fence': return Mod.fenceModel(t.a, t.b, broken);
      case 'post': { const g = Mod.postModel(broken); g.position.set(...t.pos); return g; }
      case 'window': return Mod.windowModel(wall, t.c, broken);
      case 'door': return Mod.doorModel(wall, t.c, broken);
      case 'decor': { const g = Mod.decorModel(t.v, broken); g.position.set(...t.pos); g.rotation.y = t.rot; return g; }
      case 'furniture': { const g = Mod.furnitureModel(t.v, broken); g.position.set(...t.pos); g.rotation.y = t.rot; return g; }
      case 'floor': return Mod.floorModel(t.rect, broken);
      default: return Mod.ceilingModel(t.rect, broken);
    }
  }

  createPartView(t, v) {
    const s = this.scene;
    const wall = t.wall && WALLS.find((w) => w.id === t.wall);
    const build = (broken) => this.partModel(t, broken);
    // one mesh per material per model keeps draw calls low
    v.broken = this.chunked(build(true), strikesFor(t));
    v.fresh = Mod.compactGroup(build(false));
    v.install = INSTALL_MODE[t.part] || 'push';
    if (v.install !== 'push') {
      // wrap the new part in a pivot at its foot (grow) or its x0 edge (spread) so each blow builds it in place
      const bb = new THREE.Box3().setFromObject(v.fresh);
      const pivot = v.install === 'grow'
        ? new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2)
        : new THREE.Vector3(bb.min.x, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2);
      const wrap = new THREE.Group();
      wrap.position.copy(pivot);
      v.fresh.position.sub(pivot);
      wrap.add(v.fresh);
      v.fresh = wrap;
    }
    s.add(v.broken, v.fresh);
    v.brokenPos = v.broken.position.clone();
    v.brokenRot = v.broken.rotation.clone();
    v.freshPos = v.fresh.position.clone();
    v.offset = installOffset(t, wall);
    // ghost marks where the replacement goes
    if (wall) {
      const o = openingSize({ kind: t.part });
      const [x, , z] = wallPoint(wall, t.c, 0);
      v.ghost = Mod.ghostBox(o.w, o.h, 0.3);
      v.ghost.position.set(x, o.y0 + o.h / 2, z);
      if (wall.axis === 'z') v.ghost.rotation.y = Math.PI / 2;
    } else {
      const bb = new THREE.Box3().setFromObject(v.fresh);
      const size = bb.getSize(new THREE.Vector3());
      const c = bb.getCenter(new THREE.Vector3());
      v.ghost = Mod.ghostBox(Math.max(size.x, 0.12), Math.max(size.y, 0.06), Math.max(size.z, 0.12));
      v.ghost.position.copy(c);
    }
    s.add(v.ghost);
    v.hitBox = new THREE.Mesh(v.ghost.children[0].geometry, new THREE.MeshBasicMaterial({ visible: false }));
    v.hitBox.scale.copy(v.ghost.children[0].scale);
    v.hitBox.position.copy(v.ghost.position);
    v.hitBox.rotation.copy(v.ghost.rotation);
    v.hitBox.userData.taskId = t.id;
    s.add(v.hitBox);
  }

  /** Split a model's top-level pieces into `k` groups (last-built pieces first) that can be pried off one by one. */
  chunked(g, k) {
    const kids = [...g.children].reverse();
    const n = Math.min(k, kids.length);
    const chunks = [];
    for (let i = 0; i < n; i++) chunks.push(new THREE.Group());
    kids.forEach((c, i) => chunks[Math.floor((i * n) / kids.length)].add(c));
    for (const c of chunks) { Mod.compactGroup(c); g.add(c); }
    g.userData.chunks = chunks;
    return g;
  }

  // ---------- hands-on work at the aim point ----------
  wallSurfaces(t) {
    const v = this.views.get(t.id);
    if (v.holes) return v;
    const w = WALLS.find((x) => `wall_${x.id}_p` === t.id || `wall_${x.id}_n` === t.id);
    const L = w.to - w.from;
    const mirror = t.side > 0 ? w.axis === 'z' : w.axis === 'x';
    v.L = L;
    v.holes = w.openings.map((o) => {
      const sz = openingSize(o);
      let u0 = o.c - w.from - sz.w / 2;
      let u1 = u0 + sz.w;
      if (mirror) [u0, u1] = [L - u1, L - u0];
      return { u0, u1, v0: sz.y0, v1: sz.y0 + sz.h };
    });
    return v;
  }

  /** Scrape (scraper) or paint (roller) a wall where the ray hit it. Returns coverage 0..1. */
  brushWall(t, uv, tool, amount, color) {
    const v = this.wallSurfaces(t);
    const { peel, paint } = v.skin;
    if (tool === 'scraper') {
      if (!v.peelSurf) {
        v.peelSurf = new Surface(v.L, HOUSE.h, v.holes, true);
        useMask(peel.material, v.peelSurf, 1 / v.L, 1 / HOUSE.h);
      }
      v.peelSurf.erase(uv.x, uv.y, 0.95, amount); // wide blade: a few sweeps clear a wall
      return v.peelSurf.coverage();
    }
    if (!v.paintSurf) {
      v.paintSurf = new Surface(v.L, HOUSE.h, v.holes, false);
      useMask(paint.material, v.paintSurf, 1 / v.L, 1 / HOUSE.h);
    }
    paint.material.color.set(color);
    paint.visible = true;
    v.paintSurf.paint(uv.x, uv.y, 0.95, amount); // wide roller: a few strokes coat a wall
    return v.paintSurf.coverage();
  }

  /** Scrub a floor stain where the ray hit it. */
  brushStain(t, uv, amount) {
    const v = this.views.get(t.id);
    if (!v.surf) {
      v.surf = new Surface(t.size, t.size, [], true);
      useMask(v.obj.material, v.surf, 1, 1);
    }
    v.surf.erase(uv.x * t.size, uv.y * t.size, 0.5, amount);
    return v.surf.coverage();
  }

  /** Mow the clumps around a world point. Returns the share of clumps cut. */
  mowAt(t, point, r, amount) {
    const v = this.views.get(t.id);
    const lx = point.x - t.pos[0];
    const lz = point.z - t.pos[2];
    let cut = 0;
    let changed = false;
    for (const b of v.blades) {
      const d = Math.hypot(b.x - lx, b.z - lz) / r;
      if (d < 1 && b.cut < 1) {
        b.cut = Math.min(1, b.cut + amount * (1 - d * 0.5));
        changed = true;
      }
      if (b.cut >= 1) cut++;
    }
    if (changed) {
      this.updateBlades(v);
      // reveal clean deck planks along the cutter's path
      const turf = this.mowedTurf(t);
      turf.surf.paint(lx + turf.w / 2, turf.h / 2 - lz, r * 0.9, amount * 1.4);
    }
    return cut / v.blades.length;
  }

  updateBlades(v) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    v.blades.forEach((b, i) => {
      q.setFromAxisAngle(up, b.ry);
      const gone = b.cut >= 1;
      const h = gone ? 0 : b.h * (1 - b.cut * 0.75);
      m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(gone ? 0 : b.s, h, gone ? 0 : b.s));
      v.im.setMatrixAt(i, m);
    });
    v.im.instanceMatrix.needsUpdate = true;
    v.im.visible = v.blades.some((b) => b.cut < 1);
  }

  /** Freshly scrubbed deck planks under a seaweed patch, revealed by a mask wherever the cutter has passed. */
  mowedTurf(t) {
    const v = this.views.get(t.id);
    if (v.turf) return v.turf;
    const [w, h] = [GRASS_SIZE[0] * 1.25, GRASS_SIZE[1] * 1.25];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: T.mowed, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.set(-Math.PI / 2, 0, 0);
    m.position.set(t.pos[0], 0.012, t.pos[2]);
    m.receiveShadow = true;
    v.turf = { mesh: m, surf: new Surface(w, h, [], false), w, h };
    useMask(m.material, v.turf.surf, 1, 1);
    this.scene.add(m);
    return v.turf;
  }

  /** Upload brushed canvases once per frame. */
  flushSurfaces() {
    for (const v of this.views.values()) {
      if (v.peelSurf) v.peelSurf.flush();
      if (v.paintSurf) v.paintSurf.flush();
      if (v.surf) v.surf.flush();
      if (v.turf) v.turf.surf.flush();
    }
  }

  /** Sync a task's visuals with its state. */
  refresh(t, initial = false, previewColor = null) {
    const v = this.views.get(t.id);
    if (!v) return;
    if (t.kind === 'part' || t.kind === 'trash') this.shadowDirty = true;
    const f = taskFraction(t);
    if (t.kind === 'trash') {
      if (isDone(t) && v.obj.visible) {
        this.setTrashShadow(v, t, false);
        if (initial) v.obj.visible = false;
        else {
          // picked up: a quick lift off the ground, then it flies into the player's hand (bottom-right of view)
          const p0 = v.obj.position.clone();
          const lift = p0.clone();
          lift.y += 0.35;
          this.animate(0.42, (k) => {
            if (k < 0.3) {
              const e = k / 0.3;
              v.obj.position.lerpVectors(p0, lift, 1 - (1 - e) * (1 - e));
              v.obj.rotation.z = e * 0.4;
            } else {
              const e = (k - 0.3) / 0.7;
              v.obj.position.lerpVectors(lift, this.collectTo, e * e);
              v.obj.scale.setScalar(1 - e * 0.75);
            }
          }, () => { v.obj.visible = false; });
        }
        this.targetsDirty = true;
      }
    } else if (t.kind === 'grass') {
      if (v.lastH < 0 || (isDone(t) && v.lastH !== 1)) {
        // first draw, or step finished: tidy up the last stragglers
        v.lastH = isDone(t) ? 1 : 0;
        if (isDone(t)) {
          for (const b of v.blades) b.cut = 1;
          // the whole patch becomes neat striped turf; the hit area lies flat so it never hides other jobs
          const turf = this.mowedTurf(t);
          turf.surf.g.fillStyle = '#fff';
          turf.surf.g.fillRect(0, 0, turf.surf.canvas.width, turf.surf.canvas.height);
          turf.surf.dirty = true;
          v.hit.scale.y = 0.05;
          v.hit.position.y = 0.03;
        }
        this.updateBlades(v);
      }
      if (isDone(t)) this.targetsDirty = true;
    } else if (t.kind === 'stain') {
      v.obj.visible = f < 1;
      if (isDone(t)) this.targetsDirty = true;
    } else if (t.kind === 'hull') {
      const k = v.skin;
      const P = PAINT_STEP.hull;
      k.growth.visible = t.stage === 0;
      k.peel.visible = t.stage <= 1;
      k.base.material.color.copy(t.stage > P ? tmpC.set(t.color || '#e8f1f2') : BARE);
      if (k.paintSurf && t.stage > P && (t.stage !== v.hullStage || t.color !== v.hullColor)) {
        k.paintSurf.dispose();
        k.paintSurf = null;
        k.paint.material.alphaMap = null;
        k.paint.material.needsUpdate = true;
      }
      k.paint.visible = !!k.paintSurf;
      if (t.stage >= 2 && k.peelSurf) { k.peelSurf.dispose(); k.peelSurf = null; }
      v.hullStage = t.stage;
      v.hullColor = t.color;
    } else if (t.kind === 'wall') {
      const { base, peel, paint } = v.skin;
      peel.visible = t.stage === 0;
      base.material.color.copy(t.stage >= 2 ? tmpC.set(t.color || '#e8f1f2') : BARE);
      // a finished coat (or repaint) becomes the wall colour; the stroke layer starts clean again
      if (v.paintSurf && (t.stage !== v.wallStage || t.color !== v.wallColor) && t.stage >= 2) {
        v.paintSurf.dispose();
        v.paintSurf = null;
        paint.material.alphaMap = null;
        paint.material.needsUpdate = true;
      }
      paint.visible = !!v.paintSurf;
      if (t.stage >= 1 && v.peelSurf) { v.peelSurf.dispose(); v.peelSurf = null; }
      v.wallStage = t.stage;
      v.wallColor = t.color;
    } else {
      const stage = t.stage;
      const was = v.stage;
      v.stage = stage;
      v.broken.visible = stage === 0;
      v.ghost.visible = stage === 1;
      v.fresh.visible = stage >= 2 || (stage === 1 && t.progress > 0);
      const p = t.progress;
      const chunks = v.broken.userData.chunks;
      if (stage === 0) {
        // prying: one more piece comes away with every blow, the rest jolts loose
        const n = Math.round(p * strikesFor(t));
        const gone = Math.floor((n * chunks.length) / strikesFor(t));
        chunks.forEach((c, i) => {
          if (i < gone && c.visible && !c.userData.flying) this.flyOff(c);
          if (i >= gone && initial) c.visible = true;
        });
        if (!initial && n !== v.lastStrike && n > 0) this.jolt(v.broken, v.brokenPos, v.brokenRot, n / strikesFor(t));
        v.lastStrike = n;
      } else if (stage === 1) {
        // installing: each blow knocks the new part a step further into its slot
        if (v.install === 'push') {
          const target = v.freshPos.clone().addScaledVector(v.offset, 1 - p);
          const from = v.fresh.position.clone();
          if (initial || from.distanceTo(target) < 1e-4) v.fresh.position.copy(target);
          else this.animate(0.14, (k) => { v.fresh.position.lerpVectors(from, target, 1 - (1 - k) * (1 - k)); });
        } else {
          // grows up from the floor (or spreads across the room) a step per blow, never hanging in the air
          const axis = v.install === 'grow' ? 'y' : 'x';
          const to = 0.12 + 0.88 * p;
          const from = v.installP > 0 ? v.fresh.scale[axis] : 0.12; // first blow starts from a stub
          v.fresh.scale.set(1, 1, 1);
          v.fresh.scale[axis] = from;
          if (initial) v.fresh.scale[axis] = to;
          else this.animate(0.16, (k) => { v.fresh.scale[axis] = from + (to - from) * (1 - (1 - k) * (1 - k)); });
        }
        v.installP = p;
      } else {
        v.fresh.position.copy(v.freshPos);
        if (initial) v.fresh.scale.set(1, 1, 1);
      }
      if (!initial && was !== stage) {
        this.targetsDirty = true;
        if (stage >= 2) {
          v.fresh.scale.setScalar(0.85);
          this.animate(0.4, (k) => v.fresh.scale.setScalar(0.85 + Math.sin(k * Math.PI) * 0.2 + k * 0.15 - Math.sin(k * Math.PI) * 0.05), () => v.fresh.scale.setScalar(1));
        }
      }
      if (initial) this.targetsDirty = true;
    }
  }

  flyOff(c) {
    c.userData.flying = true;
    this.targetsDirty = true;
    const vx = (Math.random() - 0.5) * 2.4;
    const vz = (Math.random() - 0.5) * 2.4;
    const vy = 2 + Math.random() * 1.5;
    const p0 = c.position.clone();
    const spin = (Math.random() - 0.5) * 8;
    this.animate(0.7, (k) => {
      const tt = k * 0.7;
      c.position.set(p0.x + vx * tt, p0.y + vy * tt - 6 * tt * tt, p0.z + vz * tt);
      c.rotation.set(spin * tt, 0, spin * tt * 0.6);
      c.scale.setScalar(1 - k * 0.6);
    }, () => { c.visible = false; c.userData.flying = false; });
  }

  jolt(g, pos, rot, loosen) {
    this.animate(0.22, (k) => {
      const s = Math.sin(k * Math.PI * 3) * (1 - k) * 0.05;
      g.position.set(pos.x + s, pos.y + loosen * 0.06, pos.z + s * 0.5);
      g.rotation.set(rot.x - loosen * 0.1, rot.y, rot.z + s * 2);
    });
  }

  animate(dur, step, done) {
    this.anims.push({ t: 0, dur, step, done });
  }

  /** Seagulls circling the harbor and one curious fish that leaps beside the pier. */
  buildWildlife() {
    const white = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
    const grey = new THREE.MeshLambertMaterial({ color: 0x8c96a0 });
    this.gulls = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), white);
      body.scale.set(1, 0.8, 2.2);
      g.add(body);
      const wings = [];
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.x = side * 0.12;
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.025, 0.26), grey);
        w.position.x = side * 0.37;
        pivot.add(w);
        g.add(pivot);
        wings.push({ pivot, side });
      }
      this.scene.add(g);
      this.gulls.push({ g, wings, r: 16 + i * 4, h: 9 + (i % 3) * 2, sp: (0.14 + i * 0.025) * (i % 2 ? 1 : -1), a: i * 1.3, cx: (i - 2) * 6, cz: -4 + i * 3, flap: i });
    }
    const fish = new THREE.Group();
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshPhongMaterial({ color: 0xa9bcc8, specular: 0xffffff, shininess: 60 }));
    fb.scale.set(0.7, 0.9, 2.2);
    fish.add(fb);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 4), new THREE.MeshLambertMaterial({ color: 0x7f97a6 }));
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.42;
    fish.add(tail);
    fish.visible = false;
    this.scene.add(fish);
    this.fish = { g: fish, t: 0, wait: 5, from: new THREE.Vector3(), to: new THREE.Vector3(), dur: 0.9 };
    /** Where the player is (set by the game) so the fish jumps where it can be seen. */
    this.focus = { x: 0, z: 0 };
    /** Called with (point, kind) for water splashes; the game turns them into particles + sound. */
    this.onSplash = null;
  }

  /** Light the harbor for a time of day: phase 0..1 (0 sunrise, ~0.3 noon, ~0.58 golden hour, ~0.8 night). */
  setDayPhase(phase = GOLDEN) {
    const d = sampleDay(phase);
    this.day = d;
    this.sun.position.set(...d.sun);
    this.sun.color.setHex(d.color);
    this.sun.intensity = d.power;
    this.hemi.intensity = d.hemi;
    this.hemi.color.setHex(d.sky);
    this.scene.fog.color.setHex(d.fog);
    this.scene.background.setHex(d.top);
    const u = this.sky.material.uniforms;
    u.top.value.setHex(d.top);
    u.bottom.value.setHex(d.bottom);
    u.night.value = d.night;
    this.lampMat.color.setHex(0x8f8466).lerp(tmpC.setHex(0xffe09a), d.lamps);
    this.haloMat.opacity = d.lamps * 0.85;
    this.halos.visible = d.lamps > 0.02;
    this.beam.material.opacity = d.night * 0.16;
    this.beam.visible = d.night > 0.05;
    this.foamMat.opacity = 0.7 - d.night * 0.35;
    this.seaMat.color.setHex(0x9fd2e6).lerp(tmpC.setHex(0x34506c), d.night); // inky water under the moon
    return d;
  }

  updateWildlife(dt) {
    const night = this.day ? this.day.night : 0;
    for (const b of this.gulls) {
      b.a += b.sp * dt;
      b.flap += dt * (5 + Math.sin(b.a * 3) * 2);
      const x = b.cx + Math.cos(b.a) * b.r;
      const z = b.cz + Math.sin(b.a) * b.r;
      b.g.position.set(x, b.h + Math.sin(b.a * 2) * 0.8, z);
      // face along the circle (direction of travel) and bank into the turn
      const dir = Math.sign(b.sp);
      b.g.rotation.set(0, Math.atan2(-Math.sin(b.a) * dir, Math.cos(b.a) * dir), 0);
      b.g.rotateZ(-0.25 * dir);
      const flap = Math.sin(b.flap) * 0.5 * (Math.sin(b.flap * 0.17) > -0.3 ? 1 : 0.15); // flap, then glide
      for (const w of b.wings) w.pivot.rotation.z = w.side * flap;
      b.g.visible = night < 0.6;
    }
    const f = this.fish;
    if (!f.g.visible) {
      f.wait -= dt;
      if (f.wait <= 0) {
        // leap out a few metres off the nearest pier edge, along it
        const side = Math.random() < 0.5 ? -1 : 1;
        const alongX = Math.abs(this.focus.z) > Math.abs(this.focus.x) * 1.2;
        const off = 2 + Math.random() * 3;
        let x, z;
        if (alongX) { x = Math.max(LOT.x0, Math.min(LOT.x1, this.focus.x + (Math.random() - 0.5) * 10)); z = this.focus.z > 0 ? LOT.z1 + off : LOT.z0 - off; }
        else { z = Math.max(LOT.z0, Math.min(LOT.z1, this.focus.z + (Math.random() - 0.5) * 10)); x = (this.focus.x >= 0 ? LOT.x1 : LOT.x0) + (this.focus.x >= 0 ? off : -off); }
        const len = 1.4 + Math.random();
        const dx = alongX ? side * len : 0;
        const dz = alongX ? 0 : side * len;
        f.from.set(x - dx / 2, -0.7, z - dz / 2);
        f.to.set(x + dx / 2, -0.7, z + dz / 2);
        f.t = 0;
        f.g.visible = true;
        if (this.onSplash) this.onSplash(f.from.clone(), 'jump');
      }
    } else {
      f.t += dt / f.dur;
      const k = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, f.to, k);
      f.g.position.y = -0.7 + Math.sin(k * Math.PI) * 1.15;
      // nose follows the arc: up on the way out, down into the water
      const p = f.g.position;
      f.g.lookAt(p.x + (f.to.x - f.from.x), p.y + Math.cos(k * Math.PI) * 1.15 * Math.PI, p.z + (f.to.z - f.from.z));
      if (k >= 1) {
        f.g.visible = false;
        f.wait = 7 + Math.random() * 9;
        if (this.onSplash) this.onSplash(f.to.clone(), 'land');
      }
    }
  }

  update(dt) {
    if (this.seaTex) { this.seaTex.offset.x += dt * 0.004; this.seaTex.offset.y += dt * 0.0025; }
    if (this.seaNormal) { this.seaNormal.offset.x -= dt * 0.006; this.seaNormal.offset.y += dt * 0.009; this.seaTime.value += dt; }
    if (this.foamTex) this.foamTex.offset.x = Math.sin((this.seaTime ? this.seaTime.value : 0) * 0.6) * 0.04;
    if (this.sky) this.sky.material.uniforms.time.value += dt;
    if (this.beam && this.beam.visible) this.beam.rotation.y += dt * 0.5;
    if (this.gulls) this.updateWildlife(dt);
    if (this.boats) {
      this.bobT = (this.bobT || 0) + dt;
      for (const b of this.boats) {
        const k = this.bobT * 1.1 + b.ph;
        b.obj.position.y = (b.base ??= b.obj.position.y) + Math.sin(k) * 0.06;
        b.obj.rotation.z = Math.sin(k * 0.8) * 0.025;
      }
    }
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.step(k);
      this.shadowDirty = true;
      if (k >= 1) { this.anims.splice(i, 1); a.done && a.done(); }
    }
  }

  // ---------- crates ----------
  placeCrates(overrides = {}) {
    for (const [key, c] of Object.entries(CRATES)) {
      let g = this.crates[key];
      if (!g) {
        g = Mod.crateModel(c.part);
        g.traverse((o) => { if (o.isMesh || o.isSprite) o.userData.crate = key; });
        this.scene.add(g);
        this.crates[key] = g;
      }
      const p = overrides[key] || c.pos;
      g.position.set(p[0], key.startsWith('in_') ? Mod.FLOOR_Y : 0, p[1]);
      g.rotation.y = key.startsWith('in_') ? -Math.PI / 2 : 0;
    }
    this.targetsDirty = true;
    this.shadowDirty = true;
  }

  setTrashShadow(v, t, on) {
    const [w] = Mod.trashSize(t.v);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(t.pos[0], t.pos[1] + 0.012, t.pos[2]),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot),
      on ? new THREE.Vector3(w * 0.95, 1, w * 0.6) : new THREE.Vector3(0, 0, 0),
    );
    this.trashShadows.setMatrixAt(v.shadowIdx, m);
    this.trashShadows.instanceMatrix.needsUpdate = true;
  }

  /** Hide every crate whose part is no longer needed anywhere in this house (shrinks away when not initial). */
  updateCrates(tasks, initial = false) {
    let changed = false;
    for (const [key, g] of Object.entries(this.crates)) {
      const part = CRATES[key].part;
      const needed = tasks.some((t) => t.part === part && t.stage < 2);
      if (needed || !g.visible || g.userData.leaving) continue;
      changed = true;
      if (initial) { g.visible = false; continue; }
      g.userData.leaving = true;
      this.animate(0.5, (k) => { g.scale.setScalar(1 - k * k); g.position.y = k * 0.3; }, () => { g.visible = false; g.userData.leaving = false; });
    }
    if (changed) { this.targetsDirty = true; this.shadowDirty = true; }
    return changed;
  }

  crateBoxes() {
    return Object.values(this.crates).filter((g) => g.visible && !g.userData.leaving).map((g) => ({ x0: g.position.x - 0.42, x1: g.position.x + 0.42, z0: g.position.z - 0.42, z1: g.position.z + 0.42 }));
  }

  /** Meshes that can be hit by the interaction ray. */
  getTargets(tasks) {
    if (!this.targetsDirty) return this.targets;
    const list = [...this.blockers];
    for (const g of Object.values(this.crates)) if (g.visible && !g.userData.leaving) g.traverse((o) => { if (o.isMesh || o.isSprite) list.push(o); }); // the floating label counts too: a big, easy target
    for (const t of tasks) {
      const v = this.views.get(t.id);
      if (t.kind === 'wall') { list.push(v.skin.base); continue; }
      if (t.kind === 'hull') { list.push(isDone(t) ? v.skin.base : t.stage === 0 ? v.skin.growth : t.stage === 1 ? v.skin.peel : v.skin.base); continue; }
      if (isDone(t)) {
        if (t.kind === 'grass') list.push(v.hit);
        if (t.kind === 'part') {
          v.fresh.traverse((o) => { if (o.isMesh) list.push(o); });
          if (t.part === 'window' || t.part === 'floor' || t.part === 'ceiling') list.push(v.hitBox);
        }
        continue;
      }
      if (t.kind === 'grass') list.push(v.hit);
      else if (t.kind === 'part') {
        (t.stage === 0 ? v.broken : v.ghost).traverse((o) => { if (o.isMesh && o.parent.visible && !o.parent.userData.flying) list.push(o); });
        if (t.stage === 0) list.push(v.hitBox);
      }
      else v.obj.traverse((o) => { if (o.isSprite || (o.isMesh && t.kind !== 'trash')) list.push(o); });
    }
    this.targets = list;
    this.targetsDirty = false;
    return list;
  }

  /** Where a task's floating marker sits: just above / in front of the thing to work on. */
  markerAnchor(t) {
    const v = this.views.get(t.id);
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    if (t.kind === 'trash') return P(t.pos[0], t.pos[1] + 1.0, t.pos[2]);
    if (t.kind === 'grass') return P(t.pos[0], 1.6, t.pos[2]);
    if (t.kind === 'stain') return P(t.pos[0], t.pos[1] + 0.6, t.pos[2]);
    if (t.kind === 'hull') return P(DRYDOCK.x, DRYDOCK.keelY + DRYDOCK.H * 0.9, DRYDOCK.z + t.side * (DRYDOCK.W / 2 + 0.45));
    if (t.kind === 'wall') {
      // the stretch of wall farthest from any door/window, 0.35 m out from the painted face
      const w = WALLS.find((x) => x.id === t.wall);
      let best = (w.from + w.to) / 2;
      let bestD = -1;
      for (let a = w.from + 0.6; a <= w.to - 0.6; a += 0.2) {
        const d = Math.min(...w.openings.map((o) => Math.abs(a - o.c) - openingSize(o).w / 2), 9);
        if (d > bestD) { bestD = d; best = a; }
      }
      const [x, y, z] = wallPoint(w, best, 1.9, (HOUSE.t / 2 + 0.35) * t.side);
      return P(x, y, z);
    }
    const g = v.ghost.position;
    const size = v.ghost.children[0].scale;
    const wall = t.wall && WALLS.find((x) => x.id === t.wall);
    if (wall) {
      const out = (wall.out || 1) * 0.3;
      const n = wall.axis === 'x' ? P(0, 0, out) : P(out, 0, 0);
      return P(g.x, g.y + size.y / 2 + 0.3, g.z).add(n);
    }
    if (t.part === 'floor') return P(g.x, 0.5, g.z);
    if (t.part === 'ceiling') return P(g.x, HOUSE.h - 0.5, g.z);
    if (t.part === 'post') return P(g.x, 1.9, g.z + 0.35);
    return P(g.x, g.y + size.y / 2 + 0.35, g.z);
  }

  taskAnchor(t) {
    const v = this.views.get(t.id);
    const obj = t.kind === 'wall' || t.kind === 'hull' ? v.skin.base : t.kind === 'grass' ? v.hit : t.kind === 'part' ? (t.stage === 0 ? v.broken : v.ghost) : v.obj;
    return new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
  }

  setSold(sold) {
    this.signMat.map = signTexture(tr(sold ? 'sign.sold' : 'sign.forSale'), sold ? '#27ae60' : '#c0392b');
    this.signMat.needsUpdate = true;
  }

  /** Finishing touches that appear once the interior is restored: the house gets staged for sale. */
  buildStaging() {
    // finishing touches once the cabin is restored: rope rug, barrel planters, lanterns, a ship's wheel and prints
    const g = new THREE.Group();
    const leafM = Mod.foliageMaterial('bush_a');
    const plant = (x, z, h = 1.2) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 12), M.hullWood);
      b.position.set(x, 0.21, z);
      g.add(b);
      for (const y of [0.08, 0.34]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(y > 0.2 ? 0.235 : 0.205, 0.015, 6, 16), M.charcoal);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(x, y, z);
        g.add(hoop);
      }
      const p = new THREE.Mesh(Mod.crossQuadGeometry(h * 0.9, h, 3), leafM);
      p.position.set(x, 0.3, z);
      g.add(p);
    };
    const lantern = (x, y, z) => {
      Mod.box(0.18, 0.24, 0.18, M.lampGlow, x, y, z, g);
      Mod.box(0.24, 0.04, 0.24, M.brass, x, y + 0.14, z, g);
      Mod.box(0.24, 0.04, 0.24, M.brass, x, y - 0.14, z, g);
    };
    const print = (x, y, z, w, h, mat, rotY = 0) => {
      const a = new THREE.Group();
      a.position.set(x, y, z);
      a.rotation.y = rotY;
      Mod.box(w + 0.08, h + 0.08, 0.04, M.walnut, 0, 0, 0, a);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      pic.position.z = 0.025;
      a.add(pic);
      g.add(a);
    };
    // living area: coiled rope rug, planters, a lantern by the settee, ship's wheel and a life ring on the walls
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), M.rope);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.008, 2.4);
    g.add(rug);
    for (let k = 1; k < 5; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(k * 0.25, 0.02, 4, 32), M.walnut);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.012, 2.4);
      g.add(ring);
    }
    plant(-6.4, 4.9, 1.4);
    plant(-6.4, 0.6, 1.1);
    Mod.box(0.06, 1.5, 0.06, M.walnut, -1.75, 0.75, 4.1, g);
    lantern(-1.75, 1.62, 4.1);
    const wheel = Mod.shipWheel(0.45, M.walnut);
    wheel.position.set(-6.85, 1.75, 1.9);
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 8, 24), M.lifeRing);
    ring.position.set(-6.86, 1.6, 3.6);
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
    // galley: a hanging lantern over the mess table, a planter by the back door
    Mod.box(0.02, 0.9, 0.02, M.charcoal, -2.4, HOUSE.h - 0.45, -3.0, g);
    lantern(-2.4, HOUSE.h - 1.0, -3.0);
    plant(-0.6, -5.0, 1.0);
    // bunk room: sea-chest night stands with lanterns, a sailboat print, a planter
    for (const x of [3.35, 5.85]) {
      Mod.box(0.45, 0.5, 0.4, M.walnut, x, 0.25, -4.85, g);
      Mod.box(0.47, 0.04, 0.42, M.brass, x, 0.5, -4.85, g);
      lantern(x, 0.66, -4.85);
    }
    plant(6.4, -0.6, 1.2);
    print(6.86, 1.7, -4.3, 0.7, 0.9, M.sailPrint, -Math.PI / 2);
    print(-6.86, 1.7, -1.2, 0.6, 0.75, M.sailPrint, Math.PI / 2);
    g.position.y = Mod.FLOOR_Y; // everything stands on the floor boards
    g.visible = false;
    this.scene.add(g);
    this.staging = g;
  }

  setStaged(on, initial = false) {
    if (!this.staging) this.buildStaging();
    if (this.staging.visible === on) return;
    this.staging.visible = on;
    this.shadowDirty = true;
    if (on && !initial) {
      this.staging.scale.setScalar(1);
      this.staging.children.forEach((c) => {
        const y = c.position.y;
        this.animate(0.5, (k) => { c.position.y = y + (1 - k) * 0.6; });
      });
    }
  }

  setInteriorLight(k) {
    this.roomLight.intensity = 0.5 + k * 0.9;
  }
}
