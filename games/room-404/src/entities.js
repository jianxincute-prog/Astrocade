// Spirits, turrets and support buildings (procedural canvas art).
import { G, OUT, rr, ell, lg, icon, star } from './gfx.js';

const SP_COL = {
  wisp: ['#e3fafc', '#99e9f2'],
  sheet: ['#ffffff', '#dee2e6'],
  bat: ['#d0bfff', '#9775fa'],
  giggler: ['#ffdeeb', '#faa2c1'],
  boss: ['#b197fc', '#7048e8'],
};

export function drawSpirit(s, t) {
  const c = G.ctx;
  const k = s.kind, col = SP_COL[k];
  const r = s.r, wob = Math.sin(t * 5 + s.seed * 7) * 3;
  c.save(); c.translate(s.x, s.y + wob);
  if (s.alpha < 1) c.globalAlpha = Math.max(0, s.alpha);
  // glow
  if (G.glow && G.night) {
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
    rg.addColorStop(0, 'rgba(160,230,255,.35)'); rg.addColorStop(1, 'rgba(160,230,255,0)');
    c.fillStyle = rg; c.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    c.globalCompositeOperation = 'source-over';
  }
  ell(0, r + 10 - wob, r * 0.7, r * 0.2, 'rgba(0,0,0,.18)');
  const fill = s.hit > 0 ? '#ffffff' : lg(0, -r, 0, r, col);
  c.fillStyle = fill; c.strokeStyle = OUT; c.lineWidth = 3;
  if (k === 'bat') {
    const flap = Math.sin(t * 18 + s.seed) * 0.5;
    for (const sd of [-1, 1]) {
      c.save(); c.scale(sd, 1); c.rotate(flap);
      c.beginPath(); c.moveTo(r * 0.4, 0); c.quadraticCurveTo(r * 1.4, -r * 1.1, r * 1.7, -r * 0.1);
      c.quadraticCurveTo(r * 1.3, -r * 0.1, r * 1.2, r * 0.3); c.quadraticCurveTo(r, 0, r * 0.4, r * 0.35); c.closePath();
      c.fillStyle = '#845ef7'; c.fill(); c.stroke(); c.restore();
    }
    c.fillStyle = fill; ell(0, 0, r * 0.75, r * 0.7, fill, OUT, 3);
    c.beginPath(); c.moveTo(-r * 0.5, -r * 0.4); c.lineTo(-r * 0.35, -r * 0.95); c.lineTo(-r * 0.1, -r * 0.55); c.moveTo(r * 0.5, -r * 0.4); c.lineTo(r * 0.35, -r * 0.95); c.lineTo(r * 0.1, -r * 0.55); c.fillStyle = '#9775fa'; c.fill(); c.stroke();
  } else if (k === 'wisp' || k === 'giggler') {
    c.beginPath();
    c.moveTo(0, -r * 1.15);
    c.bezierCurveTo(r * 0.9, -r * 0.5, r, r * 0.4, 0, r * 0.85);
    c.bezierCurveTo(-r, r * 0.4, -r * 0.9, -r * 0.5, 0, -r * 1.15);
    c.fill(); c.stroke();
  } else {
    // sheet / boss: dome with wavy hem
    c.beginPath(); c.moveTo(-r, r * 0.6); c.lineTo(-r, -r * 0.1); c.arc(0, -r * 0.1, r, Math.PI, 0); c.lineTo(r, r * 0.6);
    const waves = k === 'boss' ? 5 : 4;
    for (let i = 0; i < waves; i++) {
      const xa = r - (i + 0.5) * (2 * r / waves), xb = r - (i + 1) * (2 * r / waves);
      c.quadraticCurveTo(xa, r * (0.95 + 0.12 * Math.sin(t * 6 + i)), xb, r * 0.6);
    }
    c.closePath(); c.fill(); c.stroke();
    if (k === 'boss') { // little crown of flames
      for (const dx of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(r * dx - 8, -r * 1.0); c.lineTo(r * dx, -r * 1.35 - Math.sin(t * 8 + dx) * 4); c.lineTo(r * dx + 8, -r * 1.0); c.fillStyle = '#ffd43b'; c.fill(); c.stroke(); }
    }
  }
  // face
  const ey = k === 'bat' ? -r * 0.1 : -r * 0.15, es = k === 'boss' ? 0.22 : 0.2;
  ell(-r * 0.3, ey, r * es, r * (es + 0.06), '#fff', OUT, 2);
  ell(r * 0.3, ey, r * es, r * (es + 0.06), '#fff', OUT, 2);
  ell(-r * 0.27, ey + 2, r * 0.09, r * 0.12, OUT); ell(r * 0.33, ey + 2, r * 0.09, r * 0.12, OUT);
  c.strokeStyle = OUT; c.lineWidth = 2.5;
  if (k === 'giggler') { c.beginPath(); c.arc(0, r * 0.25, r * 0.25, 0, Math.PI); c.fillStyle = '#e64980'; c.fill(); c.stroke(); }
  else if (k === 'boss') { c.beginPath(); c.arc(0, r * 0.38, r * 0.25, Math.PI + 0.3, -0.3); c.stroke(); }
  else { ell(0, r * 0.28, r * 0.1, r * 0.13, OUT); }
  ell(-r * 0.55, r * 0.12, r * 0.12, r * 0.07, 'rgba(255,120,160,.5)'); ell(r * 0.55, r * 0.12, r * 0.12, r * 0.07, 'rgba(255,120,160,.5)');
  if (s.slow > 0) { c.globalAlpha = 0.35; ell(0, 0, r * 1.05, r * 1.05, '#74c0fc'); c.globalAlpha = 1; }
  if (s.stun > 0) { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; star(Math.cos(a) * r * 0.7, -r * 1.1 + Math.sin(a) * 5, 6, '#ffd43b'); } }
  c.restore();
  // health bar (only when damaged)
  if (s.hp < s.maxHp) {
    const w = Math.max(36, r * 1.6);
    rr(s.x - w / 2, s.y - r * 1.4 - 10, w, 8, 4, 'rgba(0,0,0,.5)', OUT, 1.5);
    rr(s.x - w / 2 + 1.5, s.y - r * 1.4 - 8.5, Math.max(3, (w - 3) * (s.hp / s.maxHp)), 5, 2.5, k === 'boss' ? '#ff6b6b' : '#ffd43b');
  }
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
