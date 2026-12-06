// lib.share wrapper: paints a 720x1080 share image with the game's own gfx helpers, then hands it to the host.
// Older Astrocade apps have no lib.share, so every caller checks canShare() and hides its button.
import { G } from './gfx.js';

export const SHARE_W = 720, SHARE_H = 1080;
let last = -1e9;

export function canShare() {
  try { return typeof lib !== 'undefined' && !!lib && typeof lib.share === 'function'; } catch (e) { return false; }
}

const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/** Runs paint() against a fresh 720x1080 canvas by swapping G.ctx for the duration. */
export function paintShareImage(paint) {
  const cv = document.createElement('canvas');
  cv.width = SHARE_W; cv.height = SHARE_H;
  const prev = G.ctx, night = G.night;
  G.ctx = cv.getContext('2d');
  try { paint(G.ctx); } finally { G.ctx = prev; G.night = night; }
  return cv;
}

/** Shares a moment. Must be called from a player tap. Returns true when the host was asked. */
export function shareMoment(paint, title, description, text) {
  if (!canShare()) return false;
  const now = performance.now();
  if (now - last < 1500) return false; // ignore double taps while the sheet opens
  last = now;
  try {
    const image = paintShareImage(paint);
    const p = lib.share({ image, title: cut(title, 48), description: cut(description, 120), text: cut(text, 140) });
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return true;
  } catch (e) { return false; }
}
