// Room + hallway art. Static parts are cached to offscreen canvases (day and night versions);
// defenses, character and slots are drawn each frame.
import { G, OUT, rr, ell, lg, bar, icon, star } from './gfx.js';
import { defenseMaxHp } from './logic/rules.js';
import { makeRng } from './logic/rng.js';

export const W = 720, H = 1280;
export const PLAY_TOP = 110, PLAY_BOT = 990;
export const ROOM_R = 352, HALL_L = 376;
export const DEF_GEOM = {
  window: { y0: 250, y1: 370 },
  wall: { y0: 480, y1: 600 },
  door: { y0: 700, y1: 840 },
};
// All six build slots are inside the room. Turrets stand along the inner wall and fire out
// through the window, wall and door; helpers sit on the left side of the room.
export const TURRET_POS = [[284, 640], [284, 420], [284, 860]];
export const SUPPORT_POS = [[92, 420], [168, 610], [82, 740]];
export const DESK = { x: 30, y: 178, w: 172, h: 84 };
export const DESK_SPOT = [116, 300];
export const BED = { x: 18, y: 824, w: 196, h: 140 };
export const BED_SPOT = [116, 894];
export const IDLE_SPOT = [186, 494];
export const SPAWN_Y = 140;

const layers = { day: null, night: null, key: '' };

export function buildLayers(dpr) {
  const key = String(dpr);
  if (layers.key === key && layers.day) return;
  layers.key = key;
  layers.day = makeLayer(dpr, false);
  layers.night = makeLayer(dpr, true);
}

function makeLayer(dpr, night) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * dpr); c.height = Math.ceil((PLAY_BOT - PLAY_TOP) * dpr);
  const keep = G.ctx;
  G.ctx = c.getContext('2d');
  G.ctx.setTransform(dpr, 0, 0, dpr, 0, -PLAY_TOP * dpr);
  try { drawStatic(night); } finally { G.ctx = keep; }
  return c;
}

/** Draws the cached background; nightK 0..1 blends day->night. */
export function drawBackground(nightK) {
  const c = G.ctx;
  if (!layers.day) return;
  if (nightK < 1) c.drawImage(layers.day, 0, PLAY_TOP, W, PLAY_BOT - PLAY_TOP);
  if (nightK > 0) { c.globalAlpha = nightK; c.drawImage(layers.night, 0, PLAY_TOP, W, PLAY_BOT - PLAY_TOP); c.globalAlpha = 1; }
}

function drawStatic(night) {
  drawHall(night);
  drawRoom(night);
}

/* ---------------- room ---------------- */
function drawRoom(night) {
  const c = G.ctx;
  // floor planks
  const R = makeRng(7);
  c.save(); c.beginPath(); c.rect(12, 196, ROOM_R - 12, PLAY_BOT - 196); c.clip();
  for (let y = 196; y < PLAY_BOT; y += 30) {
    let x = 12 - R() * 140;
    while (x < ROOM_R) {
      const len = 130 + R() * 110, tn = R();
      c.fillStyle = `hsl(${28 + tn * 6},${48 + tn * 10}%,${night ? 34 + tn * 6 : 58 + tn * 8}%)`;
      c.fillRect(x, y, len, 30);
      c.strokeStyle = 'rgba(120,70,30,.14)'; c.lineWidth = 1.4;
      for (let g = 0; g < 2; g++) { const gy = y + 7 + R() * 16; c.beginPath(); c.moveTo(x + 6, gy); c.bezierCurveTo(x + len * 0.3, gy + R() * 4 - 2, x + len * 0.6, gy + R() * 4 - 2, x + len - 6, gy); c.stroke(); }
      c.fillStyle = 'rgba(90,50,20,.35)'; c.fillRect(x + len - 1.5, y, 1.5, 30);
      x += len;
    }
    c.fillStyle = 'rgba(90,50,20,.3)'; c.fillRect(12, y + 28.5, ROOM_R, 1.5);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(12, y, ROOM_R, 2);
  }
  c.fillStyle = lg(0, 196, 0, 240, ['rgba(60,30,10,.35)', 'rgba(60,30,10,0)']); c.fillRect(12, 196, ROOM_R, 44);
  c.restore();

  // back wall
  c.fillStyle = lg(0, PLAY_TOP, 0, 196, night ? ['#6d5a9c', '#584883'] : ['#efe4ff', '#dccbff']);
  c.fillRect(12, PLAY_TOP, ROOM_R - 12, 86);
  c.fillStyle = 'rgba(255,255,255,.14)'; for (let x = 18; x < ROOM_R; x += 26) c.fillRect(x, PLAY_TOP + 4, 11, 56);
  c.fillStyle = '#a0693f'; c.fillRect(12, 168, ROOM_R - 12, 22);
  c.fillStyle = 'rgba(0,0,0,.14)'; for (let x = 12; x < ROOM_R; x += 28) c.fillRect(x, 170, 2, 18);
  c.fillStyle = '#c8875a'; c.fillRect(12, 165, ROOM_R - 12, 4);
  c.fillStyle = '#5a3a26'; c.fillRect(12, 189, ROOM_R - 12, 7);
  // little back window with sky
  rr(226, 120, 96, 44, 5, night ? '#2b2a5e' : '#a5d8ff', OUT, 3);
  if (night) { ell(300, 132, 7, 7, '#fff3bf'); for (const [sx, sy] of [[240, 130], [262, 150], [282, 126]]) ell(sx, sy, 1.5, 1.5, '#fff'); }
  else { ell(250, 140, 14, 7, '#fff'); ell(262, 136, 10, 7, '#fff'); }
  c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(274, 120); c.lineTo(274, 164); c.stroke();
  // shelf with books
  rr(30, 150, 120, 8, 3, '#7f4f30', OUT, 2.5);
  ['#e03131', '#1c7ed6', '#f59f00', '#2f9e44', '#ae3ec9', '#f06595', '#20c997'].forEach((col, i) => {
    const hgt = 26 - (i % 3) * 4; rr(36 + i * 14, 150 - hgt, 12, hgt, 2, col, OUT, 1.5);
  });
  // clock
  ell(178, 136, 17, 17, '#e9ecef', OUT, 3); ell(178, 136, 13, 13, '#fff8e7');
  c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(178, 136); c.lineTo(178, 127); c.moveTo(178, 136); c.lineTo(185, 139); c.stroke();

  // rug
  ell(196, 612, 104, 70, 'rgba(70,40,20,.16)');
  ell(192, 606, 100, 66, '#7950f2', OUT, 3);
  ell(192, 606, 84, 52, '#9775fa'); ell(192, 606, 84, 52, null, '#e5dbff', 3);
  ell(192, 606, 52, 32, '#b197fc'); ell(192, 606, 52, 32, null, '#fff', 2);

  // desk + laptop + chair
  const d = DESK;
  rr(d.x + 4, d.y + 10, d.w, d.h, 10, 'rgba(60,30,10,.25)');
  rr(d.x, d.y, d.w, d.h, 10, lg(0, d.y, 0, d.y + d.h, ['#c8875a', '#a0693f']), OUT, 3);
  rr(d.x + 6, d.y + 6, d.w - 12, 10, 4, 'rgba(255,255,255,.2)');
  rr(d.x + 50, d.y + 18, 72, 46, 5, '#495057', OUT, 2.5);
  rr(d.x + 56, d.y + 22, 60, 34, 3, night ? '#74c0fc' : '#a5d8ff');
  rr(d.x + 44, d.y + 60, 84, 12, 3, '#868e96', OUT, 2);
  rr(d.x + 136, d.y + 22, 24, 30, 4, '#ffd43b', OUT, 2); // mug
  rr(d.x + 10, d.y + 24, 30, 38, 3, '#fff', OUT, 2); // notes
  ell(DESK_SPOT[0], DESK_SPOT[1] + 6, 30, 20, '#e64980', OUT, 3); // chair seat

  // bed
  const b = BED;
  rr(b.x + 4, b.y + 8, b.w, b.h, 16, 'rgba(60,30,10,.25)');
  rr(b.x, b.y, b.w, b.h, 14, lg(0, b.y, 0, b.y + b.h, ['#a8714a', '#7f4f30']), OUT, 3);
  rr(b.x - 4, b.y - 6, 28, b.h + 12, 12, lg(b.x - 4, 0, b.x + 24, 0, ['#6b4029', '#94603d']), OUT, 3);
  rr(b.x + 26, b.y + 6, b.w - 32, b.h - 12, 12, '#fffaf2', OUT, 2.5);
  rr(b.x + 32, b.y + 22, 52, b.h - 44, 16, lg(b.x + 32, b.y, b.x + 84, b.y + b.h, ['#fff', '#e9ecef']), OUT, 2.5);
  // blanket
  rr(b.x + 92, b.y + 4, b.w - 96, b.h - 8, 14, lg(0, b.y, 0, b.y + b.h, ['#5c7cfa', '#3b5bdb']), OUT, 3);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = b.x + 104; i < b.x + b.w - 10; i += 26) c.fillRect(i, b.y + 6, 8, b.h - 12);
  c.fillStyle = '#dbe4ff'; c.fillRect(b.x + 92, b.y + 6, 18, b.h - 12);

  // plant + slippers
  rr(304, 214, 30, 24, 5, '#e8590c', OUT, 2.5);
  for (const [lx, ly, a] of [[309, 198, -0.6], [319, 190, 0], [329, 198, 0.6]]) ell(lx, ly, 6, 13, '#40c057', OUT, 1.5, a);

  // walls caps
  rr(2, PLAY_TOP, 12, PLAY_BOT - PLAY_TOP, 4, '#6b4430', OUT, 2.5);
  rr(2, PLAY_BOT - 12, ROOM_R, 12, 4, '#6b4430', OUT, 2.5);
  rr(2, PLAY_TOP, ROOM_R, 6, 3, '#6b4430', OUT, 2);

  if (night) {
    c.fillStyle = 'rgba(25,18,60,.5)'; c.fillRect(0, PLAY_TOP, ROOM_R, PLAY_BOT - PLAY_TOP);
    // warm desk lamp glow
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(116, 260, 10, 116, 260, 260);
    rg.addColorStop(0, 'rgba(255,190,90,.35)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = rg; c.fillRect(0, PLAY_TOP, ROOM_R, 500);
    const rg2 = c.createRadialGradient(130, 860, 10, 130, 860, 200);
    rg2.addColorStop(0, 'rgba(255,170,120,.22)'); rg2.addColorStop(1, 'rgba(255,170,120,0)');
    c.fillStyle = rg2; c.fillRect(0, 640, ROOM_R, 350);
    c.globalCompositeOperation = 'source-over';
  }
}

/* ---------------- hallway ---------------- */
function drawHall(night) {
  const c = G.ctx;
  // tiles
  for (let y = PLAY_TOP; y < PLAY_BOT; y += 40) {
    for (let x = HALL_L; x < 694; x += 40) {
      const odd = ((x - HALL_L) / 40 + (y - PLAY_TOP) / 40) % 2;
      c.fillStyle = odd ? '#e9ecef' : '#f8f9fa';
      c.fillRect(x, y, Math.min(40, 694 - x), 40);
    }
  }
  c.strokeStyle = 'rgba(134,142,150,.35)'; c.lineWidth = 1.5;
  for (let x = HALL_L; x <= 694; x += 40) { c.beginPath(); c.moveTo(x, PLAY_TOP); c.lineTo(x, PLAY_BOT); c.stroke(); }
  for (let y = PLAY_TOP; y <= PLAY_BOT; y += 40) { c.beginPath(); c.moveTo(HALL_L, y); c.lineTo(694, y); c.stroke(); }
  // inner wall shadow
  c.fillStyle = lg(HALL_L, 0, HALL_L + 40, 0, ['rgba(60,40,90,.25)', 'rgba(60,40,90,0)']); c.fillRect(HALL_L, PLAY_TOP, 40, PLAY_BOT - PLAY_TOP);

  // sky strip beyond the railing
  c.fillStyle = lg(0, PLAY_TOP, 0, PLAY_BOT, night ? ['#1c1748', '#3b2f6b'] : ['#74c0fc', '#d0ebff']);
  c.fillRect(694, PLAY_TOP, 26, PLAY_BOT - PLAY_TOP);
  if (night) { const R = makeRng(3); for (let i = 0; i < 26; i++) ell(697 + R() * 20, PLAY_TOP + R() * 860, 1.2, 1.2, '#fff'); ell(708, 200, 9, 9, '#fff3bf'); ell(712, 196, 7, 7, '#1c1748'); }
  // railing
  rr(688, PLAY_TOP, 10, PLAY_BOT - PLAY_TOP, 4, '#868e96', OUT, 2.5);
  for (let y = PLAY_TOP + 20; y < PLAY_BOT; y += 34) rr(696, y, 20, 6, 3, '#adb5bd', OUT, 1.5);
  // laundry (day only)
  if (!night) {
    const cols = ['#ff8787', '#ffd43b', '#69db7c', '#748ffc', '#f783ac'];
    for (let i = 0; i < 5; i++) {
      const y = 360 + i * 120;
      rr(696, y, 20, 30 + (i % 2) * 10, 4, cols[i], OUT, 2);
    }
  }
  // stairwell at the top end
  rr(440, PLAY_TOP, 220, 74, 8, '#2b2235', OUT, 3);
  for (let i = 0; i < 4; i++) rr(452 + i * 8, PLAY_TOP + 10 + i * 14, 196 - i * 16, 10, 3, night ? '#4c3f73' : '#6c5f8f');
  rr(526, PLAY_TOP + 4, 48, 14, 3, '#51cf66', OUT, 2);
  // wall lamps along the inner wall
  for (const y of [420, 660, 900]) { rr(380, y - 12, 16, 24, 5, '#ced4da', OUT, 2); ell(388, y, 6, 6, night ? '#fff3bf' : '#f1f3f5', OUT, 1.5); }
  // potted plant + bench in the hallway
  rr(612, 944, 34, 30, 5, '#e8590c', OUT, 2.5);
  for (const [lx, ly, a] of [[618, 926, -0.6], [629, 918, 0], [640, 926, 0.6]]) ell(lx, ly, 7, 15, '#40c057', OUT, 1.5, a);

  if (night) {
    c.fillStyle = 'rgba(30,20,70,.64)'; c.fillRect(HALL_L, PLAY_TOP, 694 - HALL_L, PLAY_BOT - PLAY_TOP);
    c.globalCompositeOperation = 'lighter';
    for (const y of [420, 660, 900]) {
      const rg = c.createRadialGradient(392, y, 4, 392, y, 150);
      rg.addColorStop(0, 'rgba(255,230,150,.28)'); rg.addColorStop(1, 'rgba(255,230,150,0)');
      c.fillStyle = rg; c.fillRect(HALL_L, y - 150, 300, 300);
    }
    c.globalCompositeOperation = 'source-over';
  }
}

/* ---------------- defenses (dynamic) ---------------- */
export function drawDivider(nightK) {
  const c = G.ctx;
  rr(ROOM_R - 2, PLAY_TOP, HALL_L - ROOM_R + 4, PLAY_BOT - PLAY_TOP, 3, nightK > 0.5 ? '#5d4a86' : '#b9a5e8', OUT, 2.5);
  c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(ROOM_R + 3, PLAY_TOP + 4, 5, PLAY_BOT - PLAY_TOP - 8);
}

/** d = { lvl, hp, broken, flash, shield } */
export function drawDefense(kind, d, t) {
  const c = G.ctx;
  const g = DEF_GEOM[kind];
  const x0 = ROOM_R - 10, w = HALL_L - ROOM_R + 20, y0 = g.y0, h = g.y1 - g.y0;
  const frac = d.hp / defenseMaxHp(kind, d.lvl);
  const shake = d.flash > 0 ? Math.sin(t * 60) * 2 * d.flash : 0;
  c.save(); c.translate(shake, 0);
  if (d.broken) {
    rr(x0, y0, w, h, 6, '#1a1326', OUT, 3);
    c.fillStyle = '#8d5a39';
    for (let i = 0; i < 4; i++) { c.save(); c.translate(x0 + 8 + (i % 2) * 18, y0 + 14 + i * (h / 4)); c.rotate(0.6 - i * 0.4); c.fillRect(-6, -3, 22, 6); c.restore(); }
  } else if (kind === 'door') {
    rr(x0, y0, w, h, 6, lg(x0, 0, x0 + w, 0, ['#8d5a39', '#b07a4f', '#8d5a39']), OUT, 3);
    rr(x0 + 6, y0 + 10, w - 12, h / 2 - 16, 4, null, 'rgba(60,30,10,.5)', 2);
    rr(x0 + 6, y0 + h / 2 + 4, w - 12, h / 2 - 16, 4, null, 'rgba(60,30,10,.5)', 2);
    ell(x0 + w - 9, y0 + h / 2, 4, 4, '#ffd43b', OUT, 1.5);
    // number plate on the hallway side
    rr(HALL_L + 4, y0 + 18, 42, 22, 4, '#fff3bf', OUT, 2);
    c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText('404', HALL_L + 25, y0 + 30);
  } else if (kind === 'window') {
    rr(x0, y0, w, h, 6, '#f1f3f5', OUT, 3);
    rr(x0 + 5, y0 + 5, w - 10, h - 10, 3, G.night ? '#3b4a8c' : '#a5d8ff');
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0 + w / 2, y0 + 4); c.lineTo(x0 + w / 2, y0 + h - 4); c.moveTo(x0 + 4, y0 + h / 2); c.lineTo(x0 + w - 4, y0 + h / 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x0 + 8, y0 + 10, 4, h / 3);
    // curtain (room side)
    rr(x0 - 12, y0 - 4, 14, h + 8, 6, lg(x0 - 12, 0, x0 + 2, 0, ['#ff8fab', '#f06595']), OUT, 2);
  } else {
    rr(x0, y0, w, h, 4, '#c9b6f0', OUT, 3);
    c.strokeStyle = 'rgba(80,60,120,.35)'; c.lineWidth = 1.5;
    for (let yy = y0 + 14; yy < y0 + h; yy += 14) { c.beginPath(); c.moveTo(x0 + 2, yy); c.lineTo(x0 + w - 2, yy); c.stroke(); }
    // poster on the room side
    c.save(); c.translate(x0 - 4, y0 + h / 2); c.rotate(-0.05);
    rr(-22, -30, 26, 60, 3, '#fff', OUT, 2); rr(-19, -26, 20, 40, 2, lg(0, -26, 0, 14, ['#ffa94d', '#ff6b6b']));
    c.restore();
  }
  if (!d.broken) {
    // planks per 3 levels, rivets from lvl 7
    const planks = Math.floor(d.lvl / 3);
    for (let i = 0; i < planks; i++) {
      c.save(); c.translate(HALL_L + 2, y0 + 20 + i * ((h - 40) / Math.max(1, planks - 1 || 1))); c.rotate(i % 2 ? 0.25 : -0.25);
      rr(-8, -6, 22, 12, 3, '#c8875a', OUT, 2); c.restore();
    }
    if (d.lvl >= 7) { for (const yy of [y0 + 8, y0 + h - 8]) { ell(x0 + 6, yy, 3, 3, '#adb5bd', OUT, 1); ell(x0 + w - 6, yy, 3, 3, '#adb5bd', OUT, 1); } }
    // cracks
    c.strokeStyle = OUT; c.lineWidth = 2;
    if (frac < 0.66) { c.beginPath(); c.moveTo(x0 + 6, y0 + h * 0.3); c.lineTo(x0 + 16, y0 + h * 0.38); c.lineTo(x0 + 12, y0 + h * 0.48); c.lineTo(x0 + 26, y0 + h * 0.56); c.stroke(); }
    if (frac < 0.33) { c.beginPath(); c.moveTo(x0 + w - 4, y0 + h * 0.65); c.lineTo(x0 + w - 16, y0 + h * 0.7); c.lineTo(x0 + w - 10, y0 + h * 0.8); c.lineTo(x0 + 8, y0 + h * 0.86); c.stroke(); }
    if (d.shield > 0) { c.globalAlpha = 0.5 + 0.2 * Math.sin(t * 10); rr(x0 - 6, y0 - 6, w + 12, h + 12, 10, null, '#ffe066', 5); c.globalAlpha = 1; }
  }
  c.restore();
  // HP bar (hallway side)
  const col = frac > 0.6 ? '#51cf66' : frac > 0.3 ? '#fcc419' : '#ff6b6b';
  bar(HALL_L + 12, y0 - 18, 76, 14, frac, col);
}

export function defenseHit(kind, x, y) {
  const g = DEF_GEOM[kind];
  return x >= ROOM_R - 34 && x <= HALL_L + 64 && y >= g.y0 - 24 && y <= g.y1 + 10;
}

/* ---------------- slots ---------------- */
export function drawSlotEmpty(x, y, t, locked, glow) {
  const c = G.ctx;
  c.save();
  c.setLineDash([10, 8]); c.lineDashOffset = -t * 20;
  ell(x, y, 50, 36, locked ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.22)', locked ? 'rgba(43,34,53,.45)' : (glow ? '#ffd43b' : 'rgba(43,34,53,.7)'), glow ? 5 : 3);
  c.restore();
  if (locked) icon('lock', x, y - 2, 30);
  else {
    if (glow) { c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 6); ell(x, y, 58, 42, null, '#fff3bf', 6); c.globalAlpha = 1; }
    c.strokeStyle = OUT; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 12, y); c.lineTo(x + 12, y); c.moveTo(x, y - 12); c.lineTo(x, y + 12); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke();
  }
}

export function drawLevelStars(x, y, lvl, max) {
  // compact: up to 5 stars, gold stars count past 5
  const n = Math.min(5, lvl > 5 ? lvl - 5 : lvl);
  const gold = lvl > 5;
  for (let i = 0; i < n; i++) star(x - (n - 1) * 7 + i * 14, y, 7, gold ? '#ffd43b' : '#e9ecef');
  if (lvl >= max) star(x, y - 14, 9, '#ff922b');
}

/* ---------------- character ---------------- */
/** pose: idle | walk | work | hide | scared. At night the kid holds a flashlight. */
export function drawKid(x, y, pose, t, face) {
  const c = G.ctx;
  if (pose === 'hide') {
    // a trembling lump under the blanket, hair tuft and two eyes peeking out
    const bob = Math.sin(t * 9) * 2, bx = BED.x + 138, by = BED.y + 70 + bob;
    ell(bx + 4, by + 30, 46, 10, 'rgba(0,0,0,.18)');
    ell(bx, by, 46, 40, lg(0, by - 40, 0, by + 40, ['#748ffc', '#3b5bdb']), OUT, 3);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = -30; i < 40; i += 18) c.fillRect(bx + i, by - 32, 6, 60);
    ell(bx - 30, by - 8, 18, 14, '#5a3420', OUT, 2.5);
    for (const ex of [-36, -24]) { ell(bx + ex, by - 8, 5.5, 6.5, '#fff', OUT, 1.5); ell(bx + ex + 1, by - 7, 2.2, 2.8, OUT); ell(bx + ex, by - 9, 1, 1, '#fff'); }
    return;
  }
  const night = G.night;
  const bob = pose === 'walk' ? Math.abs(Math.sin(t * 12)) * 4 : pose === 'scared' ? Math.sin(t * 40) * 1.5 : Math.sin(t * 3) * 1.2;
  const sx = pose === 'scared' ? Math.sin(t * 50) * 2 : 0;
  c.save(); c.translate(x + sx, y - bob);
  ell(0, 35 + bob, 22, 7, 'rgba(20,10,30,.22)');
  // legs + sneakers
  const sw = pose === 'walk' ? Math.sin(t * 12) * 7 : 0;
  rr(-11 + sw, 10, 10, 20, 4, lg(0, 10, 0, 30, ['#4c5d99', '#334075']), OUT, 2);
  rr(1 - sw, 10, 10, 20, 4, lg(0, 10, 0, 30, ['#4c5d99', '#334075']), OUT, 2);
  rr(-15 + sw, 26, 16, 9, 4.5, '#f8f9fa', OUT, 2); rr(-1 - sw, 26, 16, 9, 4.5, '#f8f9fa', OUT, 2);
  c.fillStyle = '#ff6b6b'; c.fillRect(-14 + sw, 31.5, 14, 2); c.fillRect(0 - sw, 31.5, 14, 2);
  // hoodie (hood behind the neck, body, pocket, drawstrings)
  ell(0, -15, 16, 7, '#0ca678', OUT, 2);
  rr(-17, -16, 34, 30, 12, lg(0, -16, 0, 14, ['#38d9a9', '#099268']), OUT, 2.5);
  rr(-11, 1, 22, 9, 4, 'rgba(0,40,30,.16)');
  c.strokeStyle = 'rgba(0,40,30,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-11, 1); c.lineTo(11, 1); c.stroke();
  c.strokeStyle = '#f1f3f5'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, -13); c.lineTo(-5, -4); c.moveTo(4, -13); c.lineTo(5, -4); c.stroke();
  rr(-13, -14, 6, 10, 3, 'rgba(255,255,255,.18)');
  // arms (sleeves + hands); right hand holds the flashlight at night
  const arm = pose === 'work' ? Math.sin(t * 22) * 4 : pose === 'scared' ? -8 : 0;
  rr(-25, -12 + arm, 10, 20, 5, '#20c997', OUT, 2); ell(-20, 9 + arm, 5, 5, '#ffd6ad', OUT, 1.5);
  rr(15, -12 - arm, 10, 20, 5, '#20c997', OUT, 2); ell(20, 9 - arm, 5, 5, '#ffd6ad', OUT, 1.5);
  if (night && pose !== 'work') {
    const fy = 4 - arm, dir = face < 0 ? -1 : 1;
    if (G.glow) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(22 + dir * 10, fy, 2, 22 + dir * 60, fy - 6, 70);
      g.addColorStop(0, 'rgba(255,245,200,.35)'); g.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(22 + dir * 8, fy - 3); c.lineTo(22 + dir * 90, fy - 34); c.lineTo(22 + dir * 90, fy + 22); c.closePath(); c.fill();
      c.restore();
    }
    c.save(); c.translate(21, fy); c.rotate(dir > 0 ? -0.15 : Math.PI + 0.15);
    rr(-4, -4, 16, 8, 3, '#495057', OUT, 1.8); rr(10, -5.5, 5, 11, 2, '#ffe066', OUT, 1.5);
    c.restore();
  }
  // head
  ell(-20, -32, 4.5, 5.5, '#ffcfa0', OUT, 2); ell(20, -32, 4.5, 5.5, '#ffcfa0', OUT, 2);
  ell(0, -34, 21, 19.5, lg(0, -54, 0, -14, ['#ffe6cc', '#ffcc99']), OUT, 2.5);
  // hair: rounded cap with a spiky fringe and a top curl
  c.beginPath(); c.moveTo(-21.5, -33);
  c.bezierCurveTo(-24, -60, 24, -60, 21.5, -33);
  c.lineTo(16, -42); c.lineTo(11, -38); c.lineTo(5, -44); c.lineTo(-1, -39); c.lineTo(-7, -45); c.lineTo(-13, -40); c.lineTo(-17, -43);
  c.closePath(); c.fillStyle = lg(0, -58, 0, -33, ['#7a4a2a', '#4a2a17']); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
  c.beginPath(); c.moveTo(-2, -52); c.quadraticCurveTo(4, -64, 11, -57); c.strokeStyle = OUT; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#6b4226'; c.lineWidth = 2.5; c.stroke();
  c.beginPath(); c.arc(-6, -46, 9, Math.PI * 1.1, Math.PI * 1.5); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2.5; c.stroke();
  // face
  const ex = (face || 0) * 2.5;
  c.strokeStyle = OUT; c.lineWidth = 2; c.lineCap = 'round';
  if (pose === 'scared') {
    for (const sd of [-1, 1]) {
      ell(sd * 8, -30, 5.5, 6.5, '#fff', OUT, 1.6); ell(sd * 8 + ex, -29, 2, 2.4, OUT); ell(sd * 8 + ex - 0.8, -30, 0.8, 0.8, '#fff');
      c.beginPath(); c.moveTo(sd * 4.5, -41.5); c.lineTo(sd * 11, -39); c.strokeStyle = '#4a2a17'; c.lineWidth = 2.6; c.stroke();
    }
    c.strokeStyle = OUT; c.lineWidth = 2;
    ell(0, -20, 3.2, 4.2, '#7a2e2e', OUT, 1.5);
    ell(16, -40, 2.4, 3.6, '#a5d8ff', OUT, 1); // sweat drop
  } else {
    for (const sd of [-1, 1]) {
      ell(sd * 8, -30, 4.6, 5.4, '#fff', OUT, 1.5); ell(sd * 8 + ex, -29.5, 2.7, 3.2, '#3b2a1e'); ell(sd * 8 + ex - 1, -31, 1.1, 1.1, '#fff');
      c.beginPath(); c.moveTo(sd * 5.5, -38.5); c.lineTo(sd * 10.5, -38); c.strokeStyle = '#4a2a17'; c.lineWidth = 2.6; c.stroke();
    }
    c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath();
    if (pose === 'work') { c.moveTo(-3, -21); c.lineTo(3, -21); } else c.arc(ex * 0.5, -23, 4.5, 0.25, Math.PI - 0.25);
    c.stroke();
  }
  ell(-13, -23, 3.6, 2.2, 'rgba(255,110,110,.4)'); ell(13, -23, 3.6, 2.2, 'rgba(255,110,110,.4)');
  c.restore();
}
