// Drawing helpers in the warm outlined cartoon style (thick #2b2235 outlines, rounded shapes).
export const OUT = '#2b2235';
export const FONT = '"Trebuchet MS","Segoe UI",Tahoma,Arial,system-ui,sans-serif';

export const G = { ctx: null, rtl: false, glow: true };
export function setCtx(c) { G.ctx = c; }

export function rr(x, y, w, h, r, fill, stroke, lw) {
  const c = G.ctx;
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
}

export function ell(x, y, rx, ry, fill, stroke, lw, rot) {
  const c = G.ctx;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
}

export function lg(x0, y0, x1, y1, stops) {
  const g = G.ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

/* Shared premium-cartoon look for every object, matching the characters: chunky dark outline,
   vertical gradient, a cel-shade band at the bottom, a gloss strip on top and a soft drop shadow. */
export const OLW = 4;
function rpath(x, y, w, h, r) { const c = G.ctx; c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
/** o: { lw, drop, shade (0..1 start of the shade band, 0 = none), gloss (alpha) } */
export function cbox(x, y, w, h, r, top, bot, o) {
  o = o || {};
  const c = G.ctx;
  if (o.drop) { rpath(x + o.drop * 0.5, y + o.drop, w, h, r); c.fillStyle = 'rgba(25,12,40,.24)'; c.fill(); }
  rpath(x, y, w, h, r); c.fillStyle = bot ? lg(0, y, 0, y + h, [top, bot]) : top; c.fill();
  c.save(); rpath(x, y, w, h, r); c.clip();
  if (o.shade !== 0) { c.fillStyle = 'rgba(30,15,50,.16)'; c.fillRect(x, y + h * (o.shade || 0.72), w, h); }
  const ga = o.gloss === undefined ? 0.34 : o.gloss;
  if (ga > 0) { c.fillStyle = `rgba(255,255,255,${ga})`; c.fillRect(x + Math.min(r, w * 0.2) * 0.6, y + 2, w - Math.min(r, w * 0.2) * 1.2, Math.max(2, Math.min(5, h * 0.14))); }
  c.restore();
  rpath(x, y, w, h, r); c.lineJoin = 'round'; c.strokeStyle = OUT; c.lineWidth = o.lw || OLW; c.stroke();
}
/** Cel-shaded ellipse: gradient, crescent shade on the lower right, gloss on the upper left. */
export function cell(x, y, rx, ry, top, bot, o) {
  o = o || {};
  const c = G.ctx;
  if (o.drop) ell(x + o.drop * 0.5, y + o.drop, rx, ry, 'rgba(25,12,40,.24)');
  ell(x, y, rx, ry, bot ? lg(0, y - ry, 0, y + ry, [top, bot]) : top);
  if (o.shade !== 0) {
    c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.clip();
    c.beginPath(); c.ellipse(x, y, rx + 1, ry + 1, 0, 0, Math.PI * 2); c.ellipse(x - rx * 0.16, y - ry * 0.2, rx * 0.96, ry * 0.94, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(30,15,50,.2)'; c.fill('evenodd'); c.restore();
  }
  if (o.gloss !== 0) ell(x - rx * 0.38, y - ry * 0.48, rx * 0.3, ry * 0.16, `rgba(255,255,255,${o.gloss || 0.45})`, null, 0, -0.35);
  ell(x, y, rx, ry, null, OUT, o.lw || OLW);
}

function setFont(size, weight) { G.ctx.font = (weight || 'bold') + ' ' + size + 'px ' + FONT; }

/** Text that shrinks to fit maxW (min 60% of size). */
export function txt(s, x, y, size, color, align, maxW, weight) {
  const c = G.ctx;
  s = String(s);
  let sz = size;
  setFont(sz, weight);
  if (maxW) { while (sz > size * 0.6 && c.measureText(s).width > maxW) { sz -= 1; setFont(sz, weight); } }
  c.direction = G.rtl ? 'rtl' : 'ltr';
  c.textAlign = align || 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color || OUT;
  c.fillText(s, x, y);
  c.direction = 'ltr';
}

/** Bold text with a thick dark outline (HUD style). */
export function otxt(s, x, y, size, color, align, maxW, ow) {
  const c = G.ctx;
  s = String(s);
  let sz = size;
  setFont(sz);
  if (maxW) { while (sz > size * 0.6 && c.measureText(s).width > maxW) { sz -= 1; setFont(sz); } }
  c.direction = G.rtl ? 'rtl' : 'ltr';
  c.textAlign = align || 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = OUT; c.lineWidth = ow || Math.max(4, sz * 0.22);
  c.strokeText(s, x, y);
  c.fillStyle = color || '#fff';
  c.fillText(s, x, y);
  c.direction = 'ltr';
}

/** Chunky 3D button. pressed shifts the face down 4 px. */
export function btn3d(x, y, w, h, col, dark, pressed, disabled) {
  const off = pressed ? 4 : 0;
  if (disabled) { col = '#adb5bd'; dark = '#868e96'; }
  rr(x, y + 6, w, h, 20, dark, OUT, 3);
  rr(x, y + off, w, h - 2, 20, lg(0, y, 0, y + h, [lighten(col), col]), OUT, 3);
  const c = G.ctx;
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.beginPath(); c.roundRect(x + 12, y + off + 6, w - 24, Math.min(14, h * 0.2), 7); c.fill();
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + 40), g = Math.min(255, ((n >> 8) & 255) + 40), b = Math.min(255, (n & 255) + 40);
  return `rgb(${r},${g},${b})`;
}

export function panelBg(x, y, w, h, r, alpha) {
  rr(x, y + 5, w, h, r, 'rgba(20,12,40,.35)');
  rr(x, y, w, h, r, `rgba(43,34,53,${alpha == null ? 0.82 : alpha})`, OUT, 3);
  rr(x + 4, y + 4, w - 8, h - 8, r - 3, null, 'rgba(255,255,255,.14)', 2);
}

export function bar(x, y, w, h, frac, col, back) {
  rr(x, y, w, h, h / 2, back || 'rgba(0,0,0,.45)', OUT, 2);
  if (frac > 0) rr(x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2, col);
}

export function star(x, y, r, fill) {
  const c = G.ctx;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
  c.fillStyle = fill; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
}

/** Vector icons, centered at (x,y), size s. */
export function icon(name, x, y, s, col) {
  const c = G.ctx, h = s / 2;
  c.save(); c.translate(x, y);
  c.lineCap = 'round'; c.lineJoin = 'round';
  switch (name) {
    case 'coin':
      ell(0, 0, h, h, '#f59f00', OUT, 2.5); ell(0, 0, h * 0.68, h * 0.68, '#ffd43b');
      c.fillStyle = '#f59f00'; c.fillRect(-h * 0.12, -h * 0.4, h * 0.24, h * 0.8);
      ell(-h * 0.3, -h * 0.35, h * 0.18, h * 0.1, 'rgba(255,255,255,.7)', null, 0, -0.6);
      break;
    case 'sun':
      c.strokeStyle = '#fab005'; c.lineWidth = s * 0.09;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * h * 0.62, Math.sin(a) * h * 0.62); c.lineTo(Math.cos(a) * h * 0.95, Math.sin(a) * h * 0.95); c.stroke(); }
      ell(0, 0, h * 0.48, h * 0.48, '#ffd43b', OUT, 2.5);
      break;
    case 'moon':
      ell(0, 0, h * 0.8, h * 0.8, '#fff3bf', OUT, 2.5);
      ell(h * 0.35, -h * 0.25, h * 0.62, h * 0.62, col || '#3b2f6b');
      break;
    case 'gear': {
      c.fillStyle = '#dee2e6'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? h * 0.66 : h * 0.86; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill(); c.stroke();
      ell(0, 0, h * 0.28, h * 0.28, '#495057', OUT, 2);
      break;
    }
    case 'pause':
      rr(-h * 0.5, -h * 0.6, h * 0.35, h * 1.2, 4, '#fff', OUT, 2.5);
      rr(h * 0.15, -h * 0.6, h * 0.35, h * 1.2, 4, '#fff', OUT, 2.5);
      break;
    case 'trophy':
      c.fillStyle = '#ffd43b'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-h * 0.6, -h * 0.7); c.lineTo(h * 0.6, -h * 0.7); c.lineTo(h * 0.5, -h * 0.1);
      c.quadraticCurveTo(0, h * 0.35, -h * 0.5, -h * 0.1); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.arc(-h * 0.62, -h * 0.35, h * 0.25, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
      c.beginPath(); c.arc(h * 0.62, -h * 0.35, h * 0.25, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
      rr(-h * 0.14, h * 0.15, h * 0.28, h * 0.35, 2, '#f59f00', OUT, 2);
      rr(-h * 0.5, h * 0.48, h, h * 0.25, 4, '#f59f00', OUT, 2.5);
      break;
    case 'sound':
    case 'mute':
      c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-h * 0.7, -h * 0.25); c.lineTo(-h * 0.35, -h * 0.25); c.lineTo(h * 0.05, -h * 0.65); c.lineTo(h * 0.05, h * 0.65); c.lineTo(-h * 0.35, h * 0.25); c.lineTo(-h * 0.7, h * 0.25); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = name === 'mute' ? '#ff6b6b' : '#fff'; c.lineWidth = s * 0.08;
      if (name === 'mute') { c.beginPath(); c.moveTo(h * 0.3, -h * 0.35); c.lineTo(h * 0.8, h * 0.35); c.moveTo(h * 0.8, -h * 0.35); c.lineTo(h * 0.3, h * 0.35); c.stroke(); }
      else { c.beginPath(); c.arc(h * 0.15, 0, h * 0.4, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(h * 0.15, 0, h * 0.72, -0.8, 0.8); c.stroke(); }
      break;
    case 'globe':
      ell(0, 0, h * 0.8, h * 0.8, '#74c0fc', OUT, 2.5);
      c.strokeStyle = OUT; c.lineWidth = 2;
      ell(0, 0, h * 0.35, h * 0.8, null, OUT, 2);
      c.beginPath(); c.moveTo(-h * 0.8, 0); c.lineTo(h * 0.8, 0); c.moveTo(-h * 0.7, -h * 0.4); c.lineTo(h * 0.7, -h * 0.4); c.moveTo(-h * 0.7, h * 0.4); c.lineTo(h * 0.7, h * 0.4); c.stroke();
      break;
    case 'bag':
      rr(-h * 0.7, -h * 0.35, h * 1.4, h * 1.1, 8, '#e8590c', OUT, 2.5);
      c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(0, -h * 0.35, h * 0.38, Math.PI, 0); c.stroke();
      rr(-h * 0.25, -h * 0.05, h * 0.5, h * 0.3, 4, '#ffd43b', OUT, 2);
      break;
    case 'lock':
      c.strokeStyle = OUT; c.lineWidth = s * 0.12; c.beginPath(); c.arc(0, -h * 0.2, h * 0.38, Math.PI, 0); c.stroke();
      c.strokeStyle = '#ced4da'; c.lineWidth = s * 0.06; c.stroke();
      rr(-h * 0.6, -h * 0.2, h * 1.2, h * 0.9, 6, '#fab005', OUT, 2.5);
      ell(0, h * 0.2, h * 0.12, h * 0.12, OUT);
      break;
    case 'close':
      c.strokeStyle = OUT; c.lineWidth = s * 0.22; c.beginPath(); c.moveTo(-h * 0.5, -h * 0.5); c.lineTo(h * 0.5, h * 0.5); c.moveTo(h * 0.5, -h * 0.5); c.lineTo(-h * 0.5, h * 0.5); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = s * 0.1; c.stroke();
      break;
    case 'battery':
      rr(-h * 0.8, -h * 0.4, h * 1.5, h * 0.8, 5, '#fff', OUT, 2.5);
      rr(h * 0.7, -h * 0.18, h * 0.2, h * 0.36, 2, OUT);
      rr(-h * 0.65, -h * 0.25, h * 1.1, h * 0.5, 3, '#51cf66');
      break;
    case 'heart':
      c.fillStyle = col || '#ff6b6b'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(0, h * 0.7);
      c.bezierCurveTo(-h * 1.1, -h * 0.1, -h * 0.5, -h * 0.9, 0, -h * 0.3);
      c.bezierCurveTo(h * 0.5, -h * 0.9, h * 1.1, -h * 0.1, 0, h * 0.7); c.fill(); c.stroke();
      break;
    case 'ghost':
      c.fillStyle = col || '#e7f5ff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-h * 0.6, h * 0.7); c.lineTo(-h * 0.6, -h * 0.1); c.arc(0, -h * 0.1, h * 0.6, Math.PI, 0); c.lineTo(h * 0.6, h * 0.7);
      c.lineTo(h * 0.3, h * 0.45); c.lineTo(0, h * 0.7); c.lineTo(-h * 0.3, h * 0.45); c.closePath(); c.fill(); c.stroke();
      ell(-h * 0.22, -h * 0.1, h * 0.1, h * 0.15, OUT); ell(h * 0.22, -h * 0.1, h * 0.1, h * 0.15, OUT);
      break;
    case 'arrowDown':
      c.fillStyle = '#ffd43b'; c.strokeStyle = OUT; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-h * 0.35, -h); c.lineTo(h * 0.35, -h); c.lineTo(h * 0.35, 0); c.lineTo(h * 0.75, 0); c.lineTo(0, h); c.lineTo(-h * 0.75, 0); c.lineTo(-h * 0.35, 0); c.closePath(); c.fill(); c.stroke();
      break;
    case 'hand':
      c.fillStyle = '#ffe3c4'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      rr(-h * 0.16, -h, h * 0.32, h * 1.1, h * 0.16, '#ffe3c4', OUT, 2.5);
      rr(-h * 0.55, -h * 0.05, h * 1.1, h * 0.95, h * 0.3, '#ffe3c4', OUT, 2.5);
      break;
    case 'check':
      c.strokeStyle = OUT; c.lineWidth = s * 0.2; c.beginPath(); c.moveTo(-h * 0.55, 0); c.lineTo(-h * 0.1, h * 0.45); c.lineTo(h * 0.6, -h * 0.45); c.stroke();
      c.strokeStyle = '#51cf66'; c.lineWidth = s * 0.1; c.stroke();
      break;
    case 'home':
      c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(0, -h * 0.75); c.lineTo(h * 0.8, 0); c.lineTo(h * 0.55, 0); c.lineTo(h * 0.55, h * 0.7); c.lineTo(-h * 0.55, h * 0.7); c.lineTo(-h * 0.55, 0); c.lineTo(-h * 0.8, 0); c.closePath(); c.fill(); c.stroke();
      break;
    case 'play':
      c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-h * 0.45, -h * 0.65); c.lineTo(h * 0.65, 0); c.lineTo(-h * 0.45, h * 0.65); c.closePath(); c.fill(); c.stroke();
      break;
    case 'wrench':
      c.strokeStyle = OUT; c.lineWidth = s * 0.26; c.beginPath(); c.moveTo(-h * 0.55, h * 0.55); c.lineTo(h * 0.25, -h * 0.25); c.stroke();
      c.strokeStyle = '#adb5bd'; c.lineWidth = s * 0.14; c.stroke();
      ell(h * 0.35, -h * 0.35, h * 0.38, h * 0.38, '#adb5bd', OUT, 2.5); ell(h * 0.5, -h * 0.5, h * 0.16, h * 0.16, '#495057');
      break;
    case 'cards':
      // two fanned collection cards with a star
      c.save(); c.rotate(-0.22); rr(-h * 0.62, -h * 0.72, h * 0.95, h * 1.3, h * 0.14, '#b197fc', OUT, 2.5); c.restore();
      c.save(); c.rotate(0.16); rr(-h * 0.3, -h * 0.68, h * 0.95, h * 1.3, h * 0.14, '#fff8e7', OUT, 2.5);
      star(h * 0.17, -h * 0.03, h * 0.36, '#ffd43b'); c.restore();
      break;
    case 'share':
      // open tray with an arrow leaving it
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-h * 0.7, -h * 0.05); c.lineTo(-h * 0.7, h * 0.75); c.lineTo(h * 0.7, h * 0.75); c.lineTo(h * 0.7, -h * 0.05);
      c.strokeStyle = OUT; c.lineWidth = s * 0.22; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * 0.1; c.stroke();
      c.beginPath(); c.moveTo(0, h * 0.3); c.lineTo(0, -h * 0.75); c.moveTo(-h * 0.4, -h * 0.38); c.lineTo(0, -h * 0.78); c.lineTo(h * 0.4, -h * 0.38);
      c.strokeStyle = OUT; c.lineWidth = s * 0.22; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * 0.1; c.stroke();
      break;
    case 'up':
      c.fillStyle = '#51cf66'; c.strokeStyle = OUT; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(0, -h * 0.8); c.lineTo(h * 0.7, 0); c.lineTo(h * 0.3, 0); c.lineTo(h * 0.3, h * 0.7); c.lineTo(-h * 0.3, h * 0.7); c.lineTo(-h * 0.3, 0); c.lineTo(-h * 0.7, 0); c.closePath(); c.fill(); c.stroke();
      break;
    default: break;
  }
  c.restore();
}
