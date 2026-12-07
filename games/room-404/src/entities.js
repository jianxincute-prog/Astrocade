// Spirits, turrets and support buildings (procedural canvas art).
import { G, OUT, rr, ell, lg, icon, star, cbox, cell } from './gfx.js';
import { TURRET_TYPES } from './logic/rules.js';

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
  sock: { aura: '120,230,200', eye: '#96f2d7', glow: '110,255,200' },
  blot: { aura: '90,120,255', eye: '#ffffff', glow: '150,170,255' },
  rattler: { aura: '160,200,150', eye: '#ff922b', glow: '255,140,40' },
  bride: { aura: '255,90,110', eye: '#ffe3e3', glow: '255,120,140' },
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
  const shadowY = k === 'sheet' ? r * 1.8 : k === 'boss' ? r * 1.7 : k === 'giggler' ? r * 2.3 : k === 'wisp' ? r * 1.6
    : k === 'bride' ? r * 1.75 : k === 'rattler' ? r * 1.45 : k === 'blot' ? r * 0.75 : k === 'sock' ? r * 1.5 : r + 12;
  c.save(); c.translate(s.x, s.y + wob);
  if (s.alpha < 1) c.globalAlpha = Math.max(0, s.alpha);
  ell(0, shadowY - wob, r * 0.75, r * 0.17, 'rgba(10,0,30,.3)');
  if (G.glow && G.night) {
    c.globalCompositeOperation = 'lighter';
    glowDot(c, 0, k === 'sheet' ? r * 0.3 : 0, r * (k === 'boss' || k === 'bride' ? 2.4 : 2), pal.aura, 0.32);
    c.globalCompositeOperation = 'source-over';
  }
  if (k === 'wisp') drawWisp(c, r, ph, hit, pal);
  else if (k === 'sheet') drawShroud(c, r, ph, hit, pal);
  else if (k === 'bat') drawShadeBat(c, r, ph, hit, pal);
  else if (k === 'giggler') drawGrinMask(c, r, ph, hit, pal);
  else if (k === 'sock') drawSockling(c, r, ph, hit, pal);
  else if (k === 'blot') drawInkBlot(c, r, ph, hit, pal);
  else if (k === 'rattler') drawRattler(c, r, ph, hit, pal, s.armor !== false);
  else if (k === 'bride') drawBride(c, r, ph, hit, pal);
  else drawWarden(c, r, ph, hit, pal);
  if (k === 'rattler') {
    // elite marker: a small gold crown over the head
    c.save(); c.translate(0, -r * 1.55 + Math.sin(ph * 3) * 2);
    c.beginPath(); c.moveTo(-14, 6); c.lineTo(-14, -6); c.lineTo(-7, 0); c.lineTo(0, -10); c.lineTo(7, 0); c.lineTo(14, -6); c.lineTo(14, 6); c.closePath();
    c.fillStyle = '#ffd43b'; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
    c.restore();
  }
  if (s.song > 0) {
    // the Bride's lullaby: notes drifting toward the room
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.7 + i / 4) % 1;
      note(c, -r * 0.6 - p * r * 2.2, -r * 0.9 + Math.sin(p * 9 + i) * r * 0.3 - p * r * 0.4, 1 - p);
    }
    const pw = 0.5 + 0.5 * Math.sin(t * 6);
    c.save(); c.globalAlpha = 0.25 + 0.15 * pw; ell(0, 0, r * 1.5, r * 1.5, null, '#ffc9c9', 4); c.restore();
  }
  if (s.slow > 0) { c.globalAlpha = 0.3; ell(0, 0, r * 1.1, r * 1.1, '#74c0fc'); c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const a = ph * 2 + i * 2.1; ell(Math.cos(a) * r, Math.sin(a) * r * 0.6, 3, 3, '#d0ebff'); } }
  if (s.ward > 0) {
    // Warden's ward: a pulsing violet shell; only the flashlight gets through
    const pw = 0.5 + 0.5 * Math.sin(t * 8), rad = r * 1.55;
    c.save(); c.globalAlpha = 0.22 + 0.12 * pw; ell(0, 0, rad, rad, '#9775fa'); c.globalAlpha = 1;
    c.setLineDash([14, 10]); c.lineDashOffset = -t * 40;
    ell(0, 0, rad, rad, null, s.wardPing > 0 ? '#fff' : '#d0bfff', 5); c.setLineDash([]);
    ell(0, 0, rad + 6, rad + 6, null, 'rgba(208,191,255,.45)', 3);
    c.restore();
  }
  if (s.stun > 0) { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; star(Math.cos(a) * r * 0.7, -r * 1.25 + Math.sin(a) * 5, 6, '#ffd43b'); } }
  c.restore();
  // health bar (only when damaged)
  if (s.hp < s.maxHp) {
    const big = k === 'boss' || k === 'bride', w = Math.max(38, r * 1.6), by = s.y - r * (big ? 1.9 : k === 'rattler' ? 1.95 : 1.55) - 10;
    rr(s.x - w / 2, by, w, 9, 4.5, 'rgba(13,6,24,.75)', SOUT, 1.5);
    rr(s.x - w / 2 + 1.5, by + 1.5, Math.max(3, (w - 3) * (s.hp / s.maxHp)), 6, 3, big ? '#ff6b6b' : k === 'rattler' ? '#ffa94d' : '#b197fc');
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

/* ---------------- newer spirits ---------------- */
// Sockling: a lost striped sock with a ghostly glow leaking from its cuff. Comes in little groups.
function drawSockling(c, r, ph, hit, pal) {
  c.rotate(Math.sin(ph * 5) * 0.12);
  for (let i = 0; i < 3; i++) {
    const p = (ph * 0.8 + i / 3) % 1;
    ell(r * 0.05 + Math.sin(ph * 3 + i * 2) * r * 0.25, -r * 1.15 - p * r * 0.9, r * 0.16 * (1 - p) + 1, r * 0.16 * (1 - p) + 1, 'rgba(195,250,232,' + (0.8 * (1 - p)).toFixed(2) + ')');
  }
  const wig = Math.sin(ph * 7) * r * 0.08;
  const sock = () => {
    c.beginPath();
    c.moveTo(-r * 0.35, -r * 1.05);
    c.lineTo(r * 0.45, -r * 1.05);
    c.lineTo(r * 0.45, r * 0.35);
    c.quadraticCurveTo(r * 0.45, r * 0.95, -r * 0.1, r * 0.95);
    c.lineTo(-r * 0.9, r * 0.95 + wig);
    c.quadraticCurveTo(-r * 1.35, r * 0.95 + wig, -r * 1.35, r * 0.55 + wig);
    c.quadraticCurveTo(-r * 1.35, r * 0.15 + wig, -r * 0.9, r * 0.15 + wig);
    c.lineTo(-r * 0.35, r * 0.15);
    c.closePath();
  };
  strokePath(c, sock, OLS);
  fillPath(c, sock, hit ? '#fff' : vgrad(c, -r * 1.05, r, ['#f8f9fa', '#e6fcf5', '#c3fae8']));
  if (!hit) {
    c.save(); sock(); c.clip();
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#63e6be' : '#f783ac'; c.fillRect(-r * 0.4, -r * 0.62 + i * r * 0.26, r * 0.9, r * 0.13); }
    ell(-r * 1.2, r * 0.6 + wig, r * 0.38, r * 0.45, '#f783ac');   // toe cap
    ell(r * 0.3, r * 0.75, r * 0.32, r * 0.3, '#63e6be');           // heel patch
    c.fillStyle = 'rgba(20,10,40,.12)'; c.fillRect(r * 0.2, -r * 1.1, r * 0.4, r * 2.2);
    c.restore();
  }
  rr(-r * 0.42, -r * 1.12, r * 0.94, r * 0.26, r * 0.1, hit ? '#fff' : '#ffffff', SOUT, 2.5);   // cuff
  ell(r * 0.05, -r * 1.0, r * 0.36, r * 0.06, 'rgba(13,6,24,.55)');                            // the opening
  glowEye(c, -r * 0.12, -r * 0.42, r * 0.11, r * 0.13, 0, pal);
  glowEye(c, r * 0.22, -r * 0.42, r * 0.11, r * 0.13, 0, pal);
  ell(r * 0.05, -r * 0.12, r * 0.07, r * 0.09, VOID);
}

// Ink Blot: a wobbling puddle of night ink with one big eye. Splits into two small blots.
function drawInkBlot(c, r, ph, hit, pal) {
  const blob = () => {
    c.beginPath();
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI; // top half dome
      const rad = r * (1 + 0.1 * Math.sin(a * 3 + ph * 3) + 0.06 * Math.sin(a * 5 - ph * 2));
      const x = Math.cos(a) * rad * 1.05, y = Math.sin(a) * rad * 0.95 + r * 0.35;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    // a dripping puddle edge along the bottom
    const m = 6;
    for (let i = 0; i <= m; i++) {
      const x = r * 1.05 - (i / m) * r * 2.1;
      c.lineTo(x, r * 0.35 + (i % 2 ? r * 0.28 : r * 0.12) + Math.sin(ph * 4 + i) * r * 0.06);
    }
    c.closePath();
  };
  const arm = [[-r * 0.6, r * 0.05], [-r * 1.05, -r * 0.1 + Math.sin(ph * 4) * r * 0.12], [-r * 1.4, r * 0.15 + Math.sin(ph * 4 + 1) * r * 0.12]];
  taper(c, arm, r * 0.3, r * 0.12, SOUT, OLS);
  strokePath(c, blob, OLS);
  taper(c, arm, r * 0.3, r * 0.12, hit ? '#fff' : '#3b5bdb', 0);
  fillPath(c, blob, hit ? '#fff' : vgrad(c, -r * 0.7, r * 0.7, ['#5c7cfa', '#364fc7', '#1c2a6b']));
  if (!hit) {
    ell(-r * 0.4, -r * 0.3, r * 0.28, r * 0.13, 'rgba(255,255,255,.45)', null, 0, -0.4);
    ell(-r * 0.62, -r * 0.18, r * 0.07, r * 0.05, 'rgba(255,255,255,.6)');
  }
  // one big eye looking at the room, one small sleepy one
  ell(-r * 0.15, -r * 0.05, r * 0.36, r * 0.38, '#fff', SOUT, 2.5);
  ell(-r * 0.28, -r * 0.02, r * 0.17, r * 0.2, VOID);
  ell(-r * 0.33, -r * 0.1, r * 0.06, r * 0.07, '#fff');
  ell(r * 0.48, r * 0.05, r * 0.15, r * 0.12, '#fff', SOUT, 2);
  ell(r * 0.43, r * 0.07, r * 0.07, r * 0.07, VOID);
  if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, -r * 0.15, -r * 0.05, r * 0.9, pal.glow, 0.25); c.globalCompositeOperation = 'source-over'; }
  ectoDrips(c, r * 0.8, ph, r * 0.75, 'rgba(76,110,245,.8)');
}

// Chain Rattler (elite): a hulking ghost wrapped in toy chains and a big padlock.
// While chained, turrets only do half damage; one flashlight hit snaps the chains.
function drawRattler(c, r, ph, hit, pal, chained) {
  const sway = Math.sin(ph * 1.6) * r * 0.07, h1 = Math.sin(ph * 2.2) * r * 0.06, h2 = Math.sin(ph * 2.2 + 1.2) * r * 0.06;
  const body = () => {
    c.beginPath();
    c.moveTo(-r * 0.95, -r * 0.4);
    c.bezierCurveTo(-r * 1.0, -r * 1.2, -r * 0.4, -r * 1.35, 0, -r * 1.35);
    c.bezierCurveTo(r * 0.5, -r * 1.35, r * 1.0, -r * 1.15, r * 0.95, -r * 0.4);
    c.bezierCurveTo(r * 1.05, r * 0.3, r * 0.95 + sway, r * 0.8, r * 0.9 + sway, r * 1.15);
    const x0 = r * 0.9 + sway, x1 = -r * 0.9 + sway * 0.5, n = 6;
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * (i + 0.5) / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      c.lineTo(xa, r * 1.15 + r * (i % 2 ? 0.16 : 0.3) + Math.sin(ph * 4 + i) * r * 0.05);
      c.lineTo(xb, r * 1.1);
    }
    c.bezierCurveTo(-r * 1.0, r * 0.8, -r * 1.05, r * 0.2, -r * 0.95, -r * 0.4);
    c.closePath();
  };
  const armF = [[-r * 0.7, r * 0.05], [-r * 1.15, r * 0.2 + h1], [-r * 1.5, -r * 0.05 + h1]];
  const armB = [[r * 0.75, 0], [r * 1.15, r * 0.3 + h2], [r * 1.3, r * 0.6 + h2]];
  clawArm(c, armB, r * 0.36, r * 0.16, r * 0.34, 'out');
  strokePath(c, body, OLS);
  clawArm(c, armF, r * 0.4, r * 0.16, r * 0.38, 'out');
  const claw = hit ? '#fff' : '#ebfbee';
  clawArm(c, armB, r * 0.36, r * 0.16, r * 0.34, hit ? '#fff' : '#8ca88f', claw);
  fillPath(c, body, hit ? '#fff' : vgrad(c, -r * 1.35, r * 1.4, ['#d3f9d8', '#a9c6ab', '#6f8f73', 'rgba(50,70,60,.85)']));
  clawArm(c, armF, r * 0.4, r * 0.16, r * 0.38, hit ? '#fff' : '#b2cdb4', claw);
  if (!hit) {
    c.save(); body(); c.clip();
    c.fillStyle = 'rgba(20,40,30,.22)'; c.fillRect(r * 0.35, -r * 1.5, r, r * 3);
    c.restore();
    rimLight(c, body, -r * 0.1, -r * 0.3, r * 1.1, -2.6, -1.4, '230,255,230');
  }
  // heavy brow and glowing eyes
  ell(-r * 0.2, -r * 0.62, r * 0.5, r * 0.32, VOID, SOUT, 2.5);
  c.fillStyle = hit ? '#fff' : '#6f8f73'; c.beginPath(); c.moveTo(-r * 0.75, -r * 0.82); c.lineTo(r * 0.32, -r * 0.82); c.lineTo(r * 0.25, -r * 0.66); c.lineTo(-r * 0.68, -r * 0.66); c.closePath(); c.fill();
  c.strokeStyle = SOUT; c.lineWidth = 2.5; c.stroke();
  glowEye(c, -r * 0.42, -r * 0.55, r * 0.11, r * 0.07, 0.2, pal);
  glowEye(c, r * 0.02, -r * 0.55, r * 0.11, r * 0.07, -0.2, pal);
  if (chained) {
    // two crossing chains and a padlock
    for (const [ax, ay, bx, by] of [[-r * 0.95, -r * 0.2, r * 0.95, r * 0.75], [r * 0.95, -r * 0.2, -r * 0.95, r * 0.75]]) {
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f + Math.sin(f * Math.PI) * r * 0.12;
        ell(x, y, r * 0.13, r * 0.08, i % 2 ? '#ced4da' : '#adb5bd', SOUT, 2, Math.atan2(by - ay, bx - ax) + (i % 2 ? Math.PI / 2 : 0));
      }
    }
    const ly = r * 0.38 + Math.sin(ph * 3) * 2;
    c.strokeStyle = SOUT; c.lineWidth = 6; c.beginPath(); c.arc(0, ly - r * 0.12, r * 0.16, Math.PI, 0); c.stroke();
    c.strokeStyle = '#ced4da'; c.lineWidth = 3; c.stroke();
    rr(-r * 0.24, ly - r * 0.12, r * 0.48, r * 0.38, 5, hit ? '#fff' : '#fcc419', SOUT, 2.5);
    ell(0, ly + r * 0.04, r * 0.05, r * 0.07, SOUT);
  } else {
    // snapped chain ends hanging loose
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ell(sx * r * 0.85, r * 0.05 + i * r * 0.16, r * 0.1, r * 0.06, '#adb5bd', SOUT, 1.5, i % 2 ? Math.PI / 2 : 0);
  }
}

// Crimson Bride (boss): a floating bride in a red gown, a long veil trailing behind and a bouquet of
// dark roses. Glides between defenses and sings a lullaby that makes the turrets drowsy.
function drawBride(c, r, ph, hit, pal) {
  const sway = Math.sin(ph * 1.3) * r * 0.1, h1 = Math.sin(ph * 2) * r * 0.05;
  // drifting rose petals behind her
  for (let i = 0; i < 5; i++) {
    const p = (ph * 0.35 + i / 5) % 1, x = r * 1.2 - p * r * 0.4 + Math.sin(ph + i * 2) * r * 0.5, y = -r * 0.8 + p * r * 2.4;
    c.save(); c.translate(x, y); c.rotate(ph * 2 + i); c.globalAlpha *= 1 - p; ell(0, 0, r * 0.09, r * 0.05, '#ff6b6b', SOUT, 1); c.restore();
  }
  // the veil flows out behind (to the right)
  const veil = () => {
    c.beginPath();
    c.moveTo(-r * 0.25, -r * 1.55);
    c.bezierCurveTo(r * 0.6, -r * 1.7, r * 1.3 + sway, -r * 0.6, r * 1.5 + sway * 1.5, r * 0.6);
    c.quadraticCurveTo(r * 1.35 + sway, r * 0.9, r * 1.1 + sway, r * 0.75);
    c.bezierCurveTo(r * 0.9, r * 0.1, r * 0.6, -r * 0.6, r * 0.1, -r * 0.9);
    c.closePath();
  };
  const gown = () => {
    c.beginPath();
    c.moveTo(-r * 0.32, -r * 0.55);
    c.bezierCurveTo(-r * 0.4, -r * 0.1, -r * 0.55, r * 0.4, -r * 1.0 + sway, r * 1.25);
    const x0 = -r * 1.0 + sway, x1 = r * 1.0 + sway * 1.3, n = 8;
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * (i + 0.5) / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      c.lineTo(xa, r * 1.25 + r * (i % 2 ? 0.14 : 0.3) + Math.sin(ph * 5 + i * 1.7) * r * 0.06);
      c.lineTo(xb, r * 1.22 + Math.sin(ph * 4 + i) * r * 0.04);
    }
    c.bezierCurveTo(r * 0.55, r * 0.4, r * 0.4, -r * 0.1, r * 0.32, -r * 0.55);
    c.quadraticCurveTo(0, -r * 0.7, -r * 0.32, -r * 0.55);
    c.closePath();
  };
  const head = () => { c.beginPath(); c.ellipse(0, -r * 0.92, r * 0.27, r * 0.32, 0, 0, Math.PI * 2); };
  // long dark hair falling past the shoulders
  const hair = () => {
    c.beginPath();
    c.moveTo(-r * 0.1, -r * 1.36);
    c.bezierCurveTo(-r * 0.45, -r * 1.36, -r * 0.48, -r * 1.0, -r * 0.46, -r * 0.7);
    c.quadraticCurveTo(-r * 0.5, -r * 0.35, -r * 0.42 + sway * 0.3, -r * 0.18);
    c.lineTo(-r * 0.22, -r * 0.3);
    c.quadraticCurveTo(-r * 0.3, -r * 0.6, -r * 0.24, -r * 0.92);
    c.lineTo(r * 0.24, -r * 0.92);
    c.quadraticCurveTo(r * 0.3, -r * 0.6, r * 0.22, -r * 0.3);
    c.lineTo(r * 0.42 + sway * 0.3, -r * 0.18);
    c.quadraticCurveTo(r * 0.5, -r * 0.35, r * 0.46, -r * 0.7);
    c.bezierCurveTo(r * 0.48, -r * 1.0, r * 0.45, -r * 1.36, r * 0.1, -r * 1.36);
    c.closePath();
  };
  // a sheer front veil from the crown to the shoulders
  const fveil = () => {
    c.beginPath();
    c.moveTo(-r * 0.3, -r * 1.25);
    c.quadraticCurveTo(0, -r * 1.42, r * 0.3, -r * 1.25);
    c.quadraticCurveTo(r * 0.52, -r * 0.8, r * 0.5, -r * 0.45);
    c.quadraticCurveTo(0, -r * 0.32, -r * 0.5, -r * 0.45);
    c.quadraticCurveTo(-r * 0.52, -r * 0.8, -r * 0.3, -r * 1.25);
    c.closePath();
  };
  const armF = [[-r * 0.28, -r * 0.4], [-r * 0.75, -r * 0.25 + h1], [-r * 1.2, -r * 0.45 + h1]];
  const armB = [[r * 0.28, -r * 0.4], [r * 0.45, -r * 0.05], [r * 0.1, r * 0.2]];
  // outline pass
  strokePath(c, veil, OLS);
  taper(c, armB, r * 0.16, r * 0.11, SOUT, OLS);
  strokePath(c, gown, OLS);
  strokePath(c, hair, OLS);
  clawArm(c, armF, r * 0.17, r * 0.1, r * 0.2, 'out');
  // fill pass
  fillPath(c, veil, hit ? '#fff' : vgrad(c, -r * 1.6, r * 0.9, ['rgba(255,245,247,.95)', 'rgba(255,222,230,.75)', 'rgba(255,200,215,.35)']));
  taper(c, armB, r * 0.16, r * 0.11, hit ? '#fff' : '#ffe3e3', 0);
  fillPath(c, gown, hit ? '#fff' : vgrad(c, -r * 0.6, r * 1.5, ['#ff8787', '#e03131', '#a61e4d', 'rgba(90,10,40,.85)']));
  if (!hit) {
    c.save(); gown(); c.clip();
    c.fillStyle = 'rgba(60,0,20,.22)'; c.fillRect(r * 0.15, -r, r * 1.5, r * 2.6);
    c.strokeStyle = 'rgba(255,200,200,.35)'; c.lineWidth = 2;
    for (const fx of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(r * fx * 0.5, -r * 0.2); c.quadraticCurveTo(r * fx + sway * 0.5, r * 0.6, r * fx * 1.6 + sway, r * 1.3); c.stroke(); }
    // lace trim along the waist
    for (let i = 0; i < 6; i++) ell(-r * 0.36 + i * r * 0.145, -r * 0.2, r * 0.07, r * 0.05, 'rgba(255,240,245,.85)');
    c.restore();
    rimLight(c, gown, 0, r * 0.2, r * 1.1, -2.7, -1.6, '255,200,210');
  }
  fillPath(c, hair, hit ? '#fff' : vgrad(c, -r * 1.36, -r * 0.2, ['#3b2f4f', '#241a33', '#160c26']));
  if (!hit) { c.strokeStyle = 'rgba(160,140,200,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.3, -r * 1.25); c.quadraticCurveTo(-r * 0.42, -r * 0.9, -r * 0.36, -r * 0.4); c.stroke(); }
  c.save(); head(); c.lineWidth = 2.5; c.strokeStyle = SOUT; c.stroke(); c.restore();
  fillPath(c, head, hit ? '#fff' : vgrad(c, -r * 1.2, -r * 0.6, ['#f8f0fc', '#e5dbff']));
  // shadowed eye band with two glowing eyes, and a small sad mouth
  ell(0, -r * 0.94, r * 0.22, r * 0.09, 'rgba(70,30,80,.55)');
  glowEye(c, -r * 0.1, -r * 0.94, r * 0.07, r * 0.045, 0.25, pal);
  glowEye(c, r * 0.1, -r * 0.94, r * 0.07, r * 0.045, -0.25, pal);
  c.strokeStyle = 'rgba(120,40,70,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(0, -r * 0.74, r * 0.06, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke();
  fillPath(c, fveil, 'rgba(255,240,245,.28)');
  c.save(); fveil(); c.strokeStyle = 'rgba(255,240,245,.75)'; c.lineWidth = 1.5; c.stroke(); c.restore();
  for (let i = 0; i < 7; i++) ell(-r * 0.45 + i * r * 0.15, -r * 0.43 + Math.sin(i * 1.3) * 2, r * 0.035, r * 0.035, 'rgba(255,245,248,.9)');
  // a crown of little roses
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.15 + i * 0.175), x = Math.cos(a) * r * 0.36, y = -r * 0.98 + Math.sin(a) * r * 0.4;
    ell(x, y, r * 0.08, r * 0.08, '#c92a2a', SOUT, 1.5); ell(x, y, r * 0.035, r * 0.035, '#ff8787');
  }
  // the reaching arm in a lace glove
  clawArm(c, armF, r * 0.17, r * 0.1, r * 0.2, hit ? '#fff' : '#fff5f5', hit ? '#fff' : '#ffe3e3');
  // a drooping bouquet of dark roses
  const bx = armB[2][0], by = armB[2][1];
  c.strokeStyle = '#2b8a3e'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 4, by + r * 0.35); c.moveTo(bx, by); c.lineTo(bx + 6, by + r * 0.32); c.stroke();
  for (const [dx, dy] of [[-r * 0.12, -r * 0.05], [r * 0.1, -r * 0.08], [0, r * 0.06], [-r * 0.05, -r * 0.18]]) {
    ell(bx + dx, by + dy, r * 0.1, r * 0.09, hit ? '#fff' : '#7a1035', SOUT, 1.5); ell(bx + dx, by + dy, r * 0.04, r * 0.04, '#e64980');
  }
  ell(bx + r * 0.05, by + r * 0.18, r * 0.12, r * 0.05, '#fff5f5', SOUT, 1.5);   // ribbon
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
const LVL_DEEP = (lvl) => (lvl >= 10 ? '#f08c00' : lvl >= 5 ? '#1098ad' : '#fcc419');
const LVL_RGB = (lvl) => (lvl >= 10 ? '255,212,59' : lvl >= 5 ? '102,217,232' : '255,240,170');

function halo(x, y, rad, rgb, a) {
  if (!G.night) return;
  const c = G.ctx;
  c.globalCompositeOperation = 'lighter'; glowDot(c, x, y, rad, rgb, a); c.globalCompositeOperation = 'source-over';
}
/** Round stone plinth every turret stands on (top face + front face). */
function plinth(c, w, col, dark) {
  ell(3, 32, w + 6, 11, 'rgba(25,12,40,.28)');
  cbox(-w, 18, w * 2, 15, 7, dark, '#2b2d31', { lw: 3.5, shade: 0, gloss: 0 });
  cell(0, 19, w, 8, col, dark, { lw: 3.5, shade: 0, gloss: 0.35 });
}
function snowflake(c, x, y, s, a) {
  c.save(); c.translate(x, y); c.globalAlpha *= a;
  c.strokeStyle = '#e7f5ff'; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const an = i * Math.PI / 3; c.beginPath(); c.moveTo(Math.cos(an) * -s, Math.sin(an) * -s); c.lineTo(Math.cos(an) * s, Math.sin(an) * s); c.stroke(); }
  c.restore();
}
function note(c, x, y, a) {
  c.save(); c.globalAlpha *= a;
  c.strokeStyle = OUT; c.lineWidth = 4.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + 4, y - 14); c.lineTo(x + 11, y - 11); c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  ell(x, y, 5, 4, '#fff', OUT, 2, -0.3);
  c.restore();
}

export function drawTurret(tu, x, y, t) {
  const c = G.ctx;
  const sc = 1 + 0.025 * (tu.lvl - 1), light = LVL_LIGHT(tu.lvl), deep = LVL_DEEP(tu.lvl), rgb = LVL_RGB(tu.lvl);
  const kick = tu.kick > 0 ? tu.kick * 4 : 0;
  c.save(); c.translate(x, y); c.scale(sc, sc);
  if (tu.type === 'lantern') {
    // Salt Lantern: iron lantern on a post, glowing salt crystal inside
    plinth(c, 23, '#ced4da', '#868e96');
    for (const [sx, sy] of [[-15, 20], [13, 22], [-4, 25]]) { c.save(); c.translate(sx, sy); c.rotate(0.6); rr(-3, -3, 6, 6, 1, '#ffffff', OUT, 1.5); c.restore(); }
    cbox(-6, -14, 12, 34, 4, '#868e96', '#343a40', { lw: 3.5, shade: 0, gloss: 0.3 });
    c.save(); c.translate(0, -30 + kick);
    halo(0, -2, 52, rgb, 0.4);
    cbox(-17, 14, 34, 9, 4, '#5c5f66', '#2b2d31', { lw: 3.5, shade: 0 });
    // glass body with the light core
    const gg = c.createRadialGradient(0, -2, 2, 0, -2, 20); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.45, light); gg.addColorStop(1, deep);
    c.beginPath(); c.roundRect(-15, -18, 30, 33, 7); c.fillStyle = gg; c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-11, -14, 3, 24);
    // crystal
    c.beginPath(); c.moveTo(0, -11); c.lineTo(6, -2); c.lineTo(0, 8); c.lineTo(-6, -2); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = deep; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-5, -18); c.lineTo(-5, 15); c.moveTo(5, -18); c.lineTo(5, 15); c.stroke();
    c.beginPath(); c.roundRect(-15, -18, 30, 33, 7); c.lineWidth = 3.5; c.stroke();
    // roof
    c.beginPath(); c.moveTo(-22, -16); c.quadraticCurveTo(-12, -24, -6, -32); c.lineTo(6, -32); c.quadraticCurveTo(12, -24, 22, -16); c.closePath();
    c.fillStyle = lg(0, -32, 0, -16, ['#868e96', '#343a40']); c.fill(); c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = 3.5; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-4, -30, 8, 3);
    ell(0, -37, 6, 5.5, null, OUT, 5); ell(0, -37, 6, 5.5, null, '#adb5bd', 2);
    c.restore();
  } else if (tu.type === 'chime') {
    // Wind Chime: wooden gallows with three brass tubes and a striker
    plinth(c, 24, '#c8875a', '#7f4f30');
    cbox(-5, -50, 10, 72, 4, '#b77a4c', '#7f4f30', { lw: 3.5, shade: 0, gloss: 0.3 });
    cbox(-30, -56, 60, 11, 5, '#d9965f', '#8d5a39', { lw: 3.5, shade: 0.6 });
    ell(0, -50, 4, 4, '#ffd43b', OUT, 2);
    for (const [bx, len] of [[-21, 34], [0, 24], [21, 38]]) {
      const sw = Math.sin(t * 4 + bx) * 0.12 + (tu.kick > 0 ? Math.sin(t * 40) * 0.2 : 0);
      c.save(); c.translate(bx, -45); c.rotate(sw);
      c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 10); c.stroke();
      const tube = light === '#fff9db' ? ['#fff3bf', '#e8a33d'] : [light, deep];
      cbox(-5, 9, 10, len - 4, 4, tube[0], tube[1], { lw: 3, shade: 0, gloss: 0 });
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-2.5, 12, 2.5, len - 12);
      c.restore();
    }
    if (tu.kick > 0) halo(0, -20, 50, rgb, 0.5 * Math.min(1, tu.kick * 3));
    c.save(); c.translate(0, -16); c.rotate(Math.sin(t * 3) * 0.2); cell(0, 0, 7, 7, '#e9ecef', '#868e96', { lw: 2.5 }); c.restore();
  } else if (tu.type === 'fairy') {
    // Fairy Lights: a little wire cone wrapped in a string of twinkling bulbs, star on top
    plinth(c, 22, '#f783ac', '#a61e4d');
    c.beginPath(); c.moveTo(0, -58); c.lineTo(-20, 16); c.lineTo(20, 16); c.closePath();
    c.fillStyle = 'rgba(43,34,53,.18)'; c.fill(); c.strokeStyle = '#495057'; c.lineWidth = 2.5; c.stroke();
    // the light string spirals up the cone
    const pts = [];
    for (let k = 0; k <= 30; k++) {
      const f = k / 30, yy = 14 - f * 68, w = 20 * (1 - f * 0.92), a = f * Math.PI * 5;
      pts.push([Math.sin(a) * w, yy, Math.cos(a)]);
    }
    c.strokeStyle = OUT; c.lineWidth = 2.2; c.beginPath(); pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
    const BULB = ['#ff6b6b', '#ffd43b', '#69db7c', '#74c0fc', '#da77f2'];
    if (tu.kick > 0) halo(0, -22, 58, rgb, 0.55 * Math.min(1, tu.kick * 3));
    pts.forEach(([px, py, z], k) => {
      if (k % 3) return;
      const on = 0.55 + 0.45 * Math.sin(t * 5 + k * 1.7);
      const col = BULB[(k / 3) % BULB.length];
      if (G.night && on > 0.8) halo(px, py, 12, rgb, 0.3);
      c.globalAlpha = z < 0 ? 0.6 : 1;
      ell(px, py, 4.5, 5.5, col, OUT, 1.8); ell(px - 1.2, py - 1.5, 1.4, 1.8, 'rgba(255,255,255,' + on.toFixed(2) + ')');
      c.globalAlpha = 1;
    });
    c.save(); c.translate(0, -60 + kick * 0.5); c.rotate(Math.sin(t * 2) * 0.1);
    star(0, 0, 11, light === '#fff9db' ? '#ffd43b' : light); c.restore();
  } else if (tu.type === 'pillow') {
    // Pillow Cannon: a sturdy toy catapult whose spoon arm flings a fluffy pillow
    ell(3, 32, 34, 11, 'rgba(25,12,40,.28)');
    cbox(-30, 8, 60, 22, 6, '#ffa94d', '#c2410c', { lw: 3.5, shade: 0.6 });
    for (const wx of [-20, 20]) { ell(wx, 30, 8, 8, '#495057', OUT, 3); ell(wx, 30, 3, 3, '#adb5bd'); }
    cbox(-6, -16, 12, 26, 4, '#d9965f', '#8d5a39', { lw: 3, shade: 0, gloss: 0.3 });
    const swing = tu.kick > 0 ? -0.9 * tu.kick : 0;
    c.save(); c.translate(0, -12); c.rotate(-0.5 + swing);
    cbox(-4, -46, 8, 48, 4, '#c8875a', '#7f4f30', { lw: 3, shade: 0, gloss: 0.3 });
    ell(0, -48, 15, 8, '#868e96', OUT, 3);
    if (!(tu.kick > 0.4)) { // pillow sits in the spoon until it's fired
      rr(-17, -64, 34, 20, 9, '#ffffff', OUT, 3); rr(-11, -59, 22, 10, 5, light === '#fff9db' ? '#d0ebff' : light);
    }
    c.restore();
    ell(0, -12, 5, 5, '#ffd43b', OUT, 2);
  } else {
    // Moon Torch: brass tripod holding a glowing crescent-moon crystal
    ell(3, 32, 30, 10, 'rgba(25,12,40,.28)');
    const legs = [[[0, -6], [-22, 32]], [[0, -6], [22, 32]], [[0, -6], [0, 34]]];
    c.lineCap = 'round';
    for (const L of legs) { c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.moveTo(L[0][0], L[0][1]); c.lineTo(L[1][0], L[1][1]); c.stroke(); }
    for (const L of legs) { c.strokeStyle = '#c99a3c'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(L[0][0], L[0][1]); c.lineTo(L[1][0], L[1][1]); c.stroke(); }
    for (const L of legs) cell(L[1][0], L[1][1], 4, 3, '#868e96', '#495057', { lw: 2, gloss: 0, shade: 0 });
    // bowl
    c.beginPath(); c.moveTo(-17, -12); c.quadraticCurveTo(0, 8, 17, -12); c.closePath();
    c.fillStyle = lg(0, -12, 0, 2, ['#ffd43b', '#c99a3c']); c.fill(); c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = 3.5; c.stroke();
    // crescent moon crystal
    halo(0, -32, 60, rgb, 0.45);
    c.save();
    c.beginPath(); c.rect(-60, -80, 120, 120); c.arc(8, -38, 14, 0, Math.PI * 2, true); c.clip('evenodd');
    const mg = c.createRadialGradient(-5, -34, 2, 0, -30, 20); mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.5, light); mg.addColorStop(1, deep);
    ell(0, -30, 18, 18, mg, OUT, 3.5);
    c.restore();
    c.save(); c.beginPath(); c.arc(0, -30, 18, 0, Math.PI * 2); c.clip();
    c.beginPath(); c.arc(8, -38, 14, 0, Math.PI * 2); c.strokeStyle = OUT; c.lineWidth = 3.5; c.stroke(); c.restore();
    ell(-9, -32, 2.5, 5, 'rgba(255,255,255,.8)', null, 0, 0.3);
    for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * 2.1; star(Math.cos(a) * 26, -34 + Math.sin(a) * 9, 3.5, light); }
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
  if (sp.type !== 'circle') ell(3, 31, 34, 11, 'rgba(25,12,40,.28)');
  switch (sp.type) {
    case 'fridge': {
      // Frost Fridge: retro two-door fridge, chrome handles, magnets, frost on top
      cbox(-27, -50, 54, 82, 11, '#f3faff', '#a5d8ff', { lw: 4, shade: 0.78 });
      cbox(-27, -56, 54, 14, 8, '#ffffff', '#d0ebff', { lw: 4, shade: 0 });
      c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(-27, -14); c.lineTo(27, -14); c.stroke();
      cbox(13, -38, 6, 18, 3, '#ffffff', '#868e96', { lw: 2.5, shade: 0, gloss: 0 });
      cbox(13, -6, 6, 26, 3, '#ffffff', '#868e96', { lw: 2.5, shade: 0, gloss: 0 });
      ell(-14, -32, 4.5, 4.5, '#ff6b6b', OUT, 2); ell(-4, -26, 4, 4, '#ffd43b', OUT, 2);
      cbox(-19, 0, 14, 10, 2, '#ffffff', '#e9ecef', { lw: 2, shade: 0, gloss: 0 });
      c.fillStyle = '#fff'; for (const ix of [-22, -12, -2, 8, 18]) { c.beginPath(); c.moveTo(ix - 3, -44); c.lineTo(ix + 3, -44); c.lineTo(ix, -36 - (ix % 3)); c.closePath(); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(-21, -38, 4, 20); c.fillRect(-21, -8, 4, 30);
      halo(0, -10, 50, '165,216,255', 0.3);
      for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.1; snowflake(c, Math.cos(a) * 36, -48 + Math.sin(a * 1.3) * 8, 5, 0.85); }
      break;
    }
    case 'cat': {
      // Lucky Cat: chubby beckoning cat with a red collar, gold bell and coin
      const wave = Math.sin(t * 5) * 0.4;
      c.save(); c.translate(21, -12); c.rotate(-0.6 + wave);
      cbox(-6.5, -22, 13, 24, 6.5, '#ffffff', '#e9ecef', { lw: 3.5, shade: 0 }); ell(0, -17, 3.5, 3, '#ffa8a8');
      c.restore();
      cell(0, 6, 25, 26, '#ffffff', '#dee2e6', { lw: 4 });
      cell(0, 12, 12, 10, '#fff3bf', '#fcc419', { lw: 2.5, gloss: 0.6 }); star(0, 12, 5, '#fff');
      c.fillStyle = '#ffffff'; c.strokeStyle = OUT; c.lineWidth = 3.5; c.lineJoin = 'round';
      for (const sd of [-1, 1]) {
        c.beginPath(); c.moveTo(sd * 19, -30); c.lineTo(sd * 15, -49); c.lineTo(sd * 3, -38); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(sd * 15, -33); c.lineTo(sd * 14, -43); c.lineTo(sd * 8, -37); c.closePath(); c.fillStyle = '#ffa8a8'; c.fill(); c.fillStyle = '#ffffff';
      }
      cell(0, -24, 21, 18, '#ffffff', '#e9ecef', { lw: 4 });
      ell(-7, -23, 2.5, 3, '#ffffff'); ell(7, -23, 2.5, 3, '#ffffff');
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'round';
      c.beginPath(); c.arc(-7, -24, 3.5, Math.PI * 1.1, Math.PI * 1.9); c.moveTo(3.5, -25); c.arc(7, -24, 3.5, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      ell(0, -19, 2.5, 2, '#ff8787'); ell(-12, -18, 3.5, 2.2, 'rgba(255,135,135,.5)'); ell(12, -18, 3.5, 2.2, 'rgba(255,135,135,.5)');
      c.lineWidth = 1.2; c.beginPath(); for (const sd of [-1, 1]) { c.moveTo(sd * 10, -17); c.lineTo(sd * 22, -19); c.moveTo(sd * 10, -15); c.lineTo(sd * 22, -14); } c.stroke();
      cbox(-15, -9, 30, 7, 3.5, '#ff6b6b', '#c92a2a', { lw: 2.5, shade: 0 });
      cell(0, -2, 5, 5, '#ffe066', '#f59f00', { lw: 2 });
      break;
    }
    case 'radio': {
      // Lullaby Radio: retro radio with carry handle, speaker grille, tuning dial and antenna
      c.strokeStyle = OUT; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, -24); c.quadraticCurveTo(-18, -38, 0, -38); c.quadraticCurveTo(18, -38, 18, -24); c.stroke();
      c.strokeStyle = '#495057'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.moveTo(20, -24); c.lineTo(32, -48); c.stroke(); c.strokeStyle = '#ced4da'; c.lineWidth = 2; c.stroke();
      ell(32, -49, 4, 4, '#ff6b6b', OUT, 2);
      cbox(-32, -26, 64, 50, 11, '#ffa94d', '#d9480f', { lw: 4 });
      cell(-13, 0, 14, 14, '#5c5f66', '#2b2d31', { lw: 3, shade: 0, gloss: 0 });
      c.fillStyle = 'rgba(255,255,255,.35)'; for (let gx = -2; gx <= 2; gx++) for (let gy = -2; gy <= 2; gy++) if (gx * gx + gy * gy <= 5) ell(-13 + gx * 4.5, gy * 4.5, 1.3, 1.3, 'rgba(255,255,255,.4)');
      cbox(5, -15, 21, 11, 3, '#fff9db', '#ffe066', { lw: 2.5, shade: 0, gloss: 0 });
      c.strokeStyle = 'rgba(43,34,53,.5)'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(8 + i * 4, -13); c.lineTo(8 + i * 4, -9); c.stroke(); }
      c.strokeStyle = '#e03131'; c.lineWidth = 2; c.beginPath(); c.moveTo(14 + Math.sin(t) * 5, -15); c.lineTo(14 + Math.sin(t) * 5, -5); c.stroke();
      cell(10, 9, 5.5, 5.5, '#ffe066', '#f59f00', { lw: 2.5 }); cell(22, 9, 5.5, 5.5, '#ffe066', '#f59f00', { lw: 2.5 });
      for (let i = 0; i < 2; i++) { const p = (t * 0.6 + i * 0.5) % 1; note(c, -10 + i * 22, -34 - p * 30, 1 - p); }
      break;
    }
    case 'lamp': {
      // Night Lamp: mushroom-shaped lamp with a starry shade that glows at night
      halo(0, -22, 60, '255,220,130', 0.45);
      cell(0, 26, 19, 7, '#adb5bd', '#5c5f66', { lw: 3.5, shade: 0 });
      cbox(-6, -8, 12, 34, 5, '#f1f3f5', '#adb5bd', { lw: 3.5, shade: 0 });
      c.beginPath(); c.moveTo(-30, -6); c.quadraticCurveTo(-30, -54, 0, -54); c.quadraticCurveTo(30, -54, 30, -6); c.quadraticCurveTo(0, 2, -30, -6); c.closePath();
      c.fillStyle = lg(0, -54, 0, 0, ['#fff3bf', '#ffd43b', '#f59f00']); c.fill();
      c.save(); c.clip(); c.fillStyle = 'rgba(200,110,0,.18)'; c.fillRect(8, -60, 30, 70); c.restore();
      c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = 4; c.stroke();
      star(-12, -26, 5, '#ffffff'); star(10, -36, 4, '#ffffff'); star(14, -16, 3.5, '#ffffff');
      ell(-14, -42, 6, 3, 'rgba(255,255,255,.6)', null, 0, -0.5);
      break;
    }
    case 'circle': {
      // Salt Circle: ring of salt with runes, salt jar in the middle
      ell(0, 10, 44, 27, 'rgba(25,12,40,.18)');
      c.save(); c.setLineDash([7, 5]); c.lineDashOffset = -t * 10;
      ell(0, 10, 40, 24, null, OUT, 7); ell(0, 10, 40, 24, null, '#ffffff', 3.5);
      c.restore();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t * 0.3; star(Math.cos(a) * 40, 10 + Math.sin(a) * 24, 4, '#fff3bf'); }
      halo(0, 10, 46, '255,255,255', 0.2);
      ell(2, 14, 15, 5, 'rgba(25,12,40,.25)');
      cbox(-13, -20, 26, 32, 7, '#ffffff', '#ced4da', { lw: 3.5 });
      cbox(-14, -28, 28, 11, 5, '#74c0fc', '#1c7ed6', { lw: 3.5, shade: 0 });
      cbox(-8, -10, 16, 12, 2, '#ffe3e3', '#ffc9c9', { lw: 2, shade: 0, gloss: 0 });
      for (const [gx, gy] of [[-3, -6], [2, -4], [-1, -2]]) ell(gx, gy, 1.5, 1.5, '#868e96');
      break;
    }
    default: break;
  }
  c.restore();
  for (let i = 0; i < sp.lvl; i++) star(x - (sp.lvl - 1) * 7 + i * 14, y + 48, 7, '#f1f3f5');
}

/** Small icon of a turret/support/item type for panels. */
export function drawTypeIcon(kind, x, y, s, t) {
  const c = G.ctx;
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100);
  if (TURRET_TYPES.includes(kind)) drawTurret({ type: kind, lvl: 1, kick: 0 }, 0, 0, t || 0);
  else if (kind === 'salt') { rr(-26, -24, 52, 52, 12, '#f1f3f5', OUT, 3); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -24); c.lineTo(0, -34); c.lineTo(14, -24); c.stroke(); for (let i = 0; i < 5; i++) ell(-12 + i * 6, 6 + (i % 2) * 6, 3, 3, '#adb5bd'); }
  else if (kind === 'charm') { rr(-18, -32, 36, 64, 4, '#ffe066', OUT, 3); c.strokeStyle = '#e03131'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, 20); c.moveTo(-10, -8); c.lineTo(10, -8); c.moveTo(-10, 6); c.lineTo(10, 6); c.stroke(); }
  else if (kind === 'plank') { c.rotate(-0.4); rr(-36, -12, 72, 24, 5, '#c8875a', OUT, 3); ell(-26, 0, 3, 3, '#495057'); ell(26, 0, 3, 3, '#495057'); }
  else if (kind === 'battery') { icon('battery', 0, 0, 70); }
  else if (kind === 'nightlight') {
    // little mushroom night light with a moon
    ell(0, -10, 34, 26, '#fff3bf', OUT, 3); ell(0, -10, 22, 16, '#ffe066');
    rr(-12, 8, 24, 22, 6, '#ffd8a8', OUT, 3); rr(-26, 28, 52, 10, 5, '#b197fc', OUT, 3);
    c.fillStyle = '#f08c00'; c.beginPath(); c.arc(4, -12, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe066'; c.beginPath(); c.arc(9, -15, 9, 0, Math.PI * 2); c.fill();
  } else if (kind === 'toolbox') {
    c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -14); c.lineTo(-14, -26); c.lineTo(14, -26); c.lineTo(14, -14); c.stroke();
    rr(-36, -16, 72, 46, 8, '#ff6b6b', OUT, 3); rr(-36, -16, 72, 14, 6, '#e03131', OUT, 3);
    rr(-8, -4, 16, 10, 3, '#ced4da', OUT, 2.5);
    c.save(); c.translate(22, -30); c.rotate(0.7); rr(-4, -16, 8, 26, 3, '#adb5bd', OUT, 2.5); rr(-10, -20, 20, 9, 3, '#868e96', OUT, 2.5); c.restore();
  } else if (kind === 'confetti') {
    // party popper cone with confetti bits
    c.beginPath(); c.moveTo(-26, 30); c.lineTo(6, -18); c.lineTo(22, -2); c.closePath();
    c.fillStyle = '#da77f2'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 12); c.lineTo(4, 0); c.moveTo(-4, -4); c.lineTo(10, -10); c.stroke();
    const bits = [[14, -30, '#ffd43b'], [28, -20, '#69db7c'], [30, -36, '#4dabf7'], [4, -38, '#ff6b6b'], [36, -8, '#ffd43b']];
    for (const [bx, by, bc] of bits) { rr(bx - 4, by - 4, 8, 8, 2, bc, OUT, 1.5); }
  } else if (kind === 'globe') {
    rr(-28, 20, 56, 16, 6, '#c8875a', OUT, 3);
    ell(0, -6, 30, 30, 'rgba(208,235,255,.85)', OUT, 3);
    ell(0, 12, 22, 7, '#f8f9fa');
    c.fillStyle = '#fff'; for (const [fx, fy] of [[-12, -16], [8, -22], [14, -4], [-4, -2], [-16, 2]]) { c.beginPath(); c.arc(fx, fy, 2.6, 0, Math.PI * 2); c.fill(); }
    ell(-10, -18, 7, 4, 'rgba(255,255,255,.8)');
  } else if (kind === 'superlight') {
    c.rotate(-0.5);
    rr(-12, -8, 24, 40, 6, '#495057', OUT, 3); rr(-18, -26, 36, 20, 6, '#ffd43b', OUT, 3);
    ell(0, -26, 14, 6, '#fff9db');
    c.rotate(0.5);
    star(22, -26, 12, '#ffe066');
  }
  else drawSupport({ type: kind, lvl: 1 }, 0, 0, t || 0);
  c.restore();
}
