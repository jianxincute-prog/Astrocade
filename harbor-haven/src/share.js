// Share cards: a 720 x 1080 picture for lib.share built from a frame of the 3D view, the game logo and the
// moment's headline. The band at y 940-1041 (x 79-641) is left clear for the share preview's PLAY button.

const W = 720;
const H = 1080;

/** Copy the WebGL canvas into a 2D canvas. Call right after renderer.render(), with no await in between. */
export function grabFrame(glCanvas) {
  const c = document.createElement('canvas');
  c.width = glCanvas.width;
  c.height = glCanvas.height;
  c.getContext('2d').drawImage(glCanvas, 0, 0);
  return c;
}

function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shrink the font until the text fits maxW. */
function fitFont(ctx, text, size, maxW, weight = 900) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    s -= 2;
  } while (ctx.measureText(text).width > maxW && s > 16);
}

function outlinedText(ctx, text, x, y, fill, stroke, lw) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function tag(ctx, text, x, y, bg, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  fitFont(ctx, text, 40, 240);
  const w = ctx.measureText(text).width + 44;
  roundRect(ctx, -w / 2, -34, w, 68, 14);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

function logo(ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "900 92px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  outlinedText(ctx, 'HARBOR', W / 2, 128, '#fff6e0', '#4a2414', 14);
  ctx.font = "900 112px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  outlinedText(ctx, 'HAVEN', W / 2, 232, '#ffc23d', '#4a2414', 16);
  // wooden plank badge
  const bw = 380;
  const bx = (W - bw) / 2;
  const by = 252;
  roundRect(ctx, bx, by, bw, 58, 12);
  const g = ctx.createLinearGradient(0, by, 0, by + 58);
  g.addColorStop(0, '#c98d55');
  g.addColorStop(1, '#9c6334');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#5d3a1e';
  ctx.stroke();
  ctx.fillStyle = '#d8d2c4';
  for (const sx of [bx + 16, bx + bw - 16]) { ctx.beginPath(); ctx.arc(sx, by + 29, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.font = "900 32px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('BOAT RESTORER 3D', W / 2, by + 41);
}

/**
 * Build the share picture.
 * shot: canvas with a frame of the game (or null); split: 0..1 x of a before/after wipe in the shot (or null);
 * headline / sub: the moment's text; labels: { before, after } for the wipe; badge: big emoji or rank text.
 */
export function makeCard({ shot, split = null, headline, sub = '', labels = null, badge = '' }) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  // backdrop: the game frame, or a dusk harbor gradient
  if (shot) cover(ctx, shot, 0, 0, W, H);
  else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2c3e7a'); g.addColorStop(0.5, '#c0567a'); g.addColorStop(0.75, '#ffb36b'); g.addColorStop(1, '#16465f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // shade top (logo) and lower middle (headline) for legibility
  let g = ctx.createLinearGradient(0, 0, 0, 380);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 380);
  g = ctx.createLinearGradient(0, 620, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,.7)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 620, W, H - 620);

  // before / after wipe line and tags
  if (shot && split != null) {
    const dw = shot.width * Math.max(W / shot.width, H / shot.height);
    const x = (W - dw) / 2 + split * dw; // same mapping as cover()
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,.9)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 4, 330, 8, 560);
    ctx.restore();
    if (labels) {
      tag(ctx, labels.before, Math.max(130, Math.min(x - 120, W - 380)), 420, '#d8342c', -0.08);
      tag(ctx, labels.after, Math.min(W - 130, Math.max(x + 120, 380)), 420, '#2fa14a', 0.08);
    }
  }

  logo(ctx);

  // headline block, above the reserved PLAY band (940-1041)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (badge) {
    fitFont(ctx, badge, 96, 600);
    outlinedText(ctx, badge, W / 2, 742, '#ffe27a', '#4a2414', 12);
  }
  fitFont(ctx, headline, 58, 640);
  outlinedText(ctx, headline, W / 2, 828, '#ffffff', '#1d2433', 10);
  if (sub) {
    fitFont(ctx, sub, 36, 620, 800);
    outlinedText(ctx, sub, W / 2, 890, '#ffe9b8', '#1d2433', 8);
  }
  return c;
}
