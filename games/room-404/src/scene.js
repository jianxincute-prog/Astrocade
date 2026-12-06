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
export const SUPPORT_POS = [[92, 420], [118, 606], [82, 752]];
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
  ell(110, 612, 98, 68, 'rgba(70,40,20,.16)');
  ell(106, 606, 92, 64, '#7950f2', OUT, 3);
  ell(106, 606, 77, 50, '#9775fa'); ell(106, 606, 77, 50, null, '#e5dbff', 3);
  ell(106, 606, 48, 30, '#b197fc'); ell(106, 606, 48, 30, null, '#fff', 2);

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
    rr(WALL_X, y0, WALL_W, y1 - y0, 3, lg(WALL_X, 0, WALL_X + WALL_W, 0, n ? ['#6a5896', '#56467e'] : ['#d6c8f5', '#b9a5e8']), OUT, 2.5);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(WALL_X + 4, y0 + 3, 4, y1 - y0 - 6);
  }
}

function jamb(y, n) {
  // door/window frame post that sticks out a little on both sides of the wall
  rr(WALL_X - 5, y - 6, WALL_W + 10, 12, 3, n ? '#5b4636' : '#8d5a39', OUT, 2);
  G.ctx.fillStyle = 'rgba(255,255,255,.2)'; G.ctx.fillRect(WALL_X - 2, y - 4, WALL_W + 4, 2.5);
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
    rr(WALL_X - 2, y0, WALL_W + 4, h, 2, n ? '#4a3a2e' : '#a68a6d', OUT, 2);
    if (d.broken) {
      // empty doorway: torn hinge, splinters on both floors
      rr(cx - 3, y0 + 4, 6, 16, 2, '#6b4029', OUT, 1.5);
      debris(c, cx, y0, h, '#b07a4f');
    } else {
      // the door slab seen from above, lying along the wall line (hinge at the top)
      rr(cx - 8, y0 + 4, 16, h - 8, 4, lg(cx - 8, 0, cx + 8, 0, ['#8d5a39', '#c8875a', '#8d5a39']), OUT, 2.5);
      c.strokeStyle = 'rgba(70,35,15,.35)'; c.lineWidth = 1.2;
      for (const dx of [-3, 3]) { c.beginPath(); c.moveTo(cx + dx, y0 + 10); c.lineTo(cx + dx, y0 + h - 10); c.stroke(); }
      for (const hy of [y0 + 12, y0 + h - 18]) rr(cx - 10, hy, 20, 6, 2, '#adb5bd', OUT, 1.5); // hinges
      // knob sticking out on both sides
      for (const sd of [-1, 1]) ell(cx + sd * 12, y0 + h * 0.78, 4.5, 4.5, '#ffd43b', OUT, 1.5);
      cracks(c, cx - 7, y0, 14, h, frac);
    }
    // doormat with the room number on the hallway side
    c.save(); c.translate(HALL_L + 30, y0 + h / 2);
    rr(-18, -36, 36, 72, 6, n ? '#6b3a3a' : '#c0504d', OUT, 2);
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.5; for (let yy = -30; yy < 34; yy += 6) { c.beginPath(); c.moveTo(-14, yy); c.lineTo(14, yy); c.stroke(); }
    c.rotate(-Math.PI / 2); c.font = 'bold 17px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3.5; c.strokeStyle = OUT; c.strokeText('404', 0, 1); c.fillStyle = '#fff3bf'; c.fillText('404', 0, 1);
    c.restore();
    jamb(y0, n); jamb(y0 + h, n);
  } else if (kind === 'window') {
    // wide sill on both sides of the wall
    rr(WALL_X - 8, y0, WALL_W + 16, h, 4, lg(WALL_X - 8, 0, WALL_X + WALL_W + 8, 0, n ? ['#8f8aa8', '#a8a3c2', '#8f8aa8'] : ['#e9ecef', '#ffffff', '#e9ecef']), OUT, 2.5);
    if (d.broken) {
      rr(cx - 4, y0 + 6, 8, h - 12, 2, '#1a1326');
      debris(c, cx, y0, h, '#d0ebff');
    } else {
      // glass pane from above: thin blue strip with glints, mullions
      rr(cx - 5, y0 + 6, 10, h - 12, 3, lg(0, y0, 0, y0 + h, n ? ['#4c6ef5', '#364fc7'] : ['#d0ebff', '#74c0fc']), OUT, 1.8);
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
      c.fillStyle = lg(WALL_X - 18, 0, WALL_X - 4, 0, ['#f06595', '#ff8fab']); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
    }
    // flower pot on the inner sill
    ell(WALL_X - 4, y0 + h / 2 + 22, 7, 7, '#e8590c', OUT, 1.5); ell(WALL_X - 4, y0 + h / 2 + 22, 4, 4, '#40c057');
    jamb(y0, n); jamb(y0 + h, n);
  } else {
    // the weak wall: thin plaster section with exposed bricks seen from above
    if (d.broken) {
      rr(WALL_X, y0, WALL_W, h, 3, '#1a1326', OUT, 2.5);
      debris(c, cx, y0, h, '#c9b6f0');
    } else {
      rr(WALL_X, y0, WALL_W, h, 3, lg(WALL_X, 0, WALL_X + WALL_W, 0, n ? ['#7b6a9e', '#65558a'] : ['#e3d7fa', '#c9b6f0']), OUT, 2.5);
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
    rr(WALL_X - 30, y0 + h * 0.3, 26, 30, 3, n ? '#8a6b48' : '#d9a066', OUT, 2);
    c.strokeStyle = 'rgba(80,50,20,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(WALL_X - 30, y0 + h * 0.3 + 15); c.lineTo(WALL_X - 4, y0 + h * 0.3 + 15); c.stroke();
  }
  if (!d.broken) {
    // boards nailed across the opening: one per 3 levels; rivets from level 7
    const planks = Math.floor(d.lvl / 3);
    for (let i = 0; i < planks; i++) {
      const py = y0 + 22 + i * ((h - 44) / Math.max(1, planks - 1 || 1));
      c.save(); c.translate(cx + 6, py); c.rotate(i % 2 ? 0.18 : -0.18);
      rr(-22, -6, 44, 12, 3, lg(0, -6, 0, 6, ['#d9a066', '#b07a4f']), OUT, 2);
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
