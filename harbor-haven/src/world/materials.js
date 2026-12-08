// Shared textures and materials. THREE is the global from the CDN script tag.

const loader = new THREE.TextureLoader();
loader.setCrossOrigin('anonymous');

function tex(id, repeat = 1, srgb = true) {
  const a = lib.getAsset(id);
  if (!a) return null;
  const t = loader.load(a.url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

import { t } from '../i18n.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

/**
 * Blotchy greyscale noise, histogram-equalised so values are uniform in 0..1.
 * Used as an alphaMap with a rising alphaTest: work then spreads across a surface in patches.
 */
function noiseTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = 5 + Math.random() * 30;
    const v = Math.floor(Math.random() * 255);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.55)`);
    gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  const n = S * S;
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => d[a * 4] - d[b * 4]);
  for (let k = 0; k < n; k++) {
    const v = Math.round(4 + (k / n) * 247);
    const i = order[k] * 4;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const M = {};
export const T = {};

export function initMaterials() {
  T.grass = tex('tex_grass', 1);
  T.floor = tex('tex_floor', 1);
  T.floorOld = tex('tex_floor_old', 1);
  // old flaking marine paint over weathered lap planks (replaces the house plaster texture)
  T.peel = canvasTex(512, 512, (g, w, h) => {
    const B = 64; // 8 boards per tile
    for (let i = 0; i < 8; i++) {
      const y = i * B;
      const tone = 40 + ((i * 29) % 18);
      g.fillStyle = `rgb(${tone - 8},${tone + 38},${tone + 62})`; // faded navy-teal
      g.fillRect(0, y, w, B);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(0, y + 4, w, 6);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(0, y + B - 5, w, 5); // lap shadow
      const joint = (i * 173) % w;
      g.fillRect(joint, y, 3, B);
    }
    // flakes: bare grey wood showing through
    for (let k = 0; k < 70; k++) {
      const x = (k * 197) % w, y = (k * 311) % h;
      const r = 6 + ((k * 7) % 22);
      g.fillStyle = `rgba(${150 + (k % 30)},${140 + (k % 25)},${120 + (k % 20)},0.9)`;
      g.beginPath();
      g.ellipse(x, y, r * 2.4, r * 0.55, 0, 0, Math.PI * 2);
      g.fill();
    }
    // rust streaks from nail heads + salt bloom
    for (let k = 0; k < 14; k++) {
      const x = (k * 89) % w, y = (k * 53) % (h - 120);
      const gr = g.createLinearGradient(x, y, x, y + 90);
      gr.addColorStop(0, 'rgba(140,70,30,0.75)');
      gr.addColorStop(1, 'rgba(140,70,30,0)');
      g.fillStyle = gr;
      g.fillRect(x - 2, y, 5, 90);
      g.fillStyle = '#3a2a20';
      g.fillRect(x - 3, y - 3, 6, 6);
    }
    for (let k = 0; k < 120; k++) {
      g.fillStyle = 'rgba(240,240,230,0.25)';
      g.beginPath();
      g.arc((k * 131) % w, h - ((k * 17) % 110), 2 + (k % 5), 0, Math.PI * 2);
      g.fill();
    }
  });
  // light greyscale lap planks: bare wood after scraping, takes the paint colour through material.color
  T.planks = canvasTex(256, 256, (g, w, h) => {
    const B = 32;
    for (let i = 0; i < 8; i++) {
      const v = 215 + ((i * 13) % 30);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, i * B, w, B);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(0, i * B + 2, w, 3);
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(0, i * B + B - 3, w, 3);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect((i * 97) % w, i * B, 2, B);
      for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect((i * 41 + k * 57) % w, i * B + 8 + k * 4, 40, 1); }
    }
  });
  T.planks.repeat.set(0.62, 0.62);
  T.stain = tex('stain', 1);
  T.cardboard = tex('tex_cardboard', 1);
  T.noise = noiseTexture();
  // seaweed cleared off: the deck underneath comes up freshly scrubbed and oiled (warm planks with a soft sheen)
  T.mowed = canvasTex(256, 256, (g, w, h) => {
    const rows = 10;
    for (let i = 0; i < rows; i++) {
      const y = (i * h) / rows;
      const v = (i * 29) % 18;
      g.fillStyle = `rgb(${176 + v},${124 + v * 0.7},${80 + v * 0.4})`;
      g.fillRect(0, y, w, h / rows);
      g.fillStyle = 'rgba(255,240,210,0.22)';
      g.fillRect(0, y + 3, w, 2);
      g.fillStyle = 'rgba(40,24,12,0.75)';
      g.fillRect(0, y, w, 2);
      const joint = (i * 97) % w;
      g.fillRect(joint, y, 2, h / rows);
      g.fillStyle = 'rgba(60,35,18,0.8)';
      g.fillRect(joint + 8, y + h / rows / 2 - 1, 3, 3);
      g.fillRect(joint - 10, y + h / rows / 2 - 1, 3, 3);
    }
    for (let k = 0; k < 900; k++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(90,55,25,0.18)' : 'rgba(255,230,190,0.14)';
      g.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 1);
    }
  });
  T.noise.repeat.set(0.4, 0.4);

  // horizontal slat fence, gaps via alpha
  const slats = (base, broken) => canvasTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // open pier railing: 4 rails with wide gaps so the sea shows through
    const n = 4;
    const rh = (h / n) * 0.48;
    for (let i = 0; i < n; i++) {
      const y = (i * h) / n;
      const shade = 0.85 + Math.random() * 0.3;
      g.fillStyle = base;
      g.globalAlpha = 1;
      g.fillRect(0, y + 2, w, rh);
      g.fillStyle = `rgba(0,0,0,${0.25 - shade * 0.15})`;
      g.fillRect(0, y + 2, w, rh);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, y + 2, w, 2);
      for (let k = 0; k < 30; k++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`;
        g.fillRect(Math.random() * w, y + 3 + Math.random() * (rh - 3), 20 + Math.random() * 60, 1);
      }
    }
    if (broken) {
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        const x = Math.random() * w;
        const y = Math.random() * h;
        g.moveTo(x, y);
        for (let j = 0; j < 6; j++) g.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 60);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
  });
  T.fenceNew = slats('#6e4a2f', false);
  T.fenceOld = slats('#6b6458', true);

  M._floorMap = T.floor;
  M._floorOldMap = T.floorOld;
  M.lawn = std({ map: T.grass, roughness: 1 });
  M.dirt = std({ color: 0x6d5a45, roughness: 1 });
  M.walnut = std({ color: 0x7a5236, roughness: 0.6 });
  M.oldWood = std({ color: 0x6b6152, roughness: 1 });
  M.white = std({ color: 0xf2f0ea, roughness: 0.55 });
  M.offWhite = std({ color: 0xd9d4c8, roughness: 0.9 });
  M.charcoal = std({ color: 0x34373c, roughness: 0.5 });
  M.metal = std({ color: 0xa4aab0, roughness: 0.35, metalness: 0.7 });
  M.rust = std({ color: 0x7a4a2c, roughness: 0.95, metalness: 0.2 });
  M.glass = new THREE.MeshStandardMaterial({ color: 0xbfe3f2, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false });
  M.glassBroken = std({ color: 0x6c7c80, roughness: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  M.fabric = std({ color: 0x5f6670, roughness: 0.95 });
  M.fabricLight = std({ color: 0xd8d2c6, roughness: 0.95 });
  M.fabricOld = std({ color: 0x6d5e48, roughness: 1 });
  M.green = std({ color: 0x4d7a35, roughness: 0.9 });
  M.deadPlant = std({ color: 0x6b5a3a, roughness: 1 });
  M.terracotta = std({ color: 0xb8673f, roughness: 0.85 });
  M.concrete = std({ color: 0x8e8b85, roughness: 1 });
  M.stone = std({ color: 0x77716a, roughness: 0.95 });
  M.roof = std({ color: 0x8a3a2a, roughness: 0.85 });
  M.plaster = std({ color: 0xa08a6c, map: T.planks, roughness: 0.95 });
  M.hullWood = std({ color: 0xb59a78, map: T.planks, roughness: 0.9 });
  M.lampGlow = std({ color: 0xfff2c8, emissive: 0xffd98a, emissiveIntensity: 1.2 });
  // fresh gypsum: faint board seams and a touch of self-light so it reads clean white even in shade
  T.ceiling = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f7f5f0';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.05)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
  });
  T.ceiling.repeat.set(1, 1);
  // old ceiling: yellowed board with brown water rings and cracks
  T.ceilingOld = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#cbbfa6';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 40 + Math.random() * 110;
      const gr = g.createRadialGradient(x, y, r * 0.3, x, y, r);
      gr.addColorStop(0, 'rgba(120,85,45,0.10)');
      gr.addColorStop(0.85, 'rgba(110,75,35,0.35)');
      gr.addColorStop(1, 'rgba(110,75,35,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(60,45,30,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      let x = Math.random() * w;
      let y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70; g.lineTo(x, y); }
      g.stroke();
    }
  });
  M.ceilingNew = std({ map: T.ceiling, emissiveMap: T.ceiling, color: 0xffffff, emissive: 0x96948e, roughness: 0.9, side: THREE.DoubleSide });
  M.ceilingOld = std({ map: T.ceilingOld, emissiveMap: T.ceilingOld, color: 0xffffff, emissive: 0x6a665e, roughness: 1, side: THREE.DoubleSide });
  M.trim = std({ color: 0xf2f0ea, emissive: 0x8e8c87, roughness: 0.6 });
  M.downlight = std({ color: 0xfff6dd, emissive: 0xffe9b8, emissiveIntensity: 1.3 });
  M.hole = std({ color: 0x15120f, roughness: 1 });
  M.fenceNew = std({ map: T.fenceNew, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 });
  M.fenceOld = std({ map: T.fenceOld, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  M.cardboard = std({ map: T.cardboard, roughness: 0.95 });
  M.ghost = new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.25, depthWrite: false });
  M.ghostWire = new THREE.MeshBasicMaterial({ color: 0x9feaff, wireframe: true, transparent: true, opacity: 0.6 });
  M.trashBag = std({ color: 0x1d1f22, roughness: 0.35 });
  // ---- cabin & dock fittings (boathouse theme) ----
  M.brass = std({ color: 0xc9a043, roughness: 0.35, metalness: 0.8 });
  M.navy = std({ color: 0x1f3a5a, roughness: 0.7 });
  M.navyOld = std({ color: 0x4a5560, roughness: 1 });
  M.redPaint = std({ color: 0xb8322a, roughness: 0.55 });
  // twisted rope: diagonal strands
  T.rope = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#c9b48a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,70,40,0.55)';
    g.lineWidth = 5;
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 32, h); g.stroke(); }
  });
  T.rope.repeat.set(6, 1);
  M.rope = std({ map: T.rope, roughness: 1 });
  // deck-chair stripes for cushions and blankets
  const stripes = (a, b, n) => canvasTex(128, 128, (g, w, h) => {
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(0, (i * h) / n, w, h / n); }
  });
  M.stripe = std({ map: stripes('#f2efe6', '#24466b', 8), roughness: 0.95 });
  M.stripeOld = std({ map: stripes('#a99f8a', '#5d6066', 8), roughness: 1 });
  // life ring: four red / white quarters around the torus
  T.lifeRing = canvasTex(128, 16, (g, w, h) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#d23a2c'; g.fillRect((i * w) / 8, 0, w / 8, h); }
  });
  M.lifeRing = std({ map: T.lifeRing, roughness: 0.6 });
  // sea chart for the chart table / walls: parchment, coastline, compass rose
  T.chart = canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b7cfd2'; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#d9c79a';
    g.beginPath(); g.moveTo(8, 60); g.bezierCurveTo(70, 40, 60, 120, 120, 110); g.bezierCurveTo(160, 100, 150, 180, 220, 184); g.lineTo(8, 184); g.fill();
    g.strokeStyle = 'rgba(60,80,90,0.35)'; g.lineWidth = 1;
    for (let x = 8; x < w; x += 24) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, h - 8); g.stroke(); }
    for (let y = 8; y < h; y += 24) { g.beginPath(); g.moveTo(8, y); g.lineTo(w - 8, y); g.stroke(); }
    g.strokeStyle = '#7a3b2a'; g.lineWidth = 2; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(40, 150); g.lineTo(120, 70); g.lineTo(200, 50); g.stroke(); g.setLineDash([]);
    g.translate(190, 120); g.fillStyle = '#7a3b2a';
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -26); g.lineTo(5, 0); g.lineTo(-5, 0); g.fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = '#6b5a3a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
  M.chart = std({ map: T.chart, roughness: 0.9 });
  // little sailboat print for the cabin walls
  T.sailPrint = canvasTex(128, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f3d9a8'); gr.addColorStop(1, '#e8a77a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b6f8f'; g.fillRect(0, h * 0.68, w, h * 0.32);
    g.fillStyle = '#f7f3ea'; g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 100); g.lineTo(100, 100); g.fill();
    g.beginPath(); g.moveTo(60, 40); g.lineTo(60, 100); g.lineTo(34, 100); g.fill();
    g.fillStyle = '#8a3a2a'; g.beginPath(); g.moveTo(30, 104); g.lineTo(104, 104); g.lineTo(92, 116); g.lineTo(40, 116); g.fill();
  });
  M.sailPrint = std({ map: T.sailPrint, roughness: 0.9 });
  // stencilled anchor on the supply crates
  T.crate = canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 5; i++) {
      const v = (i * 23) % 16;
      g.fillStyle = `rgb(${170 + v},${128 + v},${84 + v})`;
      g.fillRect(0, (i * h) / 5, w, h / 5);
      g.fillStyle = 'rgba(50,30,15,0.7)'; g.fillRect(0, (i * h) / 5, w, 3);
    }
    g.fillStyle = 'rgba(90,60,35,0.9)'; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
    g.strokeStyle = 'rgba(31,58,90,0.85)'; g.fillStyle = 'rgba(31,58,90,0.85)'; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.arc(128, 70, 16, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(128, 86); g.lineTo(128, 200); g.moveTo(92, 110); g.lineTo(164, 110); g.stroke();
    g.beginPath(); g.arc(128, 150, 52, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
  });
  M.crate = std({ map: T.crate, roughness: 0.9 });
  M.can = std({ color: 0xc23b2e, roughness: 0.3, metalness: 0.7 });
  M.bottle = std({ color: 0x2f6a3a, roughness: 0.1, transparent: true, opacity: 0.85 });
  M.rubber = std({ color: 0x1c1c1c, roughness: 0.9 });
}

/** A plane texture with label text + icon, for supply crates. */
export function labelTexture(text, color = '#ffb347') {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = 'rgba(20,24,30,0.85)';
    const r = 40;
    g.beginPath();
    g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = '#fff';
    let size = 76;
    do { g.font = `bold ${size}px system-ui, sans-serif`; size -= 4; } while (g.measureText(text).width > w - 40 && size > 24);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

export function signTexture(text, color) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(0, 0, w, 56);
    g.fillRect(0, h - 26, w, 26);
    g.fillStyle = '#fff';
    g.font = 'bold 38px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(t('sign.house'), w / 2, 42);
    g.fillStyle = color;
    let size = 110;
    do { g.font = `bold ${size}px system-ui, sans-serif`; size -= 6; } while (g.measureText(text).width > w - 30 && size > 30);
    g.fillText(text, w / 2, 170);
  });
}
