// Room + hallway art. Static parts are cached to offscreen canvases (day and night versions);
// defenses, character and slots are drawn each frame.
import { G, OUT, rr, ell, lg, bar, icon, star, cbox, cell } from './gfx.js';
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
export const SUPPORT_POS = [[92, 420], [118, 606], [82, 752]];
export const DESK = { x: 30, y: 178, w: 172, h: 84 };
export const DESK_SPOT = [116, 300];
export const BED = { x: 18, y: 824, w: 196, h: 140 };
export const BED_SPOT = [116, 894];
export const IDLE_SPOT = [186, 494];
// intern desks (open after 3 and 5 finished runs)
export const INTERN_POS = [[246, 292], [192, 776]];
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
/* Same look as the characters: chunky dark outlines, gradient fills with a cel-shade band, gloss
   strips and soft contact shadows. The camera looks down at a slight tilt, so furniture shows a
   top face plus a thin, darker front face. */
function plant(x, y, s) {
  const c = G.ctx;
  c.save(); c.translate(x, y); c.scale(s, s);
  ell(2, 14, 18, 6, 'rgba(25,12,40,.22)');
  const leaves = [[-11, -14, -0.75, 15], [11, -14, 0.75, 15], [-5, -22, -0.25, 17], [6, -24, 0.3, 16], [0, -12, 0, 12]];
  for (const [lx, ly, a, len] of leaves) {
    c.save(); c.translate(lx, ly); c.rotate(a);
    ell(0, 0, len * 0.42, len, lg(0, -len, 0, len, ['#8ce99a', '#2f9e44']), OUT, 3);
    c.strokeStyle = 'rgba(20,80,30,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -len * 0.75); c.lineTo(0, len * 0.8); c.stroke();
    c.restore();
  }
  cbox(-14, -2, 28, 18, 5, '#ff922b', '#c94a0c', { lw: 3 });
  cbox(-17, -6, 34, 8, 4, '#ffa94d', '#e8590c', { lw: 3, shade: 0 });
  c.restore();
}

function drawRoom(night) {
  const c = G.ctx;
  // floor planks: each plank has its own gradient, seams, grain and nail heads
  const R = makeRng(7);
  c.save(); c.beginPath(); c.rect(12, 196, ROOM_R - 12, PLAY_BOT - 196); c.clip();
  for (let y = 196; y < PLAY_BOT; y += 30) {
    let x = 12 - R() * 140;
    while (x < ROOM_R) {
      const len = 130 + R() * 110, tn = R(), L = night ? 34 + tn * 6 : 60 + tn * 7;
      c.fillStyle = lg(0, y, 0, y + 30, [`hsl(${28 + tn * 6},${50 + tn * 10}%,${L + 5}%)`, `hsl(${26 + tn * 6},${48 + tn * 10}%,${L - 4}%)`]);
      c.fillRect(x, y, len, 30);
      c.strokeStyle = 'rgba(120,70,30,.16)'; c.lineWidth = 1.4;
      for (let g = 0; g < 2; g++) { const gy = y + 7 + R() * 16; c.beginPath(); c.moveTo(x + 6, gy); c.bezierCurveTo(x + len * 0.3, gy + R() * 4 - 2, x + len * 0.6, gy + R() * 4 - 2, x + len - 6, gy); c.stroke(); }
      if (R() < 0.35) ell(x + len * (0.3 + R() * 0.4), y + 15, 4, 2.5, 'rgba(110,60,25,.25)');
      c.fillStyle = 'rgba(70,35,15,.5)'; c.fillRect(x + len - 2, y, 2, 30);
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, 1.5, 30);
      ell(x + len - 8, y + 8, 1.4, 1.4, 'rgba(60,30,10,.45)'); ell(x + len - 8, y + 22, 1.4, 1.4, 'rgba(60,30,10,.45)');
      x += len;
    }
    c.fillStyle = 'rgba(70,35,15,.42)'; c.fillRect(12, y + 28, ROOM_R, 2);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(12, y, ROOM_R, 2);
  }
  // ambient occlusion along every wall
  c.fillStyle = lg(0, 196, 0, 246, ['rgba(50,25,10,.42)', 'rgba(50,25,10,0)']); c.fillRect(12, 196, ROOM_R, 50);
  c.fillStyle = lg(14, 0, 44, 0, ['rgba(50,25,10,.3)', 'rgba(50,25,10,0)']); c.fillRect(14, 196, 30, PLAY_BOT);
  c.fillStyle = lg(0, PLAY_BOT - 40, 0, PLAY_BOT - 12, ['rgba(50,25,10,0)', 'rgba(50,25,10,.3)']); c.fillRect(12, PLAY_BOT - 40, ROOM_R, 28);
  c.restore();

  // back wall: wallpaper with a soft diamond pattern, wainscot and baseboard
  c.fillStyle = lg(0, PLAY_TOP, 0, 168, night ? ['#7462a6', '#5b4a88'] : ['#f3eaff', '#dccbff']);
  c.fillRect(12, PLAY_TOP, ROOM_R - 12, 58);
  c.fillStyle = night ? 'rgba(255,255,255,.07)' : 'rgba(150,110,220,.14)';
  for (let y = PLAY_TOP + 10; y < 164; y += 16) for (let x = 20 + ((y / 16) % 2) * 12; x < ROOM_R; x += 24) { c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 4, y); c.lineTo(x, y + 4); c.lineTo(x - 4, y); c.closePath(); c.fill(); }
  cbox(12, 163, ROOM_R - 12, 28, 3, '#b77a4c', '#8d5a39', { lw: 3, gloss: 0.25 });
  c.strokeStyle = 'rgba(60,30,15,.35)'; c.lineWidth = 2;
  for (let x = 40; x < ROOM_R; x += 44) { c.beginPath(); c.roundRect(x - 16, 169, 32, 16, 3); c.stroke(); }
  cbox(12, 188, ROOM_R - 12, 9, 2, '#6b4029', '#4a2b1a', { lw: 3, shade: 0, gloss: 0.15 });

  // back window with sky
  cbox(222, 116, 104, 52, 7, '#f8f0e3', '#d9c7ad', { lw: 4, shade: 0 });
  c.fillStyle = lg(0, 122, 0, 162, night ? ['#1f1b4d', '#3b2f6b'] : ['#74c0fc', '#d0ebff']);
  c.beginPath(); c.roundRect(229, 122, 90, 40, 4); c.fill();
  if (night) {
    ell(300, 134, 8, 8, '#fff3bf'); ell(304, 131, 7, 7, '#1f1b4d');
    for (const [sx, sy] of [[240, 130], [262, 150], [282, 128], [252, 140]]) ell(sx, sy, 1.5, 1.5, '#fff');
  } else { ell(250, 142, 15, 7, '#fff'); ell(263, 137, 10, 7, '#fff'); ell(298, 132, 9, 5, 'rgba(255,255,255,.8)'); }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(234, 160); c.lineTo(250, 124); c.lineTo(258, 124); c.lineTo(242, 160); c.closePath(); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 3.5; c.beginPath(); c.moveTo(274, 120); c.lineTo(274, 164); c.moveTo(226, 142); c.lineTo(322, 142); c.stroke();
  c.strokeStyle = '#f8f0e3'; c.lineWidth = 1.5; c.stroke();
  c.beginPath(); c.roundRect(229, 122, 90, 40, 4); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
  cbox(216, 163, 116, 9, 3, '#fff8ec', '#d9c7ad', { lw: 3, shade: 0 });

  // shelf with books
  cbox(28, 147, 124, 10, 3, '#b77a4c', '#7f4f30', { lw: 3, shade: 0 });
  for (const bx of [40, 136]) cbox(bx - 3, 155, 6, 10, 2, '#7f4f30', '#5a3a26', { lw: 2.5, gloss: 0, shade: 0 });
  ['#e03131', '#1c7ed6', '#f59f00', '#2f9e44', '#ae3ec9', '#f06595', '#20c997'].forEach((col, i) => {
    const hgt = 27 - (i % 3) * 4, x = 34 + i * 14;
    cbox(x, 147 - hgt, 12, hgt, 2.5, col, col, { lw: 2.5, shade: 0.6, gloss: 0.3 });
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 2, 147 - hgt + 5, 8, 2.5);
  });
  c.save(); c.translate(140, 146); c.rotate(0.35); cbox(-6, -24, 12, 24, 2.5, '#ffd43b', '#fab005', { lw: 2.5, shade: 0.6 }); c.restore();

  // wall clock
  cell(178, 136, 19, 19, '#ffffff', '#ced4da', { lw: 4, drop: 3 });
  ell(178, 136, 13.5, 13.5, '#fff8e7', OUT, 2);
  c.strokeStyle = OUT; c.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.beginPath(); c.moveTo(178 + Math.cos(a) * 10, 136 + Math.sin(a) * 10); c.lineTo(178 + Math.cos(a) * 12.5, 136 + Math.sin(a) * 12.5); c.stroke(); }
  c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(178, 136); c.lineTo(178, 127); c.moveTo(178, 136); c.lineTo(185, 139); c.stroke();
  ell(178, 136, 2.5, 2.5, '#e03131');

  // rug with fringe, rings and a little moon-and-stars motif
  ell(112, 614, 100, 70, 'rgba(50,25,10,.22)');
  c.strokeStyle = night ? '#a89ac9' : '#e5dbff'; c.lineWidth = 2.5; c.lineCap = 'round';
  for (let i = -3; i <= 3; i++) for (const sd of [-1, 1]) { const yy = 606 + i * 13; const xx = 106 + sd * 92 * Math.sqrt(Math.max(0, 1 - ((yy - 606) / 64) ** 2)); c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + sd * 9, yy); c.stroke(); }
  cell(106, 606, 92, 64, '#845ef7', '#6741d9', { lw: 4, gloss: 0.2 });
  ell(106, 606, 76, 50, null, '#e5dbff', 3.5);
  c.save(); c.setLineDash([4, 6]); ell(106, 606, 66, 42, null, 'rgba(255,255,255,.55)', 2); c.restore();
  ell(106, 606, 44, 28, lg(0, 578, 0, 634, ['#d0bfff', '#9775fa']), OUT, 2.5);
  ell(98, 604, 13, 13, '#fff3bf', OUT, 2); ell(104, 600, 11, 11, '#b197fc');
  for (const [sx, sy, sr] of [[124, 596, 5], [128, 614, 3.5], [116, 620, 3]]) star(sx, sy, sr, '#fff3bf');

  // desk: top face + front face, laptop, mug, notes, pencil
  const d = DESK;
  rr(d.x + 6, d.y + 12, d.w, d.h, 10, 'rgba(50,25,10,.26)');
  cbox(d.x, d.y + d.h - 20, d.w, 20, 8, '#8d5a39', '#5a3a26', { lw: 4, shade: 0, gloss: 0.15 });
  cbox(d.x, d.y, d.w, d.h - 14, 10, '#dba06a', '#b77a4c', { lw: 4, shade: 0 });
  c.strokeStyle = 'rgba(110,60,25,.2)'; c.lineWidth = 1.5;
  for (const gy of [d.y + 20, d.y + 44, d.y + 58]) { c.beginPath(); c.moveTo(d.x + 8, gy); c.bezierCurveTo(d.x + 60, gy - 3, d.x + 110, gy + 3, d.x + d.w - 8, gy); c.stroke(); }
  // laptop: open screen standing up + keyboard base
  cbox(d.x + 46, d.y + 50, 80, 18, 4, '#ced4da', '#868e96', { lw: 3, shade: 0 });
  c.fillStyle = 'rgba(43,34,53,.45)'; for (let k = 0; k < 7; k++) c.fillRect(d.x + 52 + k * 10, d.y + 54, 7, 3); c.fillRect(d.x + 66, d.y + 60, 40, 3);
  cbox(d.x + 50, d.y + 10, 72, 44, 6, '#5c5f66', '#2b2d31', { lw: 3.5, shade: 0, gloss: 0.15 });
  c.fillStyle = lg(0, d.y + 15, 0, d.y + 49, night ? ['#91d5ff', '#4c6ef5'] : ['#d0ebff', '#74c0fc']); c.beginPath(); c.roundRect(d.x + 56, d.y + 15, 60, 34, 3); c.fill();
  [[0, 30], [6, 22], [6, 34], [0, 16]].forEach(([lx, lw], i) => { c.fillStyle = i === 2 ? 'rgba(255,212,59,.9)' : 'rgba(255,255,255,.85)'; c.fillRect(d.x + 61 + lx, d.y + 20 + i * 7, lw, 3); });
  // mug with coffee and steam
  cbox(d.x + 134, d.y + 20, 26, 30, 7, '#ffe066', '#f59f00', { lw: 3 });
  c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.arc(d.x + 162, d.y + 34, 6, -1.2, 1.2); c.stroke(); c.strokeStyle = '#fcc419'; c.lineWidth = 2.5; c.stroke();
  ell(d.x + 147, d.y + 24, 10, 3.5, '#7a4a28', OUT, 1.5);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(d.x + 143, d.y + 16); c.bezierCurveTo(d.x + 138, d.y + 10, d.x + 148, d.y + 6, d.x + 143, d.y); c.moveTo(d.x + 152, d.y + 16); c.bezierCurveTo(d.x + 147, d.y + 10, d.x + 157, d.y + 6, d.x + 152, d.y + 1); c.stroke();
  // notes + pencil
  c.save(); c.translate(d.x + 25, d.y + 40); c.rotate(-0.08);
  cbox(-14, -18, 28, 36, 3, '#ffffff', '#e9ecef', { lw: 2.5, shade: 0 });
  c.strokeStyle = '#74c0fc'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-9, -9 + i * 7); c.lineTo(9, -9 + i * 7); c.stroke(); }
  c.restore();
  c.save(); c.translate(d.x + 30, d.y + 50); c.rotate(-0.7); cbox(-14, -2.5, 24, 5, 2, '#ffd43b', '#fab005', { lw: 2, shade: 0, gloss: 0 }); ell(12, 0, 3.5, 2.5, '#f1c3a1', OUT, 1.5); c.restore();
  // desk chair seat (the kid sits on it)
  cell(DESK_SPOT[0], DESK_SPOT[1] + 8, 31, 21, '#f783ac', '#c2255c', { lw: 4, drop: 5 });
  ell(DESK_SPOT[0], DESK_SPOT[1] + 8, 20, 12, null, 'rgba(255,255,255,.35)', 2);

  // bed: headboard with knobs, sheet, pillow, quilted blanket with a folded cuff
  const b = BED;
  rr(b.x + 6, b.y + 10, b.w, b.h, 16, 'rgba(50,25,10,.26)');
  cbox(b.x, b.y + b.h - 18, b.w, 18, 10, '#8d5a39', '#5a3a26', { lw: 4, shade: 0, gloss: 0.15 });
  cbox(b.x, b.y, b.w, b.h - 10, 14, '#b77a4c', '#8d5a39', { lw: 4, shade: 0 });
  cbox(b.x + 26, b.y + 6, b.w - 32, b.h - 24, 12, '#fffdf8', '#ece4d6', { lw: 3, shade: 0 });
  cbox(b.x + 32, b.y + 20, 54, b.h - 50, 16, '#ffffff', '#dee2e6', { lw: 3 });
  c.strokeStyle = 'rgba(120,110,140,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x + 59, b.y + 28); c.quadraticCurveTo(b.x + 54, b.y + b.h / 2 - 5, b.x + 59, b.y + b.h - 38); c.stroke();
  cbox(b.x + 92, b.y + 2, b.w - 96, b.h - 16, 14, '#748ffc', '#3b5bdb', { lw: 4 });
  c.save(); c.beginPath(); c.roundRect(b.x + 92, b.y + 2, b.w - 96, b.h - 16, 14); c.clip();
  c.setLineDash([5, 5]); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2;
  for (let i = b.x + 118; i < b.x + b.w; i += 26) { c.beginPath(); c.moveTo(i, b.y + 2); c.lineTo(i, b.y + b.h); c.stroke(); }
  for (let j = b.y + 30; j < b.y + b.h - 14; j += 30) { c.beginPath(); c.moveTo(b.x + 92, j); c.lineTo(b.x + b.w, j); c.stroke(); }
  c.setLineDash([]);
  for (let i = b.x + 118; i < b.x + b.w; i += 26) for (let j = b.y + 30; j < b.y + b.h - 14; j += 30) star(i, j, 4, '#fff3bf');
  c.restore();
  cbox(b.x + 86, b.y + 2, 24, b.h - 16, 10, '#edf2ff', '#bac8ff', { lw: 3.5 });
  cbox(b.x - 6, b.y - 8, 30, b.h + 4, 12, '#a8714a', '#6b4029', { lw: 4 });
  for (const ky of [b.y - 6, b.y + b.h - 6]) cell(b.x + 9, ky, 9, 9, '#dba06a', '#8d5a39', { lw: 3 });

  // plant in the corner
  plant(319, 222, 0.95);

  // wall caps (top of the room's outer walls)
  cbox(2, PLAY_TOP, 13, PLAY_BOT - PLAY_TOP, 4, '#7f4f30', '#5a3a26', { lw: 3, shade: 0, gloss: 0.18 });
  cbox(2, PLAY_BOT - 13, ROOM_R, 13, 4, '#7f4f30', '#5a3a26', { lw: 3, shade: 0, gloss: 0.18 });
  cbox(2, PLAY_TOP, ROOM_R, 7, 3, '#7f4f30', '#5a3a26', { lw: 3, shade: 0, gloss: 0 });

  if (night) {
    c.fillStyle = 'rgba(25,18,60,.5)'; c.fillRect(0, PLAY_TOP, ROOM_R, PLAY_BOT - PLAY_TOP);
    // warm desk lamp + laptop glow, and a soft glow over the bed
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(116, 250, 10, 116, 250, 260);
    rg.addColorStop(0, 'rgba(255,190,90,.35)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = rg; c.fillRect(0, PLAY_TOP, ROOM_R, 500);
    const lg2 = c.createRadialGradient(116, 214, 4, 116, 214, 70);
    lg2.addColorStop(0, 'rgba(120,180,255,.35)'); lg2.addColorStop(1, 'rgba(120,180,255,0)');
    c.fillStyle = lg2; c.fillRect(40, 140, 150, 150);
    const rg2 = c.createRadialGradient(130, 860, 10, 130, 860, 200);
    rg2.addColorStop(0, 'rgba(255,170,120,.22)'); rg2.addColorStop(1, 'rgba(255,170,120,0)');
    c.fillStyle = rg2; c.fillRect(0, 640, ROOM_R, 350);
    c.globalCompositeOperation = 'source-over';
  }
}

/* ---------------- hallway ---------------- */
function shirt(x, y, col, w) {
  const c = G.ctx;
  c.save(); c.translate(x, y);
  c.beginPath();
  c.moveTo(-w * 0.3, 0); c.lineTo(-w * 0.5, w * 0.18); c.lineTo(-w * 0.38, w * 0.34); c.lineTo(-w * 0.28, w * 0.28);
  c.lineTo(-w * 0.28, w * 0.95); c.lineTo(w * 0.28, w * 0.95); c.lineTo(w * 0.28, w * 0.28); c.lineTo(w * 0.38, w * 0.34);
  c.lineTo(w * 0.5, w * 0.18); c.lineTo(w * 0.3, 0); c.quadraticCurveTo(0, w * 0.16, -w * 0.3, 0); c.closePath();
  c.fillStyle = col; c.fill();
  c.save(); c.clip(); c.fillStyle = 'rgba(30,15,50,.18)'; c.fillRect(w * 0.05, w * 0.2, w, w); c.restore();
  c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-w * 0.2, w * 0.3, w * 0.12, w * 0.5);
  ell(0, -1, 2, 2, '#ced4da', OUT, 1.2); // peg
  c.restore();
}

function drawHall(night) {
  const c = G.ctx;
  // bevelled floor tiles with grout, scuffs and specks
  const R = makeRng(11);
  for (let y = PLAY_TOP; y < PLAY_BOT; y += 40) {
    for (let x = HALL_L; x < 694; x += 40) {
      const odd = ((x - HALL_L) / 40 + (y - PLAY_TOP) / 40) % 2, w = Math.min(40, 694 - x);
      c.fillStyle = lg(x, y, x + 40, y + 40, odd ? ['#eef0f4', '#dfe3ea'] : ['#ffffff', '#eef1f5']);
      c.fillRect(x, y, w, 40);
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x + 2, y + 2, w - 4, 2); c.fillRect(x + 2, y + 2, 2, 36);
      c.fillStyle = 'rgba(110,115,140,.18)'; c.fillRect(x + 2, y + 36, w - 4, 2.5); c.fillRect(x + w - 4.5, y + 2, 2.5, 36);
      if (R() < 0.18) ell(x + 8 + R() * 24, y + 8 + R() * 24, 1.5 + R() * 2, 1 + R(), 'rgba(110,100,140,.22)');
    }
  }
  c.strokeStyle = 'rgba(110,115,140,.45)'; c.lineWidth = 1.8;
  for (let x = HALL_L; x <= 694; x += 40) { c.beginPath(); c.moveTo(x, PLAY_TOP); c.lineTo(x, PLAY_BOT); c.stroke(); }
  for (let y = PLAY_TOP; y <= PLAY_BOT; y += 40) { c.beginPath(); c.moveTo(HALL_L, y); c.lineTo(694, y); c.stroke(); }
  // scuff trail down the middle (years of students walking)
  c.fillStyle = 'rgba(120,110,150,.07)'; c.beginPath(); c.ellipse(540, 560, 60, 420, 0, 0, Math.PI * 2); c.fill();
  // occlusion against both walls
  c.fillStyle = lg(HALL_L, 0, HALL_L + 46, 0, ['rgba(60,40,90,.3)', 'rgba(60,40,90,0)']); c.fillRect(HALL_L, PLAY_TOP, 46, PLAY_BOT - PLAY_TOP);
  c.fillStyle = lg(660, 0, 690, 0, ['rgba(60,40,90,0)', 'rgba(60,40,90,.22)']); c.fillRect(660, PLAY_TOP, 30, PLAY_BOT - PLAY_TOP);

  // sky strip beyond the railing
  c.fillStyle = lg(0, PLAY_TOP, 0, PLAY_BOT, night ? ['#1c1748', '#3b2f6b'] : ['#74c0fc', '#d0ebff']);
  c.fillRect(694, PLAY_TOP, 26, PLAY_BOT - PLAY_TOP);
  if (night) { const Rs = makeRng(3); for (let i = 0; i < 26; i++) ell(697 + Rs() * 20, PLAY_TOP + Rs() * 860, 1.2, 1.2, '#fff'); ell(708, 200, 9, 9, '#fff3bf'); ell(712, 196, 7, 7, '#1c1748'); }
  else { ell(706, 300, 10, 5, 'rgba(255,255,255,.85)'); ell(712, 620, 12, 5, 'rgba(255,255,255,.85)'); }
  // balcony railing: metal top rail + balusters
  for (let y = PLAY_TOP + 20; y < PLAY_BOT; y += 34) cbox(694, y, 22, 7, 3, '#ced4da', '#868e96', { lw: 2.5, shade: 0, gloss: 0.5 });
  cbox(686, PLAY_TOP - 4, 13, PLAY_BOT - PLAY_TOP + 8, 5, '#adb5bd', '#6c757d', { lw: 3.5, shade: 0, gloss: 0 });
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(689, PLAY_TOP, 3, PLAY_BOT - PLAY_TOP);
  // laundry pinned on the railing (day only)
  if (!night) {
    const cols = ['#ff8787', '#ffd43b', '#69db7c', '#748ffc', '#f783ac'];
    for (let i = 0; i < 5; i++) shirt(706, 352 + i * 120, cols[i], 30 + (i % 2) * 6);
  }
  // stairwell at the top end: dark opening, steps with front faces, rail and an exit sign
  cbox(440, PLAY_TOP - 6, 220, 82, 10, '#3a2f4d', '#1d1728', { lw: 4, shade: 0, gloss: 0 });
  for (let i = 0; i < 4; i++) {
    const sx = 452 + i * 8, sw = 196 - i * 16, sy = PLAY_TOP + 6 + i * 15;
    cbox(sx, sy, sw, 12, 3, night ? '#6a5c93' : '#8f82b5', night ? '#4c3f73' : '#6c5f8f', { lw: 2.5, shade: 0.6, gloss: 0.3 });
  }
  c.strokeStyle = OUT; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(452, PLAY_TOP + 4); c.lineTo(452, PLAY_TOP + 70); c.stroke();
  c.strokeStyle = '#ffc078'; c.lineWidth = 3; c.stroke();
  cbox(522, PLAY_TOP + 1, 56, 17, 4, '#69db7c', '#2f9e44', { lw: 3, shade: 0 });
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(533, PLAY_TOP + 9); c.lineTo(556, PLAY_TOP + 9); c.lineTo(556, PLAY_TOP + 5); c.lineTo(566, PLAY_TOP + 10); c.lineTo(556, PLAY_TOP + 15); c.lineTo(556, PLAY_TOP + 11); c.lineTo(533, PLAY_TOP + 11); c.closePath(); c.fill();
  // wall sconces along the inner wall
  for (const y of [420, 660, 900]) {
    cbox(379, y - 14, 17, 28, 6, '#f1f3f5', '#adb5bd', { lw: 3, shade: 0.6 });
    cell(388, y, 6.5, 6.5, night ? '#fff9db' : '#ffffff', night ? '#ffd43b' : '#e9ecef', { lw: 2, shade: 0 });
  }
  // trash bin near the stairs and a potted plant at the far end
  cbox(654, 200, 28, 28, 7, '#74c0fc', '#1c7ed6', { lw: 3.5, drop: 4, shade: 0 });
  rr(659, 205, 18, 18, 4, '#1d3b5c'); ell(665, 211, 4.5, 3.5, '#f8f9fa', OUT, 1.5); ell(672, 216, 3.5, 3, '#ffe066', OUT, 1.5);
  plant(629, 952, 1.15);

  if (night) {
    c.fillStyle = 'rgba(30,20,70,.64)'; c.fillRect(HALL_L, PLAY_TOP, 694 - HALL_L, PLAY_BOT - PLAY_TOP);
    c.globalCompositeOperation = 'lighter';
    for (const y of [420, 660, 900]) {
      const rg = c.createRadialGradient(392, y, 4, 392, y, 150);
      rg.addColorStop(0, 'rgba(255,230,150,.28)'); rg.addColorStop(1, 'rgba(255,230,150,0)');
      c.fillStyle = rg; c.fillRect(HALL_L, y - 150, 300, 300);
    }
    const eg = c.createRadialGradient(550, PLAY_TOP + 10, 4, 550, PLAY_TOP + 10, 90);
    eg.addColorStop(0, 'rgba(105,219,124,.3)'); eg.addColorStop(1, 'rgba(105,219,124,0)');
    c.fillStyle = eg; c.fillRect(460, PLAY_TOP, 180, 100);
    c.globalCompositeOperation = 'source-over';
  }
}

/* ---------------- defenses (dynamic) ---------------- */
/* The camera looks down at the dorm from above (slightly tilted), so the inner wall is drawn as a
   wall top with its openings: a door slab lying in the wall line, a window sill with glass, and a
   cracked brick section. Light from the window spills onto the room floor. */
const WALL_X = ROOM_R - 2, WALL_W = HALL_L - ROOM_R + 4;

export function drawDivider(nightK) {
  const c = G.ctx, n = nightK > 0.5;
  // soft contact shadows on both floors
  c.fillStyle = lg(WALL_X - 14, 0, WALL_X, 0, ['rgba(40,20,10,0)', 'rgba(40,20,10,.22)']); c.fillRect(WALL_X - 14, PLAY_TOP, 14, PLAY_BOT - PLAY_TOP);
  c.fillStyle = lg(WALL_X + WALL_W, 0, WALL_X + WALL_W + 18, 0, ['rgba(30,20,60,.25)', 'rgba(30,20,60,0)']); c.fillRect(WALL_X + WALL_W, PLAY_TOP, 18, PLAY_BOT - PLAY_TOP);
  // wall segments between the openings (wall top seen from above)
  const ys = [PLAY_TOP, DEF_GEOM.window.y0, DEF_GEOM.window.y1, DEF_GEOM.wall.y0, DEF_GEOM.wall.y1, DEF_GEOM.door.y0, DEF_GEOM.door.y1, PLAY_BOT];
  for (let i = 0; i < ys.length; i += 2) {
    const y0 = ys[i], y1 = ys[i + 1];
    rr(WALL_X, y0, WALL_W, y1 - y0, 3, lg(WALL_X, 0, WALL_X + WALL_W, 0, n ? ['#7563a3', '#4f4075'] : ['#e3d7fa', '#ad98e0']));
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(WALL_X + 4, y0 + 3, 4, y1 - y0 - 6);
    c.fillStyle = 'rgba(30,15,50,.14)'; c.fillRect(WALL_X + WALL_W - 8, y0 + 2, 6, y1 - y0 - 4);
    rr(WALL_X, y0, WALL_W, y1 - y0, 3, null, OUT, 3.5);
  }
}

function jamb(y, n) {
  // door/window frame post that sticks out a little on both sides of the wall
  cbox(WALL_X - 6, y - 7, WALL_W + 12, 14, 4, n ? '#7a5e48' : '#b77a4c', n ? '#4a3626' : '#7f4f30', { lw: 3, shade: 0.65 });
}

/** d = { lvl, hp, broken, flash, shield } */
export function drawDefense(kind, d, t) {
  const c = G.ctx, n = !!G.night;
  const g = DEF_GEOM[kind];
  const x0 = ROOM_R - 10, w = HALL_L - ROOM_R + 20, y0 = g.y0, h = g.y1 - g.y0;
  const cx = WALL_X + WALL_W / 2;
  const frac = d.hp / defenseMaxHp(kind, d.lvl);
  const shake = d.flash > 0 ? Math.sin(t * 60) * 2 * d.flash : 0;

  if (kind === 'window') {
    // light spilling through the window onto the room floor
    c.save(); c.globalCompositeOperation = n ? 'lighter' : 'source-over';
    c.fillStyle = lg(WALL_X, 0, WALL_X - 170, 0, n ? ['rgba(120,150,255,.22)', 'rgba(120,150,255,0)'] : ['rgba(255,240,180,.6)', 'rgba(255,240,180,0)']);
    c.beginPath(); c.moveTo(WALL_X, y0 + 8); c.lineTo(WALL_X - 170, y0 + 40); c.lineTo(WALL_X - 170, y0 + h + 40); c.lineTo(WALL_X, y0 + h - 8); c.closePath(); c.fill();
    c.restore();
  }

  c.save(); c.translate(shake, 0);
  if (kind === 'door') {
    // threshold strip on the floor
    rr(WALL_X - 2, y0, WALL_W + 4, h, 2, n ? '#4a3a2e' : '#a68a6d', OUT, 3);
    if (d.broken) {
      // empty doorway: torn hinge, splinters on both floors
      rr(cx - 3, y0 + 4, 6, 16, 2, '#6b4029', OUT, 1.5);
      debris(c, cx, y0, h, '#b07a4f');
    } else {
      // the door slab seen from above, lying along the wall line (hinge at the top)
      cbox(cx - 9, y0 + 4, 18, h - 8, 5, '#d9965f', '#a0693f', { lw: 3.5, shade: 0.85, drop: 3 });
      c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(cx - 5, y0 + 9, 2.5, h - 18);
      c.strokeStyle = 'rgba(70,35,15,.35)'; c.lineWidth = 1.2;
      for (const dx of [-3, 3]) { c.beginPath(); c.moveTo(cx + dx, y0 + 10); c.lineTo(cx + dx, y0 + h - 10); c.stroke(); }
      for (const hy of [y0 + 12, y0 + h - 18]) cbox(cx - 11, hy, 22, 7, 2, '#e9ecef', '#868e96', { lw: 2.5, shade: 0 }); // hinges
      // knob sticking out on both sides
      for (const sd of [-1, 1]) cell(cx + sd * 13, y0 + h * 0.78, 5, 5, '#fff3bf', '#f59f00', { lw: 2.5, shade: 0 });
      cracks(c, cx - 7, y0, 14, h, frac);
    }
    // doormat with the room number on the hallway side
    c.save(); c.translate(HALL_L + 30, y0 + h / 2);
    cbox(-18, -36, 36, 72, 6, n ? '#7d4545' : '#d9605a', n ? '#552c2c' : '#a33b37', { lw: 3, shade: 0 });
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.5; for (let yy = -30; yy < 34; yy += 6) { c.beginPath(); c.moveTo(-14, yy); c.lineTo(14, yy); c.stroke(); }
    c.rotate(-Math.PI / 2); c.font = 'bold 17px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3.5; c.strokeStyle = OUT; c.strokeText('404', 0, 1); c.fillStyle = '#fff3bf'; c.fillText('404', 0, 1);
    c.restore();
    jamb(y0, n); jamb(y0 + h, n);
  } else if (kind === 'window') {
    // wide sill on both sides of the wall
    rr(WALL_X - 8, y0, WALL_W + 16, h, 4, lg(WALL_X - 8, 0, WALL_X + WALL_W + 8, 0, n ? ['#8f8aa8', '#b3aecb', '#7a7594'] : ['#e9ecef', '#ffffff', '#ced4da']), OUT, 3.5);
    if (d.broken) {
      rr(cx - 4, y0 + 6, 8, h - 12, 2, '#1a1326');
      debris(c, cx, y0, h, '#d0ebff');
    } else {
      // glass pane from above: thin blue strip with glints, mullions
      rr(cx - 6, y0 + 6, 12, h - 12, 3, lg(0, y0, 0, y0 + h, n ? ['#748ffc', '#364fc7'] : ['#e7f5ff', '#74c0fc']), OUT, 2.5);
      c.fillStyle = 'rgba(255,255,255,.75)';
      for (const gy of [0.22, 0.6]) c.fillRect(cx - 2, y0 + h * gy, 2.5, h * 0.12);
      rr(cx - 7, y0 + h / 2 - 3, 14, 6, 2, n ? '#c9c4dd' : '#fff', OUT, 1.5);
      cracks(c, cx - 5, y0, 10, h, frac);
    }
    // curtains bunched at both ends, room side (wavy fabric from above)
    for (const [cy, dir] of [[y0 + 4, 1], [y0 + h - 4, -1]]) {
      c.beginPath(); c.moveTo(WALL_X - 4, cy);
      for (let i = 0; i <= 4; i++) c.lineTo(WALL_X - 16 + (i % 2) * 5, cy + dir * (6 + i * 7));
      c.lineTo(WALL_X - 4, cy + dir * 34); c.closePath();
      c.fillStyle = lg(WALL_X - 18, 0, WALL_X - 4, 0, ['#d6336c', '#ff8fab']); c.fill(); c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
    }
    // flower pot on the inner sill
    cell(WALL_X - 5, y0 + h / 2 + 22, 8, 8, '#ff922b', '#c94a0c', { lw: 2.5 }); ell(WALL_X - 5, y0 + h / 2 + 22, 4.5, 4.5, '#51cf66', OUT, 1.5);
    jamb(y0, n); jamb(y0 + h, n);
  } else {
    // the weak wall: thin plaster section with exposed bricks seen from above
    if (d.broken) {
      rr(WALL_X, y0, WALL_W, h, 3, '#1a1326', OUT, 2.5);
      debris(c, cx, y0, h, '#c9b6f0');
    } else {
      rr(WALL_X, y0, WALL_W, h, 3, lg(WALL_X, 0, WALL_X + WALL_W, 0, n ? ['#8371a8', '#5d4e82'] : ['#efe6ff', '#bba6ea']), OUT, 3.5);
      c.strokeStyle = n ? 'rgba(30,20,50,.45)' : 'rgba(80,60,120,.35)'; c.lineWidth = 1.3;
      for (let yy = y0 + 12, row = 0; yy < y0 + h - 4; yy += 12, row++) {
        c.beginPath(); c.moveTo(WALL_X + 2, yy); c.lineTo(WALL_X + WALL_W - 2, yy); c.stroke();
        const mx = WALL_X + (row % 2 ? WALL_W * 0.35 : WALL_W * 0.65);
        c.beginPath(); c.moveTo(mx, yy - 12); c.lineTo(mx, yy); c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(WALL_X + 4, y0 + 3, 4, h - 6);
      cracks(c, WALL_X + 2, y0, WALL_W - 4, h, frac);
    }
    // cardboard box pushed against the wall on the room side
    cbox(WALL_X - 31, y0 + h * 0.3, 27, 31, 3, n ? '#9c7a52' : '#e8b57a', n ? '#6e5236' : '#c08040', { lw: 3, drop: 3 });
    c.strokeStyle = 'rgba(80,50,20,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(WALL_X - 30, y0 + h * 0.3 + 15); c.lineTo(WALL_X - 4, y0 + h * 0.3 + 15); c.stroke();
  }
  if (!d.broken) {
    // boards nailed across the opening: one per 3 levels; rivets from level 7
    const planks = Math.floor(d.lvl / 3);
    for (let i = 0; i < planks; i++) {
      const py = y0 + 22 + i * ((h - 44) / Math.max(1, planks - 1 || 1));
      c.save(); c.translate(cx + 6, py); c.rotate(i % 2 ? 0.18 : -0.18);
      cbox(-23, -6.5, 46, 13, 3, '#e8b57a', '#a8703f', { lw: 3, shade: 0.7, drop: 2.5 });
      ell(-16, 0, 2, 2, '#495057'); ell(16, 0, 2, 2, '#495057');
      c.restore();
    }
    if (d.lvl >= 7) { for (const yy of [y0 + 10, y0 + h - 10]) { ell(WALL_X - 2, yy, 3.5, 3.5, '#adb5bd', OUT, 1.2); ell(WALL_X + WALL_W + 2, yy, 3.5, 3.5, '#adb5bd', OUT, 1.2); } }
    if (d.shield > 0) { c.globalAlpha = 0.5 + 0.2 * Math.sin(t * 10); rr(x0 - 6, y0 - 6, w + 12, h + 12, 10, null, '#ffe066', 5); c.globalAlpha = 1; }
  }
  c.restore();
  // HP bar (hallway side)
  const col = frac > 0.6 ? '#51cf66' : frac > 0.3 ? '#fcc419' : '#ff6b6b';
  bar(HALL_L + 12, y0 - 18, 76, 14, frac, col);
}

function cracks(c, x, y0, w, h, frac) {
  c.strokeStyle = OUT; c.lineWidth = 1.8;
  if (frac < 0.66) { c.beginPath(); c.moveTo(x + w * 0.2, y0 + h * 0.28); c.lineTo(x + w * 0.8, y0 + h * 0.36); c.lineTo(x + w * 0.3, y0 + h * 0.45); c.lineTo(x + w * 0.7, y0 + h * 0.52); c.stroke(); }
  if (frac < 0.33) { c.beginPath(); c.moveTo(x + w * 0.9, y0 + h * 0.62); c.lineTo(x + w * 0.2, y0 + h * 0.7); c.lineTo(x + w * 0.75, y0 + h * 0.8); c.lineTo(x + w * 0.25, y0 + h * 0.88); c.stroke(); }
}

function debris(c, cx, y0, h, col) {
  const R = makeRng(Math.floor(y0));
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, x = cx + side * (14 + R() * 30), y = y0 + 10 + R() * (h - 20);
    c.save(); c.translate(x, y); c.rotate(R() * 3);
    rr(-7, -3, 10 + R() * 8, 5, 2, col, OUT, 1.3); c.restore();
  }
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
/* ---------------- player character ----------------
   Drawn as one connected silhouette: every limb is a jointed polyline with round joins, and each
   layer is outlined first and filled after, so shoulders, hips and the neck blend into the body
   with no seams. Cel shading (shadow side + rim light) and a waving headband give it a hero look. */
const KID = {
  skin: '#ffd2a8', skinSh: '#f0aa7c', hair: '#3d2416', hairHi: '#7a4a2a',
  jacket: '#22a37f', jacketSh: '#147259', jacketHi: '#5fe0b8', accent: '#ff922b',
  pants: '#2c3a6e', pantsSh: '#1d2750', shoe: '#f8f9fa', sole: '#ff6b35', belt: '#4a3222',
};
// Outfits unlocked in the card album (collection skins). Only jacket, accent and pants change.
export const SKIN_PAL = {
  classic: { jacket: '#22a37f', jacketSh: '#147259', jacketHi: '#5fe0b8', accent: '#ff922b', pants: '#2c3a6e', pantsSh: '#1d2750' },
  midnight: { jacket: '#7048e8', jacketSh: '#4527a0', jacketHi: '#b197fc', accent: '#66d9e8', pants: '#25262b', pantsSh: '#141517' },
  moon: { jacket: '#4dabf7', jacketSh: '#1c6fb8', jacketHi: '#d0ebff', accent: '#f1f3f5', pants: '#364fc7', pantsSh: '#243a9e' },
  intern0: { jacket: '#ff8787', jacketSh: '#c92a2a', jacketHi: '#ffc9c9', accent: '#ffd43b', pants: '#495057', pantsSh: '#343a40' },
  intern1: { jacket: '#38d9a9', jacketSh: '#099268', jacketHi: '#c3fae8', accent: '#da77f2', pants: '#5c7cfa', pantsSh: '#3b5bdb' },
  sunrise: { jacket: '#fcc419', jacketSh: '#e67700', jacketHi: '#fff3bf', accent: '#ff6b6b', pants: '#862e9c', pantsSh: '#5f1f70' },
};
const OL = 5.5; // outline thickness

function limbPath(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); }
function limbOutline(c, pts, w) { limbPath(c, pts); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = w + OL; c.stroke(); }
function limbFill(c, pts, w, col, sh) {
  limbPath(c, pts); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke();
  if (sh) { c.save(); c.translate(-w * 0.22, 0); limbPath(c, pts); c.strokeStyle = sh; c.lineWidth = w * 0.4; c.stroke(); c.restore(); }
}
function torsoPath(c) {
  c.beginPath(); c.moveTo(-13, -27); c.quadraticCurveTo(0, -30, 13, -27); c.quadraticCurveTo(20, -25, 19.5, -16);
  c.lineTo(14, 4); c.quadraticCurveTo(13, 8.5, 9, 8.5); c.lineTo(-9, 8.5); c.quadraticCurveTo(-13, 8.5, -14, 4);
  c.lineTo(-19.5, -16); c.quadraticCurveTo(-20, -25, -13, -27); c.closePath();
}
function headPath(c) {
  c.beginPath(); c.moveTo(-17, -45); c.bezierCurveTo(-17.5, -66, 17.5, -66, 17, -45);
  c.bezierCurveTo(17, -34, 9, -27, 0, -26.5); c.bezierCurveTo(-9, -27, -17, -34, -17, -45); c.closePath();
}
function hairPath(c, t) {
  const fl = Math.sin(t * 2.2) * 0.8;
  c.beginPath(); c.moveTo(-18.5, -43);
  c.bezierCurveTo(-22, -62, -6, -72, 6, -69); c.quadraticCurveTo(16, -71, 21 + fl, -64); c.quadraticCurveTo(17, -64, 16, -62);
  c.bezierCurveTo(20, -58, 20, -50, 18.5, -43);
  c.lineTo(15, -49); c.lineTo(12, -45); c.lineTo(9, -52); c.lineTo(4, -47); c.lineTo(0, -54); c.lineTo(-5, -48); c.lineTo(-10, -53); c.lineTo(-13, -46);
  c.closePath();
}
/** Pose -> joint positions (shoulder, elbow, hand for each arm; hip, knee, ankle for each leg). */
function kidRig(pose, t, night) {
  const R = { back: null, front: null, legB: null, legF: null, crouch: 0, torch: null };
  if (pose === 'walk') {
    const s = Math.sin(t * 12);
    R.legB = [[-6, 6], [-7 - s * 5, 19], [-7 - s * 8, 31]]; R.legF = [[6, 6], [7 + s * 5, 19], [7 + s * 8, 31]];
    R.back = [[-17, -21], [-21 + s * 4, -8], [-19 + s * 8, 4]]; R.front = [[17, -21], [21 - s * 4, -8], [19 - s * 8, 4]];
  } else if (pose === 'work') {
    const a = Math.sin(t * 22) * 2.5;
    R.legB = [[-6, 6], [-8, 19], [-9, 31]]; R.legF = [[6, 6], [8, 19], [9, 31]];
    R.back = [[-17, -21], [-17, -8], [-7, -12 + a]]; R.front = [[17, -21], [17, -8], [7, -12 - a]];
  } else if (pose === 'scared') {
    // alert stance: knees bent, flashlight raised toward the hallway, other hand braced on the arm
    R.crouch = 4;
    R.legB = [[-6, 6], [-12, 17], [-10, 31]]; R.legF = [[6, 6], [13, 17], [11, 31]];
    R.front = [[17, -21], [25, -14], [31, -17]]; R.back = [[-17, -21], [-23, -9], [-13, -8]];
    R.torch = R.front[2];
  } else {
    // heroic idle: feet apart, back fist on the hip; front hand holds the flashlight at night
    R.legB = [[-6, 6], [-9, 19], [-11, 31]]; R.legF = [[6, 6], [9, 19], [11, 31]];
    R.back = [[-17, -21], [-27, -10], [-14, 1]];
    R.front = night ? [[17, -21], [24, -9], [28, -3]] : [[17, -21], [27, -10], [14, 1]];
    if (night) R.torch = R.front[2];
  }
  return R;
}

/** pose: idle | walk | work | hide | scared. At night the kid holds a flashlight. */
export function drawKid(x, y, pose, t, face) {
  Object.assign(KID, SKIN_PAL[G.kidSkin] || SKIN_PAL.classic);
  const c = G.ctx;
  if (pose === 'hide') {
    // a trembling lump under the blanket, hair tuft, headband and two eyes peeking out
    const bob = Math.sin(t * 9) * 2, bx = BED.x + 138, by = BED.y + 70 + bob;
    ell(bx + 4, by + 30, 46, 10, 'rgba(0,0,0,.18)');
    ell(bx, by, 46, 40, lg(0, by - 40, 0, by + 40, ['#748ffc', '#3b5bdb']), OUT, 3);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = -30; i < 40; i += 18) c.fillRect(bx + i, by - 32, 6, 60);
    ell(bx - 30, by - 8, 18, 14, KID.hair, OUT, 2.5);
    rr(bx - 47, by - 2, 34, 6, 3, KID.accent, OUT, 1.5);
    for (const ex of [-36, -24]) { ell(bx + ex, by - 8, 5.5, 6.5, '#fff', OUT, 1.5); ell(bx + ex + 1, by - 7, 2.2, 2.8, OUT); ell(bx + ex, by - 9, 1, 1, '#fff'); }
    return;
  }
  const night = !!G.night;
  const dir = face < 0 ? -1 : 1;
  const bob = pose === 'walk' ? Math.abs(Math.sin(t * 12)) * 3 : pose === 'scared' ? Math.sin(t * 40) * 1 : Math.sin(t * 2.4) * 1.2;
  const sx = pose === 'scared' ? Math.sin(t * 50) * 1.2 : 0;
  const R = kidRig(pose, t, night);
  c.save(); c.translate(x + sx, y - bob);
  ell(0, 35 + bob, 24, 7, 'rgba(20,10,30,.25)');
  c.save(); c.scale(dir, 1); // mirror the whole rig when facing left
  c.translate(0, R.crouch);

  // headband tails flowing behind the head (drawn first, behind everything)
  const wv = Math.sin(t * 6);
  c.save(); c.translate(-15, -52);
  for (const [len, off] of [[15, 0], [11, 4]]) {
    c.beginPath(); c.moveTo(0, off * 0.4); c.quadraticCurveTo(-len * 0.5, off + wv * 3, -len, off + 4 + wv * 5);
    c.strokeStyle = OUT; c.lineWidth = 4.5 + OL - 2; c.lineCap = 'round'; c.stroke(); c.strokeStyle = KID.accent; c.lineWidth = 4.5; c.stroke();
  }
  c.restore();

  // layer A: back arm + back leg
  limbOutline(c, R.legB, 10.5); limbOutline(c, R.back, 9);
  limbFill(c, R.legB, 10.5, KID.pantsSh); limbFill(c, R.back, 9, KID.jacketSh);
  shoe(c, R.legB[2], true); hand(c, R.back[2], true);

  // layer B: front leg + torso + collar merge into one silhouette
  limbOutline(c, R.legF, 10.5);
  torsoPath(c); c.strokeStyle = OUT; c.lineWidth = OL; c.lineJoin = 'round'; c.stroke();
  ell(0, -27, 12, 5, null, OUT, OL);
  limbFill(c, R.legF, 10.5, KID.pants, KID.pantsSh);
  torsoPath(c); c.fillStyle = lg(-20, 0, 20, 0, [KID.jacketSh, KID.jacket, KID.jacket, KID.jacketHi]); c.fill();
  c.save(); torsoPath(c); c.clip();
  c.fillStyle = 'rgba(10,50,40,.28)'; c.fillRect(-22, -30, 9, 40);           // shadow side
  c.fillStyle = KID.accent; c.fillRect(-20, -25, 40, 3.5);                   // shoulder stripe
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(-20, -21.5, 40, 1.5);
  rr(-14, 0, 28, 8.5, 2, KID.belt); rr(-3.5, 1, 7, 6.5, 1.5, '#ffd43b', OUT, 1.2); // belt + buckle
  c.strokeStyle = 'rgba(0,40,30,.45)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 0); c.stroke(); // zip
  c.restore();
  // rim light (cool at night, warm by day) on the lit side
  c.save(); torsoPath(c); c.clip(); c.strokeStyle = night ? 'rgba(160,200,255,.45)' : 'rgba(255,255,255,.35)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(18, -22); c.lineTo(13, 5); c.stroke(); c.restore();
  ell(0, -27, 12, 5, KID.jacketSh); ell(0, -26, 8, 3, 'rgba(0,0,0,.2)');    // hood collar
  // chest badge
  c.save(); c.translate(-8, -14); star(0, 0, 4.5, '#ffd43b'); c.restore();
  shoe(c, R.legF[2], false);

  // layer C: front arm (its outline is skipped at the shoulder so the sleeve grows out of the body)
  c.save(); c.beginPath(); c.rect(-60, -90, 120, 160); c.arc(R.front[0][0], R.front[0][1], 8, 0, Math.PI * 2, true); c.clip('evenodd');
  limbOutline(c, R.front, 9); c.restore();
  limbFill(c, R.front, 9, KID.jacket, KID.jacketSh);
  if (R.torch) flashlight(c, R.torch, night, pose === 'scared');
  hand(c, R.front[2], false);

  // layer D: neck, head, face, hair, headband
  rr(-4.5, -31, 9, 7, 3, KID.skinSh);
  headPath(c); c.strokeStyle = OUT; c.lineWidth = OL - 1.5; c.stroke();
  ell(-17, -44, 4, 5, KID.skinSh, OUT, 2); ell(17, -44, 4, 5, KID.skin, OUT, 2); ell(17, -44, 1.8, 2.5, KID.skinSh);
  headPath(c); c.fillStyle = lg(-17, 0, 17, 0, [KID.skinSh, KID.skin, KID.skin]); c.fill();
  c.save(); headPath(c); c.clip(); ell(0, -62, 22, 10, 'rgba(120,60,30,.18)'); c.restore(); // hair shadow on forehead
  c.save(); headPath(c); c.clip(); c.strokeStyle = night ? 'rgba(160,200,255,.55)' : 'rgba(255,240,200,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(-2, -45, 18, -0.9, 0.6); c.stroke(); c.restore();
  drawKidFace(c, pose, t);
  hairPath(c, t); c.fillStyle = lg(0, -72, 0, -43, [KID.hairHi, KID.hair]); c.fill(); c.strokeStyle = OUT; c.lineWidth = OL - 2.5; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(-8, -64); c.quadraticCurveTo(2, -69, 12, -65); c.strokeStyle = 'rgba(255,220,180,.4)'; c.lineWidth = 2.5; c.stroke(); // hair shine
  // headband across the forehead
  c.beginPath(); c.moveTo(-17.5, -55); c.quadraticCurveTo(0, -60.5, 17.5, -55); c.lineTo(17.2, -50.5); c.quadraticCurveTo(0, -56, -17.2, -50.5); c.closePath();
  c.fillStyle = KID.accent; c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-10, -57.2, 14, 1.4);

  c.restore(); // mirror
  if (pose === 'scared') ell(dir * 19, -58 + R.crouch, 2.6, 3.8, '#a5d8ff', OUT, 1); // sweat drop
  c.restore();
}

function shoe(c, p, back) {
  const [x, y] = p;
  c.save(); c.translate(x, y);
  rr(-6, -2, 15, 9, 4.5, back ? '#dee2e6' : KID.shoe, OUT, 2.2);
  c.fillStyle = KID.sole; c.fillRect(-5, 4.2, 13, 1.8);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-1, -1, 1.5, 4);
  c.restore();
}
function hand(c, p, back) { ell(p[0], p[1], 4.8, 4.8, back ? KID.skinSh : KID.skin, OUT, 2); }

function flashlight(c, p, night, raised) {
  const [hx, hy] = p, ang = raised ? -0.15 : 0.15;
  if (night && G.glow) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(hx, hy); c.rotate(ang);
    const g = c.createLinearGradient(10, 0, 110, 0);
    g.addColorStop(0, 'rgba(255,246,205,.45)'); g.addColorStop(1, 'rgba(255,246,205,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(12, -3); c.lineTo(110, -30); c.lineTo(110, 30); c.lineTo(12, 3); c.closePath(); c.fill();
    c.restore();
  }
  c.save(); c.translate(hx, hy); c.rotate(ang);
  rr(-5, -3.5, 15, 7, 2.5, '#495057', OUT, 1.8);
  rr(9, -5, 6, 10, 2, '#adb5bd', OUT, 1.6);
  ell(14.5, 0, 1.6, 3.6, night ? '#fff9db' : '#e9ecef');
  c.restore();
}

function drawKidFace(c, pose, t) {
  c.lineCap = 'round';
  const blink = (t % 4.2) > 4.05;
  const eye = (ex, big) => {
    if (blink && pose !== 'scared') { c.beginPath(); c.moveTo(ex - 4, -41); c.lineTo(ex + 4, -41); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke(); return; }
    const w = big ? 5.2 : 4.6, h = big ? 6.6 : 5.8;
    ell(ex, -41, w, h, '#fff', OUT, 1.6);
    ell(ex + 0.6, -40.2, w * 0.7, h * 0.72, '#8a5a2b'); ell(ex + 0.6, -40.2, w * 0.38, h * 0.42, '#2b1a10');
    ell(ex - 0.8, -42.6, 1.4, 1.4, '#fff'); ell(ex + 1.8, -38.8, 0.7, 0.7, '#fff');
  };
  const scared = pose === 'scared';
  eye(-7.5, scared); eye(7.5, scared);
  // brows: determined (angled down toward the nose), raised when alert
  c.strokeStyle = KID.hair; c.lineWidth = 2.8;
  if (scared) { c.beginPath(); c.moveTo(-11, -49.5); c.lineTo(-4, -50.5); c.moveTo(11, -49.5); c.lineTo(4, -50.5); c.stroke(); }
  else { c.beginPath(); c.moveTo(-11.5, -49.5); c.lineTo(-4, -47.5); c.moveTo(11.5, -49.5); c.lineTo(4, -47.5); c.stroke(); }
  // nose + mouth
  c.strokeStyle = 'rgba(160,80,40,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0.5, -37); c.lineTo(-0.5, -34.5); c.stroke();
  c.strokeStyle = OUT; c.lineWidth = 2;
  if (scared) { c.beginPath(); c.moveTo(-4, -30.5); c.quadraticCurveTo(0, -32.5, 4, -30.5); c.stroke(); }
  else if (pose === 'work') { c.beginPath(); c.moveTo(-3, -31); c.lineTo(3, -31.5); c.stroke(); }
  else { c.beginPath(); c.moveTo(-4.5, -31.5); c.quadraticCurveTo(0.5, -28, 5.5, -32.5); c.stroke(); } // confident smirk
  ell(-11.5, -35, 3, 1.8, 'rgba(255,110,110,.32)'); ell(11.5, -35, 3, 1.8, 'rgba(255,110,110,.32)');
}

/* ---------------- intern desks ---------------- */
/** it: {lvl} or null. Interns work only by day; at night the desk stays with a closed laptop. */
export function drawIntern(it, i, x, y, t, night, locked, glow) {
  const c = G.ctx;
  if (!it) { drawSlotEmpty(x, y + 10, t, locked, glow); return; }
  ell(x, y + 40, 46, 10, 'rgba(25,12,40,.2)');
  if (!night) {
    const keep = G.kidSkin; G.kidSkin = 'intern' + i;
    c.save(); c.translate(x, y - 4); c.scale(0.7, 0.7);
    drawKid(0, 0, 'idle', t + i * 1.7, i ? 1 : -1);
    c.restore(); G.kidSkin = keep;
  }
  // low table in front with a laptop
  cbox(x - 40, y + 8, 80, 26, 8, '#c8875a', '#8d5a39', { lw: 3, shade: 0 });
  if (night) rr(x - 18, y + 2, 36, 8, 3, '#868e96', OUT, 2.5);
  else {
    rr(x - 20, y - 14, 40, 24, 4, '#495057', OUT, 2.5);
    rr(x - 16, y - 11, 32, 17, 2, Math.sin(t * 5 + i) > 0 ? '#a5d8ff' : '#d0ebff');
    rr(x - 24, y + 8, 48, 6, 3, '#adb5bd', OUT, 2);
    // little coin pop to show they are earning
    const p = (t * 0.6 + i * 0.5) % 1;
    c.globalAlpha = 1 - p; icon('coin', x + 26, y - 30 - p * 26, 18); c.globalAlpha = 1;
  }
  for (let k = 0; k < it.lvl; k++) star(x - (it.lvl - 1) * 7 + k * 14, y + 48, 7, '#f1f3f5');
}
