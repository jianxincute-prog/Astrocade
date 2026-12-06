// Spirits, turrets and support buildings (procedural canvas art).
import { G, OUT, rr, ell, lg, icon, star } from './gfx.js';

// ---------------- spirits ----------------
// Each spirit is drawn procedurally: night aura, translucent gradient body, hollow eye sockets
// with glowing pupils, and a few animated details (flame tips, tattered hem, wing flaps).
// Creepy, never gory: no blood, no wounds, no realistic violence.
const SOUT = '#160c26';
const VOID = '#0d0618';
const PAL = {
  wisp: { aura: '110,225,255', eye: '#c5f6fa', glow: '120,240,255' },
  sheet: { aura: '190,200,255', eye: '#ff8787', glow: '255,90,90' },
  bat: { aura: '170,100,255', eye: '#ffa94d', glow: '255,150,60' },
  giggler: { aura: '255,110,190', eye: '#f783ac', glow: '255,90,170' },
  boss: { aura: '150,90,255', eye: '#ffe066', glow: '255,220,90' },
};

function vgrad(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}

function glowDot(c, x, y, rad, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

/* All spirits are built the same way as the player: every part (body, arms, fingers, wings, crown)
   is outlined first and filled after, so the limbs grow out of the body as one silhouette.
   Arms are tapered jointed polylines; spirits always reach toward the room (to the left). */
const OLS = 4.5;

function taper(c, pts, w0, w1, col, add) {
  let total = 0; const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); total += l; }
  let acc = 0;
  c.lineCap = 'round'; c.strokeStyle = col;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    for (let k = 0; k < 4; k++) {
      const a = k / 4, b = (k + 1) / 4, f = (acc + seg[i] * a) / (total || 1);
      c.lineWidth = Math.max(0.5, w0 + (w1 - w0) * f + add);
      c.beginPath(); c.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a); c.lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b); c.stroke();
    }
    acc += seg[i];
  }
}

/** Arm = tapered limb + three curled claw fingers at the end. pass: 'out' or a fill colour. */
function clawArm(c, pts, w0, w1, fingerLen, pass, fingerCol) {
  const out = pass === 'out';
  taper(c, pts, w0, w1, out ? SOUT : pass, out ? OLS : 0);
  const [hx, hy] = pts[pts.length - 1], [px, py] = pts[pts.length - 2];
  const ang = Math.atan2(hy - py, hx - px);
  for (let f = -1; f <= 1; f++) {
    const a1 = ang + f * 0.42, a2 = a1 + 0.5;
    const m = [hx + Math.cos(a1) * fingerLen * 0.55, hy + Math.sin(a1) * fingerLen * 0.55];
    const e = [m[0] + Math.cos(a2) * fingerLen * 0.5, m[1] + Math.sin(a2) * fingerLen * 0.5];
    taper(c, [[hx, hy], m, e], w1 * 0.75, 0.8, out ? SOUT : (fingerCol || pass), out ? OLS - 1 : 0);
  }
}

function strokePath(c, fn, w) { fn(); c.lineJoin = 'round'; c.strokeStyle = SOUT; c.lineWidth = w; c.stroke(); }
function fillPath(c, fn, fill) { fn(); c.fillStyle = fill; c.fill(); }
function rimLight(c, fn, x, y, rad, a0, a1, rgb) {
  c.save(); fn(); c.clip(); c.strokeStyle = `rgba(${rgb},.55)`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, rad, a0, a1); c.stroke(); c.restore();
}
function glowEye(c, x, y, rx, ry, rot, pal) {
  if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, x, y, rx * 3.2, pal.glow, 0.7); c.globalCompositeOperation = 'source-over'; }
  ell(x, y, rx, ry, pal.eye, null, 0, rot); ell(x, y, rx * 0.4, ry * 0.45, '#fff', null, 0, rot);
}
function ectoDrips(c, r, ph, y0, col) {
  const base = c.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const p = (ph * 0.6 + i / 3) % 1;
    c.globalAlpha = base * (1 - p);
    ell((i - 1) * r * 0.45 + Math.sin(ph * 2 + i) * 3, y0 + p * r * 0.8, 3 * (1 - p) + 1, 5 * (1 - p) + 1.5, col);
  }
  c.globalAlpha = base;
}

export function drawSpirit(s, t) {
  const c = G.ctx;
  const k = s.kind, r = s.r, pal = PAL[k] || PAL.wisp;
  const ph = t + s.seed * 10;
  const wob = Math.sin(ph * 2.6) * 3;
  const hit = s.hit > 0;
  const shadowY = k === 'sheet' ? r * 1.8 : k === 'boss' ? r * 1.7 : k === 'giggler' ? r * 2.3 : k === 'wisp' ? r * 1.6 : r + 12;
  c.save(); c.translate(s.x, s.y + wob);
  if (s.alpha < 1) c.globalAlpha = Math.max(0, s.alpha);
  ell(0, shadowY - wob, r * 0.75, r * 0.17, 'rgba(10,0,30,.3)');
  if (G.glow && G.night) {
    c.globalCompositeOperation = 'lighter';
    glowDot(c, 0, k === 'sheet' ? r * 0.3 : 0, r * (k === 'boss' ? 2.4 : 2), pal.aura, 0.32);
    c.globalCompositeOperation = 'source-over';
  }
  if (k === 'wisp') drawWisp(c, r, ph, hit, pal);
  else if (k === 'sheet') drawShroud(c, r, ph, hit, pal);
  else if (k === 'bat') drawShadeBat(c, r, ph, hit, pal);
  else if (k === 'giggler') drawGrinMask(c, r, ph, hit, pal);
  else drawWarden(c, r, ph, hit, pal);
  if (s.slow > 0) { c.globalAlpha = 0.3; ell(0, 0, r * 1.1, r * 1.1, '#74c0fc'); c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const a = ph * 2 + i * 2.1; ell(Math.cos(a) * r, Math.sin(a) * r * 0.6, 3, 3, '#d0ebff'); } }
  if (s.stun > 0) { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; star(Math.cos(a) * r * 0.7, -r * 1.25 + Math.sin(a) * 5, 6, '#ffd43b'); } }
  c.restore();
  // health bar (only when damaged)
  if (s.hp < s.maxHp) {
    const w = Math.max(38, r * 1.6), by = s.y - r * (k === 'boss' ? 1.9 : 1.55) - 10;
    rr(s.x - w / 2, by, w, 9, 4.5, 'rgba(13,6,24,.75)', SOUT, 1.5);
    rr(s.x - w / 2 + 1.5, by + 1.5, Math.max(3, (w - 3) * (s.hp / s.maxHp)), 6, 3, k === 'boss' ? '#ff6b6b' : '#b197fc');
  }
}

function drawWisp(c, r, ph, hit, pal) {
  // rising embers
  for (let i = 0; i < 4; i++) {
    const p = (ph * 0.9 + i / 4) % 1;
    ell(Math.sin(ph * 3 + i * 2) * r * 0.5, -r * 1.2 - p * r * 1.2, 2.6 * (1 - p) + 0.6, 2.6 * (1 - p) + 0.6, i % 2 ? '#99e9f2' : '#e3fafc');
  }
  const f1 = Math.sin(ph * 9) * r * 0.12, f2 = Math.sin(ph * 11 + 1) * r * 0.14, f3 = Math.sin(ph * 7 + 2) * r * 0.12, tl = Math.sin(ph * 4) * r * 0.25;
  const body = () => {
    c.beginPath();
    c.moveTo(-r * 0.85, -r * 0.05);
    c.quadraticCurveTo(-r * 0.95, -r * 0.55, -r * 0.62 + f3, -r * 1.0);
    c.quadraticCurveTo(-r * 0.42, -r * 0.62, -r * 0.27, -r * 0.7);
    c.quadraticCurveTo(-r * 0.2, -r * 1.2, f2, -r * 1.7);
    c.quadraticCurveTo(r * 0.2, -r * 1.2, r * 0.24, -r * 0.7);
    c.quadraticCurveTo(r * 0.4, -r * 0.62, r * 0.62 + f1, -r * 1.05);
    c.quadraticCurveTo(r * 0.98, -r * 0.5, r * 0.85, r * 0.1);
    // the body tapers into a curling flame tail
    c.bezierCurveTo(r * 0.8, r * 0.7, r * 0.45, r * 0.95, r * 0.55 + tl, r * 1.55);
    c.bezierCurveTo(r * 0.05 + tl * 0.5, r * 1.05, -r * 0.55, r * 0.95, -r * 0.75, r * 0.5);
    c.quadraticCurveTo(-r * 0.9, r * 0.25, -r * 0.85, -r * 0.05);
    c.closePath();
  };
  strokePath(c, body, OLS);
  let g = '#fff';
  if (!hit) { g = c.createRadialGradient(0, -r * 0.1, r * 0.1, 0, -r * 0.1, r * 1.6); g.addColorStop(0, '#f3fdff'); g.addColorStop(0.35, '#66d9e8'); g.addColorStop(1, '#0b5c6b'); }
  fillPath(c, body, g);
  rimLight(c, body, -r * 0.2, -r * 0.1, r * 1.0, -0.6, 0.9, '200,250,255');
  // screaming hollow face
  const fx = -r * 0.05;
  for (const sd of [-1, 1]) {
    c.save(); c.translate(fx + sd * r * 0.3, -r * 0.18); c.rotate(sd * 0.35);
    ell(0, 0, r * 0.17, r * 0.27, VOID); c.restore();
    glowEye(c, fx + sd * r * 0.3, -r * 0.12, r * 0.07, r * 0.07, 0, pal);
  }
  const m = 0.22 + Math.sin(ph * 5) * 0.05;
  ell(fx, r * 0.35, r * 0.13, r * m, VOID);
  ell(fx, r * 0.35 + r * m * 0.45, r * 0.07, r * m * 0.35, 'rgba(60,180,200,.5)');
}

function drawShroud(c, r, ph, hit, pal) {
  const sway = Math.sin(ph * 1.8) * r * 0.1, sw = Math.sin(ph * 3) * r * 0.08, sw2 = Math.sin(ph * 3 + 1.4) * r * 0.08;
  const lean = 0.12;
  c.rotate(-lean);
  const body = () => {
    c.beginPath();
    c.moveTo(-r * 0.15, -r * 1.3);
    c.bezierCurveTo(r * 0.55, -r * 1.35, r * 0.95, -r * 0.75, r * 0.9, -r * 0.05);
    c.bezierCurveTo(r * 0.98, r * 0.5, r * 0.85 + sway, r * 0.95, r * 0.8 + sway * 1.4, r * 1.3);
    const x0 = r * 0.8 + sway * 1.4, x1 = -r * 0.75 + sway, n = 7;
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * (i + 0.5) / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      c.lineTo(xa, r * 1.3 + r * (i % 2 ? 0.2 : 0.42) + Math.sin(ph * 5 + i * 1.7) * r * 0.08);
      c.lineTo(xb, r * 1.22 + Math.sin(ph * 4 + i) * r * 0.05);
    }
    c.bezierCurveTo(-r * 0.85 + sway * 0.5, r * 0.8, -r * 0.95, r * 0.3, -r * 0.82, -r * 0.2);
    c.bezierCurveTo(-r * 0.85, -r * 0.8, -r * 0.6, -r * 1.25, -r * 0.15, -r * 1.3);
    c.closePath();
  };
  const backArm = [[-r * 0.3, -r * 0.2], [-r * 0.85, -r * 0.3 + sw2], [-r * 1.3, -r * 0.5 + sw2]];
  const frontArm = [[-r * 0.45, r * 0.15], [-r * 1.0, r * 0.2 + sw], [-r * 1.5, r * 0.02 + sw]];
  // outline pass: arms + body as one silhouette
  clawArm(c, backArm, r * 0.3, r * 0.12, r * 0.42, 'out');
  strokePath(c, body, OLS);
  clawArm(c, frontArm, r * 0.34, r * 0.13, r * 0.46, 'out');
  // fill pass
  const armBack = hit ? '#fff' : '#adb5bd', armFront = hit ? '#fff' : '#dee2e6', claw = hit ? '#fff' : '#f1f3f5';
  clawArm(c, backArm, r * 0.3, r * 0.12, r * 0.42, armBack, claw);
  const g = hit ? '#fff' : vgrad(c, -r * 1.3, r * 1.75, ['#ffffff', '#e9ecef', '#adb5bd', 'rgba(110,100,160,.7)']);
  fillPath(c, body, g);
  clawArm(c, frontArm, r * 0.34, r * 0.13, r * 0.46, armFront, claw);
  if (!hit) {
    c.save(); body(); c.clip();
    c.fillStyle = 'rgba(80,70,130,.2)'; c.fillRect(r * 0.3, -r * 1.5, r, r * 3.2); // shadow side
    c.strokeStyle = 'rgba(70,60,110,.3)'; c.lineWidth = 2;
    for (const fx of [-0.3, 0.15, 0.55]) { c.beginPath(); c.moveTo(r * fx, r * 0.35); c.quadraticCurveTo(r * (fx + 0.1) + sway, r * 0.9, r * fx + sway * 1.3, r * 1.4); c.stroke(); }
    ell(r * 0.45, r * 0.85, r * 0.07, r * 0.13, 'rgba(13,6,24,.55)', null, 0, 0.3);
    c.restore();
    rimLight(c, body, -r * 0.1, -r * 0.2, r * 1.05, -2.6, -1.3, '220,230,255');
  }
  // the hood opening: a black void with burning eyes and a faint wailing mouth
  ell(-r * 0.28, -r * 0.55, r * 0.42, r * 0.5, VOID, SOUT, 2);
  ell(-r * 0.28, -r * 0.75, r * 0.38, r * 0.2, 'rgba(255,255,255,.08)');
  glowEye(c, -r * 0.45, -r * 0.62, r * 0.1, r * 0.05, 0.35, pal);
  glowEye(c, -r * 0.12, -r * 0.62, r * 0.1, r * 0.05, -0.35, pal);
  ell(-r * 0.28, -r * 0.25, r * 0.08, r * (0.14 + Math.sin(ph * 3) * 0.04), 'rgba(160,150,200,.35)');
  c.rotate(lean);
  ectoDrips(c, r, ph, r * 1.5, 'rgba(220,225,255,.7)');
}

function drawShadeBat(c, r, ph, hit, pal) {
  const flap = Math.sin(ph * 16) * 0.45;
  const wing = (sd) => () => {
    c.save(); c.scale(sd, 1); c.translate(r * 0.35, -r * 0.15); c.rotate(-flap);
    c.beginPath(); c.moveTo(0, -r * 0.1);
    c.quadraticCurveTo(r * 0.55, -r * 1.05, r * 1.15, -r * 0.95); // arm bone to the thumb claw
    c.quadraticCurveTo(r * 1.45, -r * 0.85, r * 1.75, -r * 0.55);
    c.quadraticCurveTo(r * 1.45, -r * 0.3, r * 1.4, r * 0.1);
    c.quadraticCurveTo(r * 1.15, -r * 0.1, r * 0.95, r * 0.3);
    c.quadraticCurveTo(r * 0.7, r * 0.05, r * 0.5, r * 0.35);
    c.quadraticCurveTo(r * 0.3, r * 0.1, 0, r * 0.35);
    c.closePath(); c.restore();
  };
  const body = () => {
    c.beginPath();
    c.moveTo(-r * 0.55, -r * 0.15);
    c.lineTo(-r * 0.48, -r * 1.05); c.lineTo(-r * 0.2, -r * 0.6); // left ear
    c.quadraticCurveTo(0, -r * 0.7, r * 0.2, -r * 0.6);
    c.lineTo(r * 0.48, -r * 1.05); c.lineTo(r * 0.55, -r * 0.15); // right ear
    c.bezierCurveTo(r * 0.7, r * 0.45, r * 0.35, r * 0.8, 0, r * 0.8);
    c.bezierCurveTo(-r * 0.35, r * 0.8, -r * 0.7, r * 0.45, -r * 0.55, -r * 0.15);
    c.closePath();
  };
  const feet = [[[-r * 0.2, r * 0.7], [-r * 0.28, r * 1.0]], [[r * 0.2, r * 0.7], [r * 0.28, r * 1.0]]];
  // outline pass
  strokePath(c, wing(-1), OLS); strokePath(c, wing(1), OLS); strokePath(c, body, OLS);
  for (const f of feet) taper(c, f, r * 0.14, r * 0.08, SOUT, OLS - 1);
  // fill pass
  const wf = hit ? '#fff' : vgrad(c, -r, r * 0.4, ['#6741d9', '#3b2a7a', '#1e1535']);
  fillPath(c, wing(-1), wf); fillPath(c, wing(1), wf);
  if (!hit) for (const sd of [-1, 1]) {
    c.save(); c.scale(sd, 1); c.translate(r * 0.35, -r * 0.15); c.rotate(-flap);
    c.strokeStyle = 'rgba(200,170,255,.5)'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(r * 0.05, -r * 0.05); c.quadraticCurveTo(r * 0.55, -r * 0.95, r * 1.15, -r * 0.95); c.lineTo(r * 1.75, -r * 0.55);
    c.moveTo(r * 1.15, -r * 0.95); c.lineTo(r * 1.4, r * 0.1); c.moveTo(r * 1.15, -r * 0.95); c.lineTo(r * 0.95, r * 0.3); c.moveTo(r * 1.15, -r * 0.95); c.lineTo(r * 0.5, r * 0.35); c.stroke();
    ell(r * 1.15, -r * 0.98, 2.4, 2.4, '#e5dbff', SOUT, 1);
    c.restore();
  }
  for (const f of feet) taper(c, f, r * 0.14, r * 0.08, hit ? '#fff' : '#2b1d4e', 0);
  const bf = hit ? '#fff' : vgrad(c, -r, r * 0.8, ['#5a4596', '#2b1d4e', '#140c26']);
  fillPath(c, body, bf);
  if (!hit) { c.save(); body(); c.clip(); ell(0, r * 0.4, r * 0.35, r * 0.3, 'rgba(170,140,230,.25)'); ell(-r * 0.32, -r * 0.62, r * 0.08, r * 0.22, 'rgba(255,140,180,.35)'); ell(r * 0.32, -r * 0.62, r * 0.08, r * 0.22, 'rgba(255,140,180,.35)'); c.restore(); }
  // burning eyes + snarling fanged mouth
  for (const sd of [-1, 1]) { c.save(); c.translate(sd * r * 0.24, -r * 0.18); c.rotate(sd * 0.4); ell(0, 0, r * 0.17, r * 0.12, VOID); c.restore(); glowEye(c, sd * r * 0.23, -r * 0.16, r * 0.09, r * 0.065, sd * 0.4, pal); }
  ell(0, r * 0.25, r * 0.2, r * 0.13 + Math.abs(Math.sin(ph * 8)) * r * 0.05, VOID);
  c.fillStyle = '#fff';
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * r * 0.15, r * 0.15); c.lineTo(sd * r * 0.08, r * 0.38); c.lineTo(sd * r * 0.02, r * 0.15); c.closePath(); c.fill(); }
}

function drawGrinMask(c, r, ph, hit, pal) {
  const tw = Math.sin(ph * 3) * r * 0.15, wv = Math.sin(ph * 4);
  // smoky shadow body with hair strands, all one silhouette
  const cloak = () => {
    c.beginPath();
    c.moveTo(-r * 0.95, -r * 0.4);
    c.bezierCurveTo(-r * 1.05, -r * 1.35, r * 1.05, -r * 1.35, r * 0.95, -r * 0.4);
    c.bezierCurveTo(r * 1.15, r * 0.3, r * 0.9 + tw, r * 0.9, r * 1.0 + tw, r * 1.5); // hair strand right
    c.quadraticCurveTo(r * 0.65 + tw, r * 1.1, r * 0.45, r * 1.35);
    c.bezierCurveTo(r * 0.3, r * 1.8, r * 0.1 + tw, r * 2.0, r * 0.25 + tw * 1.5, r * 2.35); // trailing tail
    c.bezierCurveTo(-r * 0.25 + tw, r * 1.9, -r * 0.4, r * 1.6, -r * 0.5, r * 1.3);
    c.quadraticCurveTo(-r * 0.7 - tw, r * 1.15, -r * 1.0 - tw, r * 1.45); // hair strand left
    c.bezierCurveTo(-r * 0.95 - tw, r * 0.9, -r * 1.15, r * 0.3, -r * 0.95, -r * 0.4);
    c.closePath();
  };
  const armF = [[-r * 0.65, r * 0.55], [-r * 1.25, r * 0.85 + wv * 3], [-r * 1.75, r * 0.5 + wv * 4]];
  const armB = [[r * 0.6, r * 0.6], [r * 1.05, r * 1.0 - wv * 3], [r * 1.2, r * 1.45 - wv * 3]];
  clawArm(c, armB, r * 0.22, r * 0.09, r * 0.4, 'out');
  strokePath(c, cloak, OLS);
  clawArm(c, armF, r * 0.24, r * 0.1, r * 0.45, 'out');
  const shadow = hit ? '#fff' : vgrad(c, -r * 1.3, r * 2.3, ['#3a1f4a', '#1e1030', 'rgba(20,10,35,.75)']);
  const limb = hit ? '#fff' : '#2e1940', claw = hit ? '#fff' : '#e9d8e6';
  clawArm(c, armB, r * 0.22, r * 0.09, r * 0.4, limb, claw);
  fillPath(c, cloak, shadow);
  clawArm(c, armF, r * 0.24, r * 0.1, r * 0.45, limb, claw);
  if (!hit) {
    c.save(); cloak(); c.clip(); c.strokeStyle = 'rgba(150,90,170,.35)'; c.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.3, -r * 1.0); c.quadraticCurveTo(i * r * 0.45 + tw, r * 0.4, i * r * 0.35 + tw, r * 1.4); c.stroke(); }
    c.restore();
    rimLight(c, cloak, 0, -r * 0.3, r * 1.0, -2.8, -0.4, '255,140,210');
  }
  // the porcelain mask (its own object, tilted with the giggle)
  c.save(); c.rotate(Math.sin(ph * 12) * 0.08);
  const face = hit ? '#fff' : vgrad(c, -r * 1.0, r * 1.0, ['#fffafc', '#f3d9e4', '#cfa6ba']);
  ell(0, -r * 0.1, r * 0.8, r * 0.98, face, SOUT, 2.5);
  if (!hit) {
    ell(-r * 0.3, -r * 0.6, r * 0.22, r * 0.1, 'rgba(255,255,255,.6)', null, 0, -0.4);
    c.strokeStyle = 'rgba(60,30,60,.6)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(r * 0.45, -r * 0.95); c.lineTo(r * 0.3, -r * 0.65); c.lineTo(r * 0.42, -r * 0.45); c.lineTo(r * 0.25, -r * 0.2); c.moveTo(r * 0.3, -r * 0.65); c.lineTo(r * 0.55, -r * 0.55); c.stroke();
  }
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * r * 0.3, -r * 0.32); c.rotate(sd * -0.25);
    c.beginPath(); c.moveTo(-r * 0.2, 0); c.quadraticCurveTo(0, -r * 0.3, r * 0.2, 0); c.quadraticCurveTo(0, r * 0.12, -r * 0.2, 0); c.closePath(); c.fillStyle = VOID; c.fill();
    c.restore();
    glowEye(c, sd * r * 0.3, -r * 0.33, r * 0.06, r * 0.06, 0, pal);
    // painted tear streaks under the eyes
    if (!hit) { c.strokeStyle = 'rgba(40,10,40,.45)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(sd * r * 0.3, -r * 0.22); c.lineTo(sd * r * 0.32, r * 0.02); c.stroke(); }
  }
  c.beginPath(); c.moveTo(-r * 0.58, r * 0.15); c.quadraticCurveTo(0, r * 0.95, r * 0.58, r * 0.15); c.quadraticCurveTo(0, r * 0.45, -r * 0.58, r * 0.15); c.closePath();
  c.fillStyle = VOID; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#fff8f0';
  for (let i = 0; i < 7; i++) {
    const tx = -r * 0.45 + i * r * 0.15, ty = r * 0.3 - Math.abs(tx / r) * r * 0.12 + r * 0.05;
    c.beginPath(); c.moveTo(tx - r * 0.06, ty); c.lineTo(tx + r * 0.06, ty); c.lineTo(tx, ty + r * 0.12); c.closePath(); c.fill();
  }
  c.restore();
}

function drawWarden(c, r, ph, hit, pal) {
  for (let i = 0; i < 3; i++) {
    const a = ph * 1.4 + i * 2.09;
    if (Math.sin(a) < 0) ell(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.35 - r * 0.2, 5, 5, '#d0bfff', SOUT, 1.5);
  }
  const sway = Math.sin(ph * 1.4) * r * 0.08, h1 = Math.sin(ph * 2) * r * 0.05, h2 = Math.sin(ph * 2 + 1.5) * r * 0.05;
  const robe = () => {
    c.beginPath();
    c.moveTo(-r * 0.85, -r * 0.3);
    c.bezierCurveTo(-r * 0.9, -r * 1.0, -r * 0.35, -r * 1.35, r * 0.15, -r * 1.6); // hood peak
    c.bezierCurveTo(r * 0.25, -r * 1.25, r * 0.95, -r * 1.0, r * 0.85, -r * 0.3);
    c.bezierCurveTo(r * 1.0, r * 0.4, r * 0.95 + sway, r * 0.9, r * 1.0 + sway * 1.4, r * 1.3);
    const x0 = r * 1.0 + sway * 1.4, x1 = -r * 1.0 + sway, n = 9;
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * (i + 0.5) / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      c.lineTo(xa, r * 1.3 + r * (i % 2 ? 0.18 : 0.36) + Math.sin(ph * 5 + i * 1.7) * r * 0.07);
      c.lineTo(xb, r * 1.24 + Math.sin(ph * 4 + i) * r * 0.04);
    }
    c.bezierCurveTo(-r * 0.95 + sway, r * 0.9, -r * 1.0, r * 0.4, -r * 0.85, -r * 0.3);
    c.closePath();
  };
  const crown = () => {
    c.beginPath();
    for (const dx of [-0.4, 0.05, 0.45]) {
      const hh = r * (dx === 0.05 ? 0.55 : 0.4) + Math.sin(ph * 9 + dx * 5) * r * 0.08;
      const bx = r * dx, by = -r * (dx === 0.05 ? 1.45 : 1.18);
      c.moveTo(bx - r * 0.14, by + 4); c.quadraticCurveTo(bx - r * 0.12, by - hh * 0.6, bx, by - hh); c.quadraticCurveTo(bx + r * 0.12, by - hh * 0.6, bx + r * 0.14, by + 4); c.closePath();
    }
  };
  // one sleeve reaches toward the room, the other hangs down holding a ghost lantern
  const armF = [[-r * 0.55, -r * 0.05], [-r * 1.05, r * 0.15 + h1], [-r * 1.45, -r * 0.05 + h1]];
  const armB = [[r * 0.6, -r * 0.05], [r * 1.0, r * 0.35 + h2], [r * 1.1, r * 0.7 + h2]];
  const lx = armB[2][0] + 4, ly = armB[2][1] + r * 0.35 + Math.sin(ph * 2.4) * 3;
  // outline pass
  strokePath(c, crown, OLS);
  clawArm(c, armB, r * 0.34, r * 0.14, r * 0.3, 'out');
  strokePath(c, robe, OLS);
  clawArm(c, armF, r * 0.36, r * 0.14, r * 0.34, 'out');
  // fill pass
  const flame = hit ? '#fff' : vgrad(c, -r * 2.1, -r * 1.1, ['#f3f0ff', '#b197fc', '#7048e8']);
  fillPath(c, crown, flame);
  const sleeveB = hit ? '#fff' : '#2f2163', sleeveF = hit ? '#fff' : '#5235b0', claw = hit ? '#fff' : '#d7cff0';
  clawArm(c, armB, r * 0.34, r * 0.14, r * 0.3, sleeveB, claw);
  const g = hit ? '#fff' : vgrad(c, -r * 1.6, r * 1.6, ['#7950f2', '#4c33a8', '#2b1d5e', 'rgba(20,10,45,.8)']);
  fillPath(c, robe, g);
  clawArm(c, armF, r * 0.36, r * 0.14, r * 0.34, sleeveF, claw);
  if (!hit) {
    c.save(); robe(); c.clip();
    c.fillStyle = 'rgba(10,0,30,.25)'; c.fillRect(r * 0.35, -r * 1.7, r, r * 3.4);
    c.strokeStyle = 'rgba(15,5,40,.35)'; c.lineWidth = 2.5;
    for (const fx of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(r * fx, r * 0.2); c.quadraticCurveTo(r * (fx + 0.08) + sway, r * 0.8, r * fx + sway * 1.3, r * 1.4); c.stroke(); }
    // rune band across the chest
    c.strokeStyle = 'rgba(190,160,255,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.75, r * 0.15); c.quadraticCurveTo(0, r * 0.35, r * 0.8, r * 0.12); c.stroke();
    c.restore();
    rimLight(c, robe, 0, -r * 0.4, r * 1.05, -2.7, -1.6, '200,170,255');
  }
  // the hood opening
  ell(0, -r * 0.42, r * 0.55, r * 0.55, VOID, SOUT, 2.5);
  ell(0, -r * 0.75, r * 0.48, r * 0.17, 'rgba(140,110,220,.22)');
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * r * 0.22, -r * 0.42); c.rotate(sd * 0.32);
    if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, 0, 0, r * 0.38, pal.glow, 0.75); c.globalCompositeOperation = 'source-over'; }
    ell(0, 0, r * 0.15, r * 0.075, pal.eye); ell(0, 0, r * 0.06, r * 0.035, '#fff');
    c.restore();
  }
  // ghost lantern on a short chain
  c.strokeStyle = SOUT; c.lineWidth = 2; c.beginPath(); c.moveTo(armB[2][0], armB[2][1]); c.lineTo(lx, ly - r * 0.16); c.stroke();
  rr(lx - r * 0.14, ly - r * 0.16, r * 0.28, r * 0.34, 4, '#3b2f4f', SOUT, 2);
  if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, lx, ly, r * 0.5, '120,255,200', 0.6); c.globalCompositeOperation = 'source-over'; }
  rr(lx - r * 0.09, ly - r * 0.1, r * 0.18, r * 0.22, 3, '#96f2d7');
  // front soul lights
  for (let i = 0; i < 3; i++) {
    const a = ph * 1.4 + i * 2.09;
    if (Math.sin(a) >= 0) {
      const x = Math.cos(a) * r * 1.35, y = Math.sin(a) * r * 0.35 - r * 0.2;
      if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, x, y, 18, '180,150,255', 0.6); c.globalCompositeOperation = 'source-over'; }
      ell(x, y, 6, 6, '#e5dbff', SOUT, 1.5);
    }
  }
}

/** Slow drifting fog over the hallway at night (mid/high tiers). */
export function drawHallFog(x0, y0, w, h, t, k) {
  if (!G.glow || k <= 0) return;
  const c = G.ctx;
  c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
  for (let i = 0; i < 4; i++) {
    const fx = x0 + ((t * (10 + i * 4) + i * 140) % (w + 300)) - 150;
    const fy = y0 + 120 + i * 210 + Math.sin(t * 0.5 + i) * 30;
    const g = c.createRadialGradient(fx, fy, 10, fx, fy, 170);
    g.addColorStop(0, `rgba(170,160,230,${0.13 * k})`); g.addColorStop(1, 'rgba(170,160,230,0)');
    c.fillStyle = g; c.fillRect(fx - 170, fy - 170, 340, 340);
  }
  c.restore();
}

const LVL_LIGHT = (lvl) => (lvl >= 10 ? '#ffd43b' : lvl >= 5 ? '#66d9e8' : '#fff9db');

export function drawTurret(tu, x, y, t) {
  const c = G.ctx;
  const sc = 1 + 0.025 * (tu.lvl - 1), light = LVL_LIGHT(tu.lvl);
  const kick = tu.kick > 0 ? tu.kick * 4 : 0;
  c.save(); c.translate(x, y); c.scale(sc, sc);
  ell(0, 30, 34, 12, 'rgba(0,0,0,.22)');
  if (tu.type === 'lantern') {
    rr(-7, -10, 14, 42, 4, '#495057', OUT, 2.5);
    rr(-22, 26, 44, 10, 4, '#343a40', OUT, 2.5);
    c.save(); c.translate(0, -26 + kick);
    rr(-18, -22, 36, 40, 8, '#343a40', OUT, 3);
    rr(-12, -16, 24, 28, 5, light);
    if (G.night) { c.globalCompositeOperation = 'lighter'; ell(0, -2, 28, 28, 'rgba(255,250,200,.18)'); c.globalCompositeOperation = 'source-over'; }
    rr(-22, -28, 44, 8, 4, '#868e96', OUT, 2.5);
    ell(0, 18, 6, 5, '#868e96', OUT, 2);
    c.restore();
  } else if (tu.type === 'chime') {
    rr(-26, -48, 52, 8, 4, '#8d5a39', OUT, 2.5);
    rr(-5, -48, 10, 80, 4, '#8d5a39', OUT, 2.5);
    rr(-22, 26, 44, 10, 4, '#6b4029', OUT, 2.5);
    for (const [bx, len] of [[-18, 30], [0, 22], [18, 34]]) {
      const sw = Math.sin(t * 4 + bx) * 0.12 + (tu.kick > 0 ? Math.sin(t * 40) * 0.2 : 0);
      c.save(); c.translate(bx, -40); c.rotate(sw);
      c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len - 12); c.stroke();
      rr(-6, len - 14, 12, 18, 5, light === '#fff9db' ? '#ced4da' : light, OUT, 2);
      c.restore();
    }
  } else {
    // moon torch: tripod with crescent lamp
    c.strokeStyle = OUT; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, -12); c.lineTo(-20, 32); c.moveTo(0, -12); c.lineTo(20, 32); c.moveTo(0, -12); c.lineTo(0, 34); c.stroke();
    c.strokeStyle = '#adb5bd'; c.lineWidth = 2.5; c.stroke();
    ell(0, -28, 22, 22, '#3b2f6b', OUT, 3);
    ell(0, -28, 15, 15, light);
    ell(6, -33, 12, 12, '#3b2f6b');
  }
  c.restore();
  // level stars under the turret
  const n = tu.lvl > 5 ? tu.lvl - 5 : tu.lvl;
  for (let i = 0; i < n; i++) star(x - (n - 1) * 7 + i * 14, y + 50, 7, tu.lvl > 5 ? '#ffd43b' : '#f1f3f5');
}

export function drawSupport(sp, x, y, t) {
  const c = G.ctx;
  const sc = 1 + 0.04 * (sp.lvl - 1);
  c.save(); c.translate(x, y); c.scale(sc, sc);
  ell(0, 30, 32, 11, 'rgba(0,0,0,.2)');
  switch (sp.type) {
    case 'fridge':
      rr(-26, -48, 52, 80, 10, lg(-26, 0, 26, 0, ['#e7f5ff', '#a5d8ff']), OUT, 3);
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-26, -14); c.lineTo(26, -14); c.stroke();
      rr(14, -40, 5, 18, 2, '#868e96', OUT, 1.5); rr(14, -6, 5, 24, 2, '#868e96', OUT, 1.5);
      for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.1; c.globalAlpha = 0.6; txt6('❄', Math.cos(a) * 34, -50 + Math.sin(a * 1.3) * 8, '#d0ebff'); c.globalAlpha = 1; }
      break;
    case 'cat': {
      const wave = Math.sin(t * 5) * 0.4;
      ell(0, 6, 24, 26, '#fff', OUT, 3);
      ell(0, -24, 20, 18, '#fff', OUT, 3);
      c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * 18, -32); c.lineTo(sd * 14, -48); c.lineTo(sd * 4, -38); c.fill(); c.stroke(); }
      ell(-7, -26, 2.5, 3, OUT); ell(7, -26, 2.5, 3, OUT); ell(0, -19, 2.5, 2, '#ff8787');
      rr(-10, 2, 20, 10, 5, '#ffd43b', OUT, 2);
      c.save(); c.translate(20, -12); c.rotate(-0.6 + wave); rr(-6, -20, 12, 22, 6, '#fff', OUT, 2.5); c.restore();
      break;
    }
    case 'radio':
      rr(-30, -24, 60, 46, 8, '#e8590c', OUT, 3);
      ell(-12, 0, 12, 12, '#495057', OUT, 2.5); ell(-12, 0, 6, 6, '#868e96');
      rr(6, -12, 18, 8, 2, '#fff3bf', OUT, 1.5); ell(15, 8, 5, 5, '#ffd43b', OUT, 1.5);
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(18, -24); c.lineTo(30, -44); c.stroke();
      for (let i = 0; i < 2; i++) { const p = (t * 0.6 + i * 0.5) % 1; c.globalAlpha = 1 - p; txt6('♪', -8 + i * 20, -34 - p * 30, '#fff'); c.globalAlpha = 1; }
      break;
    case 'lamp':
      if (G.night) { c.globalCompositeOperation = 'lighter'; ell(0, -20, 46, 46, 'rgba(255,220,130,.22)'); c.globalCompositeOperation = 'source-over'; }
      rr(-6, -6, 12, 36, 4, '#ced4da', OUT, 2.5);
      rr(-18, 26, 36, 8, 4, '#868e96', OUT, 2);
      c.beginPath(); c.moveTo(-28, -6); c.quadraticCurveTo(0, -56, 28, -6); c.closePath(); c.fillStyle = '#ffe066'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
      ell(-8, -22, 4, 4, '#fff'); ell(9, -16, 3, 3, '#fff');
      break;
    case 'circle':
      c.save(); c.setLineDash([6, 6]); c.lineDashOffset = -t * 10;
      ell(0, 10, 40, 24, 'rgba(255,255,255,.35)', '#fff', 4);
      c.restore();
      ell(0, 10, 40, 24, null, OUT, 1.5);
      rr(-12, -20, 24, 30, 6, '#f1f3f5', OUT, 2.5); rr(-12, -26, 24, 10, 4, '#ced4da', OUT, 2);
      break;
    default: break;
  }
  c.restore();
  for (let i = 0; i < sp.lvl; i++) star(x - (sp.lvl - 1) * 7 + i * 14, y + 48, 7, '#f1f3f5');
}

function txt6(s, x, y, col) {
  const c = G.ctx; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y);
}

/** Small icon of a turret/support/item type for panels. */
export function drawTypeIcon(kind, x, y, s, t) {
  const c = G.ctx;
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100);
  if (kind === 'lantern' || kind === 'chime' || kind === 'torch') drawTurret({ type: kind, lvl: 1, kick: 0 }, 0, 0, t || 0);
  else if (kind === 'salt') { rr(-26, -24, 52, 52, 12, '#f1f3f5', OUT, 3); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -24); c.lineTo(0, -34); c.lineTo(14, -24); c.stroke(); for (let i = 0; i < 5; i++) ell(-12 + i * 6, 6 + (i % 2) * 6, 3, 3, '#adb5bd'); }
  else if (kind === 'charm') { rr(-18, -32, 36, 64, 4, '#ffe066', OUT, 3); c.strokeStyle = '#e03131'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, 20); c.moveTo(-10, -8); c.lineTo(10, -8); c.moveTo(-10, 6); c.lineTo(10, 6); c.stroke(); }
  else if (kind === 'plank') { c.rotate(-0.4); rr(-36, -12, 72, 24, 5, '#c8875a', OUT, 3); ell(-26, 0, 3, 3, '#495057'); ell(26, 0, 3, 3, '#495057'); }
  else if (kind === 'battery') { icon('battery', 0, 0, 70); }
  else drawSupport({ type: kind, lvl: 1 }, 0, 0, t || 0);
  c.restore();
}
