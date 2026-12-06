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

/** Hollow, angry eye sockets with glowing pupils. brow cuts the inner top corner. */
function spiritEyes(c, ex, ey, w, h, tilt, pal, bodyFill, pupil) {
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * ex, ey); c.rotate(sd * tilt);
    ell(0, 0, w, h, VOID);
    c.beginPath(); c.moveTo(-sd * w * 1.5, -h * 1.6); c.lineTo(sd * w * 1.5, -h * 1.6); c.lineTo(sd * w * 1.5, -h * 0.95); c.lineTo(-sd * w * 1.5, -h * 0.05); c.closePath();
    c.fillStyle = bodyFill; c.fill();
    c.strokeStyle = SOUT; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(sd * w * 1.05, -h * 0.9); c.lineTo(-sd * w * 1.05, -h * 0.2); c.stroke();
    if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, 0, h * 0.2, w * 1.6, pal.glow, 0.55); c.globalCompositeOperation = 'source-over'; }
    ell(-sd * w * 0.1, h * 0.22, w * (pupil || 0.32), w * (pupil || 0.32), pal.eye);
    ell(-sd * w * 0.1, h * 0.22, w * (pupil || 0.32) * 0.45, w * (pupil || 0.32) * 0.45, '#fff');
    c.restore();
  }
}

function tatteredRobe(c, r, top, hemY, ph, fill, n, sway) {
  // dome head + flowing robe with a ragged, animated hem
  const w = r * 0.95;
  c.beginPath();
  c.moveTo(-w, top + r);
  c.bezierCurveTo(-w, top - r * 0.35, w, top - r * 0.35, w, top + r);
  c.bezierCurveTo(w * 1.05 + sway, hemY * 0.45, w * 0.95 + sway, hemY * 0.75, w * 0.9 + sway * 1.4, hemY);
  const span = (w * 0.9 + sway * 1.4) * 2;
  for (let i = 0; i < n; i++) {
    const x0 = w * 0.9 + sway * 1.4 - (i + 0.5) * span / n, x1 = w * 0.9 + sway * 1.4 - (i + 1) * span / n;
    const tip = hemY + r * (i % 2 ? 0.22 : 0.4) + Math.sin(ph * 5 + i * 1.7) * r * 0.09;
    c.lineTo(x0, tip); c.lineTo(x1, hemY - r * 0.06 + Math.sin(ph * 4 + i) * r * 0.05);
  }
  c.bezierCurveTo(-w * 0.95 + sway, hemY * 0.75, -w * 1.05 + sway, hemY * 0.45, -w, top + r);
  c.closePath();
  c.fillStyle = fill; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2.6; c.stroke();
}

function reachingArm(c, x0, y0, len, ph, i, fill) {
  const sw = Math.sin(ph * 3 + i * 1.3) * 6;
  const ex = x0 - len, ey = y0 + 6 + sw;
  c.beginPath();
  c.moveTo(x0, y0 - 6);
  c.quadraticCurveTo((x0 + ex) / 2, y0 - 12 + sw, ex, ey - 3);
  c.lineTo(ex, ey + 3);
  c.quadraticCurveTo((x0 + ex) / 2, y0 + 4 + sw, x0, y0 + 7);
  c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2; c.stroke();
  // three long fingers
  c.lineCap = 'round';
  for (let f = -1; f <= 1; f++) {
    c.beginPath(); c.moveTo(ex, ey); c.quadraticCurveTo(ex - 8, ey + f * 5, ex - 13, ey + f * 7 + 3);
    c.strokeStyle = SOUT; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = fill; c.lineWidth = 2; c.stroke();
  }
}

export function drawSpirit(s, t) {
  const c = G.ctx;
  const k = s.kind, r = s.r, pal = PAL[k] || PAL.wisp;
  const ph = t + s.seed * 10;
  const wob = Math.sin(ph * 2.6) * 3;
  const hit = s.hit > 0;
  const shadowY = k === 'sheet' ? r * 1.75 : k === 'boss' ? r * 1.65 : r + 12;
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
  // rising embers behind
  for (let i = 0; i < 3; i++) {
    const p = (ph * 0.9 + i / 3) % 1;
    ell(Math.sin(ph * 3 + i * 2) * r * 0.4, -r * 1.1 - p * r * 1.1, 3 * (1 - p) + 0.5, 3 * (1 - p) + 0.5, '#99e9f2');
  }
  const body = hit ? '#fff' : vgrad(c, -r * 1.5, r * 0.8, ['#f3fdff', '#66d9e8', '#0b7285']);
  const f1 = Math.sin(ph * 9) * r * 0.12, f2 = Math.sin(ph * 11 + 1) * r * 0.14, f3 = Math.sin(ph * 7 + 2) * r * 0.12;
  c.beginPath();
  c.moveTo(-r * 0.82, r * 0.1);
  c.bezierCurveTo(-r * 0.95, r * 0.9, r * 0.95, r * 0.9, r * 0.82, r * 0.1);
  c.quadraticCurveTo(r * 0.92, -r * 0.5, r * 0.6 + f1, -r * 1.0);
  c.quadraticCurveTo(r * 0.38, -r * 0.6, r * 0.22, -r * 0.66);
  c.quadraticCurveTo(r * 0.18, -r * 1.15, f2, -r * 1.6);
  c.quadraticCurveTo(-r * 0.18, -r * 1.08, -r * 0.27, -r * 0.66);
  c.quadraticCurveTo(-r * 0.42, -r * 0.58, -r * 0.62 + f3, -r * 0.95);
  c.quadraticCurveTo(-r * 0.92, -r * 0.45, -r * 0.82, r * 0.1);
  c.closePath();
  c.fillStyle = body; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2.5; c.stroke();
  if (!hit) { ell(0, r * 0.2, r * 0.5, r * 0.45, 'rgba(255,255,255,.28)'); ell(-r * 0.4, -r * 0.2, r * 0.12, r * 0.3, 'rgba(255,255,255,.35)', null, 0, 0.3); }
  spiritEyes(c, r * 0.32, -r * 0.08, r * 0.19, r * 0.24, 0.25, pal, body);
  // jagged little mouth
  c.beginPath(); c.moveTo(-r * 0.26, r * 0.36);
  for (let i = 0; i <= 6; i++) c.lineTo(-r * 0.26 + i * r * 0.087, r * (i % 2 ? 0.3 : 0.42));
  c.quadraticCurveTo(0, r * 0.62, -r * 0.26, r * 0.36); c.closePath();
  c.fillStyle = VOID; c.fill();
}

function drawShroud(c, r, ph, hit, pal) {
  const fill = hit ? '#fff' : vgrad(c, -r * 1.2, r * 1.9, ['#ffffff', '#dee2e6', 'rgba(120,110,170,.85)']);
  const armFill = hit ? '#fff' : '#ced4da';
  reachingArm(c, -r * 0.55, r * 0.15, r * 0.95, ph, 0, armFill);
  const sway = Math.sin(ph * 1.8) * r * 0.12;
  tatteredRobe(c, r, -r * 1.05, r * 1.35, ph, fill, 7, sway);
  if (!hit) {
    // fabric folds and a couple of torn holes
    c.strokeStyle = 'rgba(70,60,110,.28)'; c.lineWidth = 2;
    for (const fx of [-0.45, 0.1, 0.55]) { c.beginPath(); c.moveTo(r * fx, r * 0.45); c.quadraticCurveTo(r * (fx + 0.1) + sway, r * 0.95, r * fx + sway * 1.2, r * 1.35); c.stroke(); }
    ell(r * 0.5, r * 0.75, r * 0.08, r * 0.14, 'rgba(13,6,24,.6)', null, 0, 0.3);
    ell(-r * 0.3, r * 1.05, r * 0.06, r * 0.1, 'rgba(13,6,24,.55)', null, 0, -0.2);
    ell(r * 0.55, -r * 0.4, r * 0.18, r * 0.5, 'rgba(90,80,140,.16)', null, 0, -0.2);
  }
  reachingArm(c, -r * 0.6, r * 0.5, r * 0.8, ph, 1, armFill);
  spiritEyes(c, r * 0.34, -r * 0.3, r * 0.22, r * 0.3, 0.28, pal, fill, 0.28);
  // wailing mouth
  const m = 0.24 + Math.sin(ph * 3) * 0.05;
  ell(0, r * 0.22, r * 0.14, r * m, VOID);
  ell(0, r * 0.22 + r * m * 0.4, r * 0.08, r * m * 0.4, 'rgba(120,60,90,.6)');
}

function drawShadeBat(c, r, ph, hit, pal) {
  const flap = Math.sin(ph * 16) * 0.5;
  const wingFill = hit ? '#fff' : vgrad(c, -r, r * 0.4, ['#5f3dc4', '#2b1d4e']);
  for (const sd of [-1, 1]) {
    c.save(); c.scale(sd, 1); c.translate(r * 0.3, -r * 0.1); c.rotate(-flap);
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(r * 0.6, -r * 1.0, r * 1.6, -r * 0.6);
    c.quadraticCurveTo(r * 1.35, -r * 0.2, r * 1.15, r * 0.15);
    c.quadraticCurveTo(r * 0.95, -r * 0.08, r * 0.75, r * 0.32);
    c.quadraticCurveTo(r * 0.5, r * 0.08, 0, r * 0.32);
    c.closePath(); c.fillStyle = wingFill; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2.4; c.stroke();
    c.strokeStyle = 'rgba(200,170,255,.45)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(r * 0.05, r * 0.05); c.lineTo(r * 1.6, -r * 0.6); c.moveTo(r * 0.3, -r * 0.1); c.lineTo(r * 1.15, r * 0.15); c.moveTo(r * 0.2, 0); c.lineTo(r * 0.75, r * 0.32); c.stroke();
    ell(r * 1.6, -r * 0.6, 2.2, 2.2, '#d0bfff');
    c.restore();
  }
  const body = hit ? '#fff' : vgrad(c, -r * 0.7, r * 0.7, ['#5a4596', '#1e1535']);
  c.fillStyle = body; c.strokeStyle = SOUT; c.lineWidth = 2.5;
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * r * 0.5, -r * 0.35); c.lineTo(sd * r * 0.42, -r * 1.05); c.lineTo(sd * r * 0.12, -r * 0.55); c.closePath(); c.fill(); c.stroke(); }
  ell(0, 0, r * 0.62, r * 0.66, body, SOUT, 2.5);
  if (!hit) ell(0, r * 0.22, r * 0.36, r * 0.34, 'rgba(160,130,220,.28)');
  spiritEyes(c, r * 0.24, -r * 0.12, r * 0.17, r * 0.19, 0.35, pal, body, 0.4);
  c.fillStyle = '#fff'; c.strokeStyle = SOUT; c.lineWidth = 1.2;
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * r * 0.16, r * 0.24); c.lineTo(sd * r * 0.08, r * 0.46); c.lineTo(sd * r * 0.01, r * 0.24); c.closePath(); c.fill(); c.stroke(); }
}

function drawGrinMask(c, r, ph, hit, pal) {
  c.rotate(Math.sin(ph * 12) * 0.08);
  // shadowy hair tendrils behind the mask
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x0 = -r * 0.8 + i * r * 0.4, sw = Math.sin(ph * 4 + i) * r * 0.3;
    c.beginPath(); c.moveTo(x0, -r * 0.7);
    c.bezierCurveTo(x0 * 1.4, r * 0.3, x0 * 1.2 + sw, r * 0.9, x0 * 0.9 + sw * 1.5, r * 1.5);
    c.strokeStyle = 'rgba(30,16,46,.9)'; c.lineWidth = r * 0.28; c.stroke();
  }
  const face = hit ? '#fff' : vgrad(c, -r * 1.1, r * 1.1, ['#fffafc', '#f6dbe6', '#d9b3c4']);
  ell(0, 0, r * 0.95, r * 1.12, face, SOUT, 2.5);
  if (!hit) {
    ell(-r * 0.35, -r * 0.55, r * 0.25, r * 0.12, 'rgba(255,255,255,.55)', null, 0, -0.4);
    c.strokeStyle = 'rgba(60,30,60,.55)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(r * 0.55, -r * 0.85); c.lineTo(r * 0.38, -r * 0.55); c.lineTo(r * 0.5, -r * 0.35); c.lineTo(r * 0.32, -r * 0.1); c.stroke();
    ell(-r * 0.55, r * 0.15, r * 0.16, r * 0.09, 'rgba(255,120,170,.35)'); ell(r * 0.55, r * 0.15, r * 0.16, r * 0.09, 'rgba(255,120,170,.35)');
  }
  spiritEyes(c, r * 0.34, -r * 0.22, r * 0.2, r * 0.26, -0.15, pal, face, 0.26);
  // wide grin with tiny teeth
  c.beginPath();
  c.moveTo(-r * 0.62, r * 0.22);
  c.quadraticCurveTo(0, r * 1.0, r * 0.62, r * 0.22);
  c.quadraticCurveTo(0, r * 0.52, -r * 0.62, r * 0.22);
  c.closePath(); c.fillStyle = VOID; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#fff8f0';
  for (let i = 0; i < 6; i++) {
    const tx = -r * 0.45 + i * r * 0.18, ty = r * 0.36 + Math.abs(tx / r) * -r * 0.18 + r * 0.06;
    c.beginPath(); c.moveTo(tx - r * 0.07, ty); c.lineTo(tx + r * 0.07, ty); c.lineTo(tx, ty + r * 0.13); c.closePath(); c.fill();
  }
}

function drawWarden(c, r, ph, hit, pal) {
  // orbiting soul lights behind
  for (let i = 0; i < 3; i++) {
    const a = ph * 1.4 + i * 2.09;
    if (Math.sin(a) < 0) { ell(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.35 - r * 0.2, 5, 5, '#d0bfff', SOUT, 1.5); }
  }
  const robe = hit ? '#fff' : vgrad(c, -r * 1.1, r * 1.9, ['#6741d9', '#3b2a7a', 'rgba(25,12,50,.85)']);
  const sway = Math.sin(ph * 1.4) * r * 0.1;
  tatteredRobe(c, r * 1.02, -r * 1.05, r * 1.3, ph, robe, 9, sway);
  // clawed hands
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * r * 0.95, r * 0.35 + Math.sin(ph * 2 + sd) * 4);
    ell(0, 0, r * 0.16, r * 0.13, hit ? '#fff' : '#cfc6e8', SOUT, 2);
    c.lineCap = 'round';
    for (let f = -1; f <= 1; f++) { c.beginPath(); c.moveTo(sd * r * 0.1, f * r * 0.06); c.quadraticCurveTo(sd * r * 0.25, f * r * 0.1, sd * r * 0.3, f * r * 0.12 + r * 0.08); c.strokeStyle = SOUT; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#cfc6e8'; c.lineWidth = 2.5; c.stroke(); }
    c.restore();
  }
  // pointed hood
  const hood = hit ? '#fff' : vgrad(c, -r * 1.5, r * 0.4, ['#7950f2', '#3b2a7a']);
  c.beginPath(); c.moveTo(-r * 0.92, r * 0.25);
  c.bezierCurveTo(-r * 1.0, -r * 0.8, -r * 0.3, -r * 1.35, r * 0.18, -r * 1.55);
  c.bezierCurveTo(r * 0.2, -r * 1.2, r * 1.0, -r * 0.8, r * 0.92, r * 0.25);
  c.quadraticCurveTo(0, r * 0.05, -r * 0.92, r * 0.25);
  c.closePath(); c.fillStyle = hood; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 3; c.stroke();
  // the empty dark inside the hood
  ell(0, -r * 0.3, r * 0.58, r * 0.55, VOID);
  if (!hit) ell(0, -r * 0.62, r * 0.5, r * 0.18, 'rgba(120,90,200,.25)');
  // ghost-fire crown
  for (const dx of [-0.42, 0, 0.42]) {
    const h = r * (dx === 0 ? 0.55 : 0.4) + Math.sin(ph * 9 + dx * 5) * r * 0.08;
    const bx = r * dx + r * 0.05, by = -r * (dx === 0 ? 1.45 : 1.15);
    c.beginPath(); c.moveTo(bx - r * 0.13, by); c.quadraticCurveTo(bx - r * 0.12, by - h * 0.6, bx, by - h); c.quadraticCurveTo(bx + r * 0.12, by - h * 0.6, bx + r * 0.13, by); c.closePath();
    c.fillStyle = hit ? '#fff' : '#b197fc'; c.fill(); c.strokeStyle = SOUT; c.lineWidth = 2; c.stroke();
    ell(bx, by - h * 0.3, r * 0.05, h * 0.22, '#f3f0ff');
  }
  // burning eyes
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * r * 0.24, -r * 0.3); c.rotate(sd * 0.3);
    if (G.glow && G.night) { c.globalCompositeOperation = 'lighter'; glowDot(c, 0, 0, r * 0.35, pal.glow, 0.7); c.globalCompositeOperation = 'source-over'; }
    ell(0, 0, r * 0.14, r * 0.08, pal.eye); ell(0, 0, r * 0.06, r * 0.04, '#fff');
    c.restore();
  }
  // front soul lights
  for (let i = 0; i < 3; i++) {
    const a = ph * 1.4 + i * 2.09;
    if (Math.sin(a) >= 0) {
      const x = Math.cos(a) * r * 1.3, y = Math.sin(a) * r * 0.35 - r * 0.2;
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
