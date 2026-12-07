// Screens, HUD, panels and overlays. Immediate-mode: every frame registers tap regions in S.hits.
import { S } from './state.js';
import { CFG } from './config.js';
import { t, isRTL } from './i18n.js';
import { G, OUT, FONT, rr, ell, lg, txt, otxt, btn3d, panelBg, bar, icon, star } from './gfx.js';
import {
  W, H, PLAY_TOP, PLAY_BOT, ROOM_R, HALL_L, DEF_GEOM, TURRET_POS, SUPPORT_POS, DESK, BED, BED_SPOT,
  drawBackground, drawDivider, drawDefense, drawSlotEmpty, drawKid, INTERN_POS, drawIntern,
} from './scene.js';
import { drawSpirit, drawTurret, drawSupport, drawTypeIcon, drawHallFog } from './entities.js';
import {
  TURRET_TYPES, SUPPORT_TYPES, DEFENSES, ITEM_TYPES, ITEM_PRICE, ITEM_MAX, TURRET_MAX, SUPPORT_MAX, DEFENSE_MAX,
  TURRET_UNLOCK, SUPPORT_UNLOCK, TURRET_RUN_UNLOCK, turretTypeUnlocked, defenseMaxHp, supportEffect, turretStats,
  INTERN_MAX, INTERN_HIRE, INTERN_UNLOCK_RUNS, internRate, internUpgradeCost, internSlotsOpen,
} from './logic/rules.js';
import { LANGS, LANG_NAMES } from './logic/lang.js';
import { SPIRITS, ITEM_RUN_UNLOCK, itemUnlocked, INSTANT_ITEMS, ITEM_FX } from './logic/rules.js';
import { CARDS, CARD_COUNT, CARD_BY_ID, SKINS, SPIRIT_KINDS, BONUS_PER_TIER, isUnlocked, have, ownedCount, skinUnlocked } from './logic/cards.js';
import { SFX } from './audio.js';
import * as P from './play.js';
import { canShare, shareMoment } from './share.js';

/* ---------------- hit regions ---------------- */
export function hit(id, x, y, w, h, fn) { S.hits.push({ id, x, y, w, h, fn }); }
const MX = (x, w) => (G.rtl ? W - x - (w || 0) : x);
const AL = (a) => (G.rtl ? (a === 'left' ? 'right' : a === 'right' ? 'left' : a) : a);

function button(id, x, y, w, h, label, col, dark, fn, opt) {
  const o = opt || {};
  const pressed = S.pressed === id;
  btn3d(x, y, w, h, col, dark, pressed, o.disabled);
  const off = pressed ? 4 : 0;
  if (o.coin != null) {
    // label + coin cost
    const cy = y + h / 2 + off;
    if (label) {
      otxt(label, x + w / 2, cy - h * 0.18, Math.min(30, h * 0.34), '#fff', 'center', w - 24);
      drawCost(x + w / 2, cy + h * 0.2, o.coin, Math.min(26, h * 0.28));
    } else drawCost(x + w / 2, cy, o.coin, Math.min(32, h * 0.36));
  } else {
    if (o.icon) icon(o.icon, x + (label ? 46 : w / 2), y + h / 2 + off, Math.min(46, h * 0.6));
    if (label) otxt(label, x + w / 2 + (o.icon ? 22 : 0), y + h / 2 + off, o.size || Math.min(40, h * 0.42), '#fff', 'center', w - (o.icon ? 100 : 30));
  }
  hit(id, x, y, w, h + 6, o.disabled && !o.tapDisabled ? null : fn);
}

function drawCost(cx, cy, cost, size) {
  if (cost === 'FREE') { otxt(t('free'), cx, cy, size, '#69db7c'); return; }
  if (cost === 'MAX') { otxt(t('max'), cx, cy, size, '#ffd43b'); return; }
  const s = String(cost);
  G.ctx.font = 'bold ' + size + 'px sans-serif';
  const tw = G.ctx.measureText(s).width;
  icon('coin', cx - tw / 2 - 4, cy, size * 0.95);
  otxt(s, cx + size * 0.5 - 2, cy, size, '#fff', 'center');
}

function iconBtn(id, x, y, name, fn, opt) {
  const o = opt || {};
  const s = o.size || 96, pressed = S.pressed === id;
  rr(x, y + 5, s, s, 22, 'rgba(20,12,40,.4)');
  rr(x, y + (pressed ? 4 : 0), s, s, 22, lg(0, y, 0, y + s, o.cols || ['#8c7ae6', '#5f4bb6']), OUT, 3);
  if (o.flip) { const c = G.ctx; c.save(); c.translate(x + s / 2, 0); c.scale(-1, 1); icon(name, 0, y + s / 2 + (pressed ? 4 : 0), s * 0.52); c.restore(); }
  else icon(name, x + s / 2, y + s / 2 + (pressed ? 4 : 0), s * 0.52);
  if (o.badge) { ell(x + s - 10, y + 10, 14, 14, '#ff6b6b', OUT, 2); otxt(o.badge, x + s - 10, y + 10, 16); }
  hit(id, x, y, s, s, fn);
}

function card(x, y, w, h, title, col) {
  rr(x + 4, y + 10, w, h, 30, 'rgba(10,6,25,.45)');
  rr(x, y, w, h, 30, '#fff8e7', OUT, 4);
  rr(x, y, w, 88, 30, lg(0, y, 0, y + 88, col || ['#9775fa', '#7048e8']), OUT, 4);
  G.ctx.fillStyle = lg(0, y, 0, y + 88, col || ['#9775fa', '#7048e8']); G.ctx.fillRect(x + 2, y + 60, w - 4, 26);
  G.ctx.strokeStyle = OUT; G.ctx.lineWidth = 4; G.ctx.beginPath(); G.ctx.moveTo(x, y + 88); G.ctx.lineTo(x + w, y + 88); G.ctx.stroke();
  if (title) otxt(title, x + w / 2, y + 46, 40, '#fff', 'center', w - 200);
}

function closeBtn(x, y, fn) { iconBtn('close', x, y, 'close', fn, { size: 80, cols: ['#ff8787', '#e03131'] }); }

function blocker(fn) { hit('blocker', 0, 0, W, H, fn || (() => {})); }
function dim(a) { G.ctx.fillStyle = `rgba(20,12,40,${a == null ? 0.6 : a})`; G.ctx.fillRect(0, 0, W, H); }

/* ---------------- loading ---------------- */
export function drawLoading(p, tipKey) {
  const c = G.ctx;
  c.fillStyle = lg(0, 0, 0, H, ['#1c1748', '#3b2f6b', '#5f3dc4']); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) ell((i * 173) % W, (i * 97) % 700, 1.5, 1.5, 'rgba(255,255,255,.7)');
  ell(560, 220, 60, 60, '#fff3bf', OUT, 3); ell(585, 200, 52, 52, '#2f2763');
  // hallway silhouette
  rr(120, 640, 480, 360, 20, '#2b2235', OUT, 4);
  for (let i = 0; i < 4; i++) rr(150 + i * 110, 680, 80, 120, 8, i === 2 ? '#ffd43b' : '#4c3f73', OUT, 3);
  otxt('404', 150 + 2 * 110 + 40, 740, 30, '#2b2235', 'center', 0, 0.1);
  logo(420);
  bar(110, 1060, 500, 40, p, lg(110, 0, 610, 0, ['#ffd43b', '#ff922b']));
  if (tipKey) txt(t(tipKey), W / 2, 1140, 26, '#e5dbff', 'center', 620, '600');
}

function logo(y) {
  const c = G.ctx;
  c.save(); c.translate(W / 2, y); c.rotate(-0.03);
  rr(-230, -86, 460, 150, 26, lg(0, -86, 0, 64, ['#fff3bf', '#ffd43b']), OUT, 6);
  rr(-214, -70, 428, 118, 18, null, 'rgba(43,34,53,.35)', 3);
  ell(-196, -52, 7, 7, '#adb5bd', OUT, 2); ell(196, -52, 7, 7, '#adb5bd', OUT, 2);
  otxt(t('title1'), 0, -10, 84, '#fff', 'center', 400, 12);
  c.restore();
  otxt(t('title2'), W / 2, y + 110, 44, '#ffd43b', 'center', 620, 10);
}

/* ---------------- menu ---------------- */
const menuWisps = [0, 1, 2].map((i) => ({ kind: 'wisp', r: 26, x: 0, y: 0, hp: 1, maxHp: 1, seed: i * 0.37, slow: 0, stun: 0, hit: 0, alpha: 1 }));

export function drawMenu() {
  const c = G.ctx, tt = S.t;
  G.night = true; G.kidSkin = S.save.col.skin;
  drawBackground(1);
  drawDivider(1);
  for (const k of DEFENSES) drawDefense(k, { lvl: 1, hp: defenseMaxHp(k, 1), broken: false, flash: 0, shield: 0 }, tt);
  drawKid(BED_SPOT[0] + 70, BED_SPOT[1] - 120, 'scared', tt, 1);
  menuWisps.forEach((w, i) => {
    const ph = (tt * 0.08 + i / 3) % 1;
    w.x = 470 + i * 70 + Math.sin(tt + i) * 20; w.y = 160 + ph * 760;
    w.alpha = Math.min(1, Math.min(ph, 1 - ph) * 6);
    drawSpirit(w, tt);
  });
  c.fillStyle = lg(0, 0, 0, H, ['rgba(20,12,40,.75)', 'rgba(20,12,40,.25)', 'rgba(20,12,40,.85)']); c.fillRect(0, 0, W, H);
  logo(250);
  if (S.save.bestNights > 0) {
    panelBg(W / 2 - 170, 430, 340, 70, 35);
    icon('trophy', W / 2 - 120, 465, 40);
    otxt(t('best', { n: S.save.bestNights }), W / 2 + 20, 465, 30, '#ffd43b', 'center', 240);
  }
  const hasRun = !!S.save.run;
  if (hasRun) {
    button('continue', 160, 750, 400, 120, t('continue'), '#40c057', '#2b8a3e', () => P.continueRun(), { icon: 'play' });
    otxt(t('night', { n: S.save.run.day }), W / 2, 885, 24, '#d3f9d8');
  }
  button('play', 160, 910, 400, 130, hasRun ? t('newGame') : t('play'), '#ff922b', '#d9480f',
    () => { if (hasRun) S.overlay = { type: 'confirm' }; else P.newRun(); }, { icon: hasRun ? null : 'play', size: 48 });
  const y = 1110, nf = S.save.col.fresh.length;
  iconBtn('lb', MX(90, 96), y, 'trophy', () => openLeaderboard());
  iconBtn('album', MX(238, 96), y, 'cards', () => openAlbum(), { cols: ['#ffd43b', '#f08c00'], badge: nf ? String(Math.min(nf, 99)) : null });
  iconBtn('snd', MX(386, 96), y, S.save.settings.sound ? 'sound' : 'mute', () => window.__toggleSound());
  iconBtn('set', MX(534, 96), y, 'gear', () => { S.overlay = { type: 'settings' }; });
}

export function openLeaderboard() {
  S.overlay = { type: 'leaderboard' };
  S.lb = { loading: true, entries: [], userRank: null, error: false };
  try {
    Promise.resolve(lib.getTopNEntriesFromLeaderboard(10)).then((res) => {
      S.lb = { loading: false, entries: (res && res.entries) || [], userRank: res && res.userRank, error: false };
    }).catch(() => { S.lb = { loading: false, entries: [], error: true }; });
  } catch (e) { S.lb = { loading: false, entries: [], error: true }; }
}

/* ---------------- game ---------------- */
export function drawGame(dt) {
  const r = S.run;
  if (!r) return;
  const c = G.ctx, tt = S.t;
  G.kidSkin = S.save.col.skin;
  G.night = r.nightK > 0.5;
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * 10 * S.shake, (Math.random() - 0.5) * 10 * S.shake);
  drawBackground(r.nightK);
  // lamp flicker in the hallway (max 2 per second, mid/high only)
  if (r.nightK > 0.5 && S.tierCfg.flicker && Math.sin(tt * 3.1) > 0.97) { c.fillStyle = 'rgba(10,5,30,.18)'; c.fillRect(HALL_L, PLAY_TOP, 320, PLAY_BOT - PLAY_TOP); }
  drawHallFog(HALL_L, PLAY_TOP, 694 - HALL_L, PLAY_BOT - PLAY_TOP, tt, Math.max(0, r.nightK * 2 - 1));
  for (const z of r.salt) { c.globalAlpha = Math.min(1, z.t) * 0.55; ell(z.x, z.y, z.r, z.r * 0.6, '#f8f9fa', '#ced4da', 3); c.globalAlpha = 1; }
  drawDivider(r.nightK);
  for (const k of DEFENSES) drawDefense(k, r.defs[k], tt);
  // supports
  r.supports.forEach((sp, i) => {
    const [x, y] = SUPPORT_POS[i];
    if (sp) drawSupport(sp, x, y, tt);
    else if (r.phase === 'day' || r.nightK < 0.5) drawSlotEmpty(x, y, tt, !P.isSupportUnlocked(i), P.isSupportUnlocked(i) && r.day === SUPPORT_UNLOCK[i]);
  });
  // intern desks: locked ones are shown as goals once the tutorial is over
  r.interns.forEach((it, i) => {
    const [x, y] = INTERN_POS[i], open = P.isInternUnlocked(i);
    if (it) drawIntern(it, i, x, y, tt, r.nightK > 0.5);
    else if ((r.phase === 'day' || r.nightK < 0.5) && !r.tut) drawIntern(null, i, x, y, tt, false, !open, open);
  });
  // turrets
  r.turrets.forEach((tu, i) => {
    const [x, y] = TURRET_POS[i];
    if (tu) drawTurret(tu, x, y, tt);
    else if (r.phase === 'day' || r.nightK < 0.5) drawSlotEmpty(x, y, tt, !P.isTurretUnlocked(i), P.isTurretUnlocked(i) && r.day === TURRET_UNLOCK[i]);
  });
  if (r.panel) {
    const pos = r.panel.kind === 'turret' ? TURRET_POS[r.panel.i] : r.panel.kind === 'support' ? SUPPORT_POS[r.panel.i] : r.panel.kind === 'intern' ? INTERN_POS[r.panel.i] : null;
    if (pos) { c.globalAlpha = 0.6 + 0.3 * Math.sin(tt * 8); ell(pos[0], pos[1] + 10, 62, 46, null, '#ffd43b', 6); c.globalAlpha = 1; }
  }
  drawKid(r.kid.x, r.kid.y, r.kid.pose, tt, r.kid.face);
  drawEventPickup(r, tt);
  // courage bar over the bed
  if (r.phase === 'night' || r.phase === 'sunrise' || r.courage < CFG.courageMax) {
    const f = r.courage / CFG.courageMax;
    icon('heart', BED.x + 20, BED.y - 26, 30, f < 0.35 ? '#ff6b6b' : '#ff8787');
    bar(BED.x + 40, BED.y - 38, 150, 22, f, f < 0.35 ? '#ff6b6b' : '#ff8fab');
  }
  // torch beams
  r.turrets.forEach((tu, i) => {
    if (!tu || tu.type !== 'torch' || !tu.beam || !tu.beam.length || r.phase !== 'night') return;
    const [x, y] = TURRET_POS[i];
    for (const s of tu.beam) {
      if (s.dead) continue;
      c.save(); c.globalAlpha = 0.55 + 0.2 * Math.sin(tt * 20);
      c.strokeStyle = '#d0ebff'; c.lineWidth = 10 + tu.lvl; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y - 28); c.lineTo(s.x, s.y); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.restore();
    }
  });
  // spirits sorted by y
  const sp = r.spirits.slice().sort((a, b) => a.y - b.y);
  for (const s of sp) drawSpirit(s, tt);
  for (const p of r.projectiles) { ell(p.x, p.y, 9, 9, '#fff9db', OUT, 2); ell(p.x, p.y, 4, 4, '#fff'); }
  for (const pu of r.pulses) { c.globalAlpha = Math.max(0, pu.t / 0.45); ell(pu.x, pu.y, pu.r, pu.r * 0.75, null, '#c5f6fa', 6); c.globalAlpha = 1; }
  // fairy-light zaps: jagged polylines that fade out
  for (const z of r.zaps) {
    c.save(); c.globalAlpha = Math.min(1, z.t / 0.12); c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k < z.pts.length - 1; k++) {
      const [ax, ay] = z.pts[k], [bx, by] = z.pts[k + 1];
      if (k === 0) c.moveTo(ax, ay);
      for (let q = 1; q <= 4; q++) {
        const f = q / 4, j = q < 4 ? Math.sin(z.seed + k * 7 + q * 3.1 + S.t * 40) * 12 : 0;
        c.lineTo(ax + (bx - ax) * f - (by - ay) / 100 * j, ay + (by - ay) * f + (bx - ax) / 100 * j);
      }
    }
    c.strokeStyle = '#ff922b'; c.lineWidth = 9; c.stroke();
    c.strokeStyle = '#fff3bf'; c.lineWidth = 4; c.stroke();
    c.restore();
    for (let k = 1; k < z.pts.length; k++) ell(z.pts[k][0], z.pts[k][1], 8, 8, '#fff3bf');
  }
  // pillows: shadow on the ground, pillow in the air, puff ring on landing
  for (const pl of r.pillows) {
    if (pl.land != null) {
      const k = 1 - pl.land / 0.35;
      c.globalAlpha = 1 - k; ell(pl.tx, pl.ty, pl.splash * (0.5 + k * 0.6), pl.splash * (0.35 + k * 0.4), 'rgba(255,255,255,.35)', '#fff', 5); c.globalAlpha = 1;
      continue;
    }
    const k = Math.min(1, pl.t / pl.dur);
    ell(pl.sx + (pl.tx - pl.sx) * k, pl.sy + (pl.ty - pl.sy) * k + 6, 22, 9, 'rgba(0,0,0,.25)');
    c.save(); c.translate(pl.x, pl.y); c.rotate(pl.t * 7);
    rr(-24, -15, 48, 30, 12, '#fff', OUT, 3); rr(-16, -8, 32, 16, 7, '#d0ebff');
    c.restore();
  }
  if (r.flashFx) {
    c.save(); c.globalAlpha = r.flashFx.t / 0.18; c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(r.flashFx.x, r.flashFx.y, 4, r.flashFx.x, r.flashFx.y, 70);
    rg.addColorStop(0, 'rgba(255,255,220,.9)'); rg.addColorStop(1, 'rgba(255,255,220,0)');
    c.fillStyle = rg; c.fillRect(r.flashFx.x - 70, r.flashFx.y - 70, 140, 140); c.restore();
  }
  drawNightFx(r, tt);
  // sunrise glow
  if (r.phase === 'sunrise') { c.fillStyle = `rgba(255,200,120,${0.25 * Math.sin(Math.PI * (1 - r.sunriseT / 2))})`; c.fillRect(0, PLAY_TOP, W, PLAY_BOT - PLAY_TOP); }
  drawParticles(dt);
  c.restore();

  drawHUD();
  if (r.phase === 'day' || r.phase === 'dawn') drawDayBar(); else drawNightBar();
  if (r.panel && r.phase === 'day') drawPanel();
  drawFTUE();
  drawTutorial();
  drawFloaters(dt);
  drawToasts(dt);
}

/** Night event overlays and item effects. Steady fades only (no flashing). */
function drawNightFx(r, tt) {
  const c = G.ctx;
  for (const s of r.spirits) {
    if (!s.frozen) continue;
    if (s.stun <= 0 || s.dead) { s.frozen = 0; continue; }
    c.save(); c.globalAlpha = 0.55; ell(s.x, s.y, s.r * 1.15, s.r * 1.15, 'rgba(208,235,255,.55)', '#a5d8ff', 4); c.restore();
    star(s.x + s.r * 0.6, s.y - s.r * 0.7, 7, '#e7f5ff');
  }
  if (r.confettiFx) {
    const k = 1 - r.confettiFx.t / 0.5;
    c.save(); c.globalAlpha = 1 - k; ell(r.confettiFx.x, r.confettiFx.y, ITEM_FX.confetti.radius * (0.4 + 0.6 * k), ITEM_FX.confetti.radius * (0.3 + 0.45 * k), null, '#ffd43b', 8); c.restore();
  }
  if (r.globeFx) { c.save(); c.globalAlpha = r.globeFx * 0.5; c.fillStyle = '#d0ebff'; c.fillRect(HALL_L, PLAY_TOP, W - HALL_L, PLAY_BOT - PLAY_TOP); c.restore(); }
  const ev = r.nev;
  if (!ev || r.phase !== 'night') return;
  const a = Math.min(1, (ev.max - ev.t) * 2, ev.t * 2);
  if (ev.kind === 'blackout') {
    c.save(); c.globalAlpha = 0.42 * a; c.fillStyle = '#0b0820'; c.fillRect(0, PLAY_TOP, W, PLAY_BOT - PLAY_TOP); c.restore();
  } else if (ev.kind === 'fog') {
    c.save(); c.globalAlpha = 0.62 * a;
    c.fillStyle = 'rgba(206,212,232,.75)'; c.fillRect(HALL_L, PLAY_TOP, W - HALL_L, PLAY_BOT - PLAY_TOP);
    for (let i = 0; i < 7; i++) {
      const fy = PLAY_TOP + 60 + i * 125, fx = HALL_L + 160 + Math.sin(tt * 0.6 + i * 1.7) * 90;
      ell(fx, fy, 170, 70, 'rgba(241,243,245,.8)');
    }
    c.restore();
  } else if (ev.kind === 'wind') {
    c.save(); c.globalAlpha = 0.5 * a; c.strokeStyle = '#e7f5ff'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const wy = PLAY_TOP + ((i * 113 + tt * 420) % (PLAY_BOT - PLAY_TOP)), wx = HALL_L + 30 + (i * 71) % 260;
      c.beginPath(); c.moveTo(wx, wy - 40); c.lineTo(wx + 8, wy + 20); c.stroke();
    }
    c.restore();
  }
}

/** Small timer chips stacked at the bottom of the hallway. */
function hallChips(r) {
  const chips = [];
  if (r.omen && r.phase !== 'over') chips.push(['ghost', '+25% x1.5', '#d0bfff', null]);
  if (r.phase === 'night' && r.nev && r.nev.max > 3) chips.push([r.nev.kind === 'blackout' ? 'moon' : 'ghost', t('nevChip_' + r.nev.kind), '#ffa94d', r.nev.t]);
  if (r.phase === 'night' && r.superT > 0) chips.push(['battery', 'x3', '#ffe066', r.superT]);
  chips.forEach(([ic, label, col, tm], i) => {
    const ox = MX(500, 198), oy = 930 - i * 56;
    panelBg(ox, oy, 198, 50, 22, 0.75);
    icon(ic, ox + (G.rtl ? 198 - 30 : 30), oy + 25, 32, col);
    const rtl = G.rtl; G.rtl = false;
    otxt(label + (tm != null ? ' ' + Math.ceil(tm) + 's' : ''), ox + (rtl ? 198 - 112 : 112), oy + 26, 22, col, 'center', 140);
    G.rtl = rtl;
  });
}

/** Pizza box or stray cat on the floor: tap before the ring runs out. */
function drawEventPickup(r, tt) {
  const ev = r.ev;
  if (!ev || r.phase !== 'day' || (ev.kind !== 'pizza' && ev.kind !== 'cat')) return;
  const c = G.ctx, x = ev.x, y = ev.y + Math.sin(tt * 4) * 5, f = Math.max(0, ev.t / ev.max);
  ell(x, ev.y + 40, 46, 14, 'rgba(0,0,0,.22)');
  c.save(); c.globalAlpha = 0.85;
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 8; c.beginPath(); c.arc(x, y, 66, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = f < 0.3 ? '#ff8787' : '#ffd43b'; c.beginPath(); c.arc(x, y, 66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke();
  c.restore();
  if (ev.kind === 'pizza') {
    c.save(); c.translate(x, y); c.rotate(-0.08);
    rr(-44, -10, 88, 40, 8, '#e8a35b', OUT, 4);          // box
    rr(-44, -22, 88, 16, 6, '#f4c27a', OUT, 4);          // lid edge
    c.beginPath(); c.moveTo(-18, -18); c.lineTo(22, -40); c.lineTo(26, -14); c.closePath();
    c.fillStyle = '#ffd43b'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3.5; c.stroke(); // slice
    ell(6, -24, 4, 4, '#e03131'); ell(16, -20, 3.5, 3.5, '#e03131');
    txt('PIZZA', 0, 10, 18, '#7c2d12', 'center', 80, '900');
    c.restore();
  } else {
    drawTypeIcon('cat', x, y, 96, tt);
    c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(tt * 6); icon('heart', x + 40, y - 46, 26, '#ff8fab'); c.restore();
  }
  hit('evPick', x - 66, y - 66, 132, 132, () => P.pickEvent());
}

function drawParticles(dt) {
  const c = G.ctx;
  for (const p of S.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt;
    c.globalAlpha = Math.max(0, p.life / p.max);
    c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  S.particles = S.particles.filter((p) => p.life > 0);
}

function drawFloaters(dt) {
  for (const f of S.floaters) {
    f.t -= dt * 0.9; f.y -= 60 * dt;
    G.ctx.globalAlpha = Math.max(0, Math.min(1, f.t * 2));
    otxt(f.text, f.x, f.y, f.size, f.col);
  }
  G.ctx.globalAlpha = 1;
  S.floaters = S.floaters.filter((f) => f.t > 0);
}

function drawToasts(dt) {
  S.toasts.forEach((to, i) => {
    to.t -= dt;
    const a = Math.min(1, to.t * 2, ((to.d || 1.6) - to.t) * 5);
    G.ctx.globalAlpha = Math.max(0, a);
    const y = 160 + i * 62;
    // width follows the text (long event banners get room instead of a tiny font)
    G.ctx.font = `bold 30px ${FONT}`;
    const tw = Math.min(640, Math.max(460, G.ctx.measureText(to.text).width + 60));
    panelBg(W / 2 - tw / 2, y - 28, tw, 56, 28, 0.75);
    otxt(to.text, W / 2, y, 30, to.col, 'center', tw - 30);
  });
  G.ctx.globalAlpha = 1;
  S.toasts = S.toasts.filter((x) => x.t > 0);
}

function drawHUD() {
  const r = S.run;
  const night = r.phase === 'night' || r.phase === 'sunrise';
  let x = MX(8, 236);
  panelBg(x, 8, 236, 94, 26);
  icon(night ? 'moon' : 'sun', x + (G.rtl ? 236 - 46 : 46), 55, 52, '#3b2f6b');
  otxt(night ? t('night', { n: r.day }) : t('day', { n: r.day }), x + (G.rtl ? 236 - 86 : 86), 56, 34, '#fff', AL('left'), 140);
  x = MX(254, 190);
  panelBg(x, 8, 190, 94, 26);
  icon('coin', x + (G.rtl ? 190 - 40 : 40), 55, 44);
  otxt(String(Math.floor(r.coins)), x + (G.rtl ? 190 - 72 : 72), 56, 36, '#ffd43b', AL('left'), 110);
  x = MX(454, 150);
  panelBg(x, 8, 150, 94, 26);
  if (r.phase === 'day') {
    const s = Math.ceil(r.dayT);
    const low = s <= 10;
    otxt(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), x + 75, 56, 38, low ? '#ff8787' : '#fff', 'center');
  } else {
    icon('ghost', x + (G.rtl ? 150 - 42 : 42), 55, 46);
    otxt(String(P.remainingSpirits()), x + (G.rtl ? 150 - 100 : 100), 56, 36, '#e3fafc', 'center');
  }
  iconBtn('pause', MX(612, 96), 8, 'pause', () => openPause());
  hallChips(r);
}

export function openPause() {
  if (!S.run || S.overlay) return;
  if (S.run.phase === 'over' || S.run.phase === 'dawn') return;
  S.overlay = { type: 'pause' };
}

function drawDayBar() {
  const r = S.run, c = G.ctx;
  rr(-10, PLAY_BOT, W + 20, H - PLAY_BOT + 10, 0, lg(0, PLAY_BOT, 0, H, ['#4c3f73', '#2b2235']), OUT, 4);
  // WORK button with rhythm ring
  const id = 'work', pressed = S.pressed === id, off = pressed ? 4 : 0;
  btn3d(160, 1020, 400, 130, '#ff922b', '#d9480f', pressed, r.phase !== 'day');
  const cx = 360, cy = 1085 + off;
  if (r.working && Math.hypot(r.kid.x - 116, r.kid.y - 300) < 4) {
    const ringR = P.RING_MAX * (1 - r.ringP);
    ell(cx, cy, P.RING_TARGET + 13, P.RING_TARGET + 13, 'rgba(255,255,255,.25)');
    ell(cx, cy, P.RING_TARGET, P.RING_TARGET, 'rgba(255,243,191,.9)', OUT, 3);
    ell(cx, cy, ringR, ringR, null, '#fff', 6); ell(cx, cy, ringR, ringR, null, OUT, 2);
    otxt(t('tap'), cx, cy, 20, '#d9480f', 'center', 40, 4);
    if (r.combo > 1) otxt('x' + r.combo, MX(500), cy, 34, '#fff3bf');
  } else {
    icon('coin', cx - 96, cy, 52);
    otxt(t('work'), cx + 26, cy, 50, '#fff', 'center', 250);
  }
  hit(id, 160, 1020, 400, 136, () => P.workTap());
  if (r.ev && r.ev.kind === 'rush') {
    const bx = MX(470, 110);
    rr(bx, 998, 110, 52, 26, lg(0, 998, 0, 1050, ['#ff6b6b', '#e03131']), OUT, 3.5);
    otxt('x2 ' + Math.ceil(r.ev.t) + 's', bx + 55, 1025, 26, '#fff', 'center', 96);
  }
  if (r.gradeFx) {
    const g = r.gradeFx;
    G.ctx.globalAlpha = Math.min(1, g.t * 2);
    otxt(t(g.g), cx, 1000 - (0.7 - g.t) * 40, 40, g.g === 'perfect' ? '#ffd43b' : g.g === 'miss' ? '#ff8787' : '#fff');
    G.ctx.globalAlpha = 1;
  }
  button('night', 160, 1170, 400, 90, t('startNight'), '#7048e8', '#4c2fb0', () => P.startNight(true), { icon: 'moon', disabled: r.phase !== 'day' });
  iconBtn('shop', MX(590, 110), 1040, 'bag', () => P.openPanel('shop', 0), { size: 110, cols: ['#ffa94d', '#e8590c'], badge: r.items.length ? String(r.items.length) : null });
  // items carried (small) on the left
  for (let i = 0; i < ITEM_MAX; i++) {
    const x = MX(24 + i * 44, 40), y = 1210;
    rr(x, y, 40, 40, 10, 'rgba(0,0,0,.3)', 'rgba(255,255,255,.3)', 2);
    if (r.items[i]) drawTypeIcon(r.items[i], x + 20, y + 20, 34, S.t);
  }
  c.globalAlpha = 1;
}

function drawNightBar() {
  const r = S.run;
  rr(-10, PLAY_BOT, W + 20, H - PLAY_BOT + 10, 0, lg(0, PLAY_BOT, 0, H, ['#2f2763', '#1c1748']), OUT, 4);
  icon('battery', MX(64), 1032, 50);
  bar(MX(100, 520), 1018, 520, 30, r.battery / 100, r.battery < 20 ? '#ff6b6b' : '#ffe066');
  const touch = S.touch;
  for (let i = 0; i < ITEM_MAX; i++) {
    const cx = MX(230 + i * 130) , x = cx - 55, y = 1080;
    const sel = r.selItem === i, it = r.items[i];
    const id = 'item' + i;
    rr(x, y + 5, 110, 110, 22, 'rgba(0,0,0,.35)');
    rr(x, y + (S.pressed === id ? 4 : 0), 110, 110, 22, it ? lg(0, y, 0, y + 110, ['#8c7ae6', '#5f4bb6']) : 'rgba(255,255,255,.08)', sel ? '#ffd43b' : OUT, sel ? 6 : 3);
    if (it) drawTypeIcon(it, cx, y + 55 + (S.pressed === id ? 4 : 0), 70, S.t);
    if (!touch) otxt(String(i + 1), x + 16, y + 18, 20, '#fff');
    if (it) hit(id, x, y, 110, 115, () => selectItem(i));
  }
  if (r.selItem != null) otxt(t('pickSpot'), W / 2, 1238, 28, '#ffd43b', 'center', 600);
  else if (!touch) txt(t('keysNight'), W / 2, 1238, 22, '#b197fc', 'center', 640, '600');
}

export function selectItem(i) {
  const r = S.run;
  if (!r || r.phase !== 'night' || !r.items[i]) return;
  if (INSTANT_ITEMS.includes(r.items[i])) { P.useItem(i, 0, 0); return; }
  r.selItem = r.selItem === i ? null : i;
}

/* ---------------- day panel ---------------- */
const PANEL_Y = 690;

function drawPanel() {
  const r = S.run, pn = r.panel, c = G.ctx;
  c.fillStyle = 'rgba(20,12,40,.25)'; c.fillRect(0, PLAY_TOP, W, PANEL_Y - PLAY_TOP);
  hit('panelOutside', 0, 0, W, PANEL_Y, () => P.closePanel());
  hit('panelBlock', 0, PANEL_Y, W, H - PANEL_Y, () => {});
  rr(-6, PANEL_Y, W + 12, H - PANEL_Y + 20, 34, '#fff8e7', OUT, 4);
  rr(-6, PANEL_Y, W + 12, 84, 34, lg(0, PANEL_Y, 0, PANEL_Y + 84, ['#9775fa', '#7048e8']), OUT, 4);
  c.fillStyle = '#7048e8'; c.fillRect(0, PANEL_Y + 50, W, 32);
  c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(0, PANEL_Y + 84); c.lineTo(W, PANEL_Y + 84); c.stroke();
  closeBtn(MX(626, 80), PANEL_Y + 2, () => P.closePanel());
  // coins reminder in the panel header
  icon('coin', MX(40), PANEL_Y + 42, 36);
  otxt(String(Math.floor(r.coins)), MX(66), PANEL_Y + 43, 30, '#ffd43b', AL('left'));
  const title = (s) => otxt(s, W / 2, PANEL_Y + 43, 36, '#fff', 'center', 380);

  if (pn.kind === 'turret') {
    const tu = r.turrets[pn.i];
    if (!tu) {
      title(t('buildTurret'));
      TURRET_TYPES.forEach((ty, j) => {
        const free = r.freeBuild && pn.i === 0;
        const open = turretTypeUnlocked(ty, S.save.runs);
        const desc = open ? t('td_' + ty) : t('lockedRuns', { n: TURRET_RUN_UNLOCK[ty], have: S.save.runs });
        row(j, ty, t('t_' + ty), desc, free ? 'FREE' : CFG.turretBuildCost, () => P.buildTurret(pn.i, ty), !open || (!free && r.coins < CFG.turretBuildCost), ROW_H, !open);
      });
    } else {
      title(t('t_' + tu.type));
      const cost = tu.lvl >= TURRET_MAX ? 'MAX' : P.turretUpgradeCost(tu.lvl);
      detail(tu.type, tu.lvl, TURRET_MAX, t('td_' + tu.type), turretLine(tu), cost,
        () => P.upgradeTurret(pn.i), Math.floor(tu.spent * 0.5), () => P.sellTurret(pn.i));
    }
  } else if (pn.kind === 'support') {
    const sp = r.supports[pn.i];
    if (!sp) {
      title(t('buildSupport'));
      const avail = SUPPORT_TYPES.filter((ty) => !r.supports.some((x) => x && x.type === ty));
      avail.forEach((ty, j) => row(j, ty, t('s_' + ty), supportDesc(ty, 1), CFG.supportBuildCost, () => P.buildSupport(pn.i, ty), r.coins < CFG.supportBuildCost, ROW_H));
    } else {
      title(t('s_' + sp.type));
      const cost = sp.lvl >= SUPPORT_MAX ? 'MAX' : P.supportUpgradeCost(sp.lvl);
      const next = sp.lvl < SUPPORT_MAX ? '  →  ' + supportDesc(sp.type, sp.lvl + 1) : '';
      detail(sp.type, sp.lvl, SUPPORT_MAX, supportDesc(sp.type, sp.lvl), next ? t('nextLv') + next : '', cost,
        () => P.upgradeSupport(pn.i), Math.floor(sp.spent * 0.5), () => P.sellSupport(pn.i));
    }
  } else if (pn.kind === 'intern') {
    const it = r.interns[pn.i];
    if (!it) {
      title(t('intern'));
      row(0, 'intern' + pn.i, t('intern'), t('internDesc', { v: internRate(1) }), INTERN_HIRE, () => P.hireIntern(pn.i), r.coins < INTERN_HIRE);
      txt(t('internHint'), W / 2, PANEL_Y + 300, 24, '#6c5f8f', 'center', 640, '600');
    } else {
      title(t('intern'));
      const cost = it.lvl >= INTERN_MAX ? 'MAX' : internUpgradeCost(it.lvl);
      const next = it.lvl < INTERN_MAX ? t('nextLv') + '  →  ' + t('internDesc', { v: internRate(it.lvl + 1) }) : '';
      detail('intern' + pn.i, it.lvl, INTERN_MAX, t('internDesc', { v: internRate(it.lvl) }), next, cost, () => P.upgradeIntern(pn.i), 0, null);
    }
  } else if (pn.kind === 'def') {
    drawDefPanel(pn.key, title);
  } else if (pn.kind === 'shop') {
    // two pages: the four basics, then the five run-unlocked items
    const page = pn.page || 0, pages = [ITEM_TYPES.slice(0, 4), ITEM_TYPES.slice(4)];
    otxt(t('shop') + '  ' + r.items.length + '/' + ITEM_MAX, MX(300), PANEL_Y + 43, 34, '#fff', 'center', 260);
    const fresh = pages[1].some((k) => itemUnlocked(k, S.save.runs));
    iconBtn('shopPage', MX(452, 80), PANEL_Y + 2, 'play', () => { pn.page = page ? 0 : 1; }, { size: 80, flip: page === 1 ? !G.rtl : G.rtl, cols: ['#ffd43b', '#f08c00'], badge: page === 0 && fresh ? '+' : null });
    otxt((page + 1) + '/2', MX(572), PANEL_Y + 43, 28, '#fff', 'center', 60);
    pages[page].forEach((ty, j) => {
      const open = itemUnlocked(ty, S.save.runs);
      const desc = open ? t('id_' + ty) : t('lockedRuns', { n: ITEM_RUN_UNLOCK[ty], have: Math.min(S.save.runs, ITEM_RUN_UNLOCK[ty]) });
      row(j, ty, t('i_' + ty), desc, ITEM_PRICE[ty], () => P.buyItem(ty), r.coins < ITEM_PRICE[ty] || r.items.length >= ITEM_MAX, ROW_H, !open);
    });
  }
}

function turretLine(tu) {
  const st = turretStats(tu.type, tu.lvl, CFG, 1);
  const lv = t('level', { n: tu.lvl }) + ' / ' + TURRET_MAX;
  if (tu.type === 'torch') return lv + '   ⚡ ' + st.dps.toFixed(1) + '/s';
  if (tu.type === 'fairy') return lv + '   ⚡ ' + st.damage.toFixed(1) + ' ×' + (st.chains + 1);
  return lv + '   ⚡ ' + st.damage.toFixed(1);
}

function supportDesc(type, lvl) {
  const v = supportEffect(type, lvl);
  const val = type === 'lamp' || type === 'circle' ? (Math.round(v * 10) / 10) : Math.round(v * 100);
  return t('sd_' + type, { v: val });
}

const ROW_H = 88; // five compact rows fit between the panel header and the screen bottom
function row(j, kind, name, desc, cost, fn, disabled, hgt, locked) {
  const h = hgt || 118, y = PANEL_Y + 104 + j * (h + 8);
  const id = 'row' + j;
  rr(24, y, W - 48, h, 22, j % 2 ? '#f3ecff' : '#fff', OUT, 3);
  const ix = MX(90);
  ell(ix, y + h / 2, h * 0.42, h * 0.42, '#e5dbff', OUT, 2.5);
  if (kind.startsWith('intern')) { const c = G.ctx; c.save(); c.translate(ix, y + h / 2 + 4); c.scale(0.62, 0.62); drawIntern({ lvl: 1 }, Number(kind.slice(6)), 0, -10, S.t, false); c.restore(); }
  else drawTypeIcon(kind, ix, y + h / 2 + 2, h * 0.62, S.t);
  if (locked) { ell(ix, y + h / 2, h * 0.42, h * 0.42, 'rgba(43,34,53,.45)'); icon('lock', ix, y + h / 2, h * 0.42); }
  const tx = MX(160);
  txt(name, tx, y + h * 0.34, 30, OUT, AL('left'), 300);
  txt(desc, tx, y + h * 0.7, 22, locked ? '#c2255c' : '#6c5f8f', AL('left'), 310, '600');
  if (locked) {
    button(id, MX(490, 190), y + h / 2 - 38, 190, 70, '', '#adb5bd', '#868e96', fn, { icon: 'lock', disabled: true, tapDisabled: true });
    return;
  }
  button(id, MX(490, 190), y + h / 2 - 38, 190, 70, '', disabled ? '#adb5bd' : '#40c057', disabled ? '#868e96' : '#2b8a3e', fn, { coin: cost, disabled, tapDisabled: true });
}

function detail(kind, lvl, max, desc, line2, cost, upFn, refund, sellFn) {
  const y0 = PANEL_Y + 110, c = G.ctx;
  const ix = MX(140);
  ell(ix, y0 + 100, 100, 100, '#e5dbff', OUT, 3);
  c.save(); c.translate(ix, y0 + 110); c.scale(1.5, 1.5);
  if (TURRET_TYPES.includes(kind)) drawTurret({ type: kind, lvl, kick: 0 }, 0, 0, S.t);
  else if (kind.startsWith('intern')) drawIntern({ lvl }, Number(kind.slice(6)), 0, -10, S.t, false);
  else drawSupport({ type: kind, lvl }, 0, 0, S.t);
  c.restore();
  const tx = MX(270);
  // level pips
  for (let i = 0; i < max; i++) {
    const px = G.rtl ? tx - 18 - i * 38 : tx + 18 + i * 38;
    star(px, y0 + 30, 15, i < lvl ? '#ffd43b' : '#dee2e6');
  }
  txt(desc, tx, y0 + 90, 28, OUT, AL('left'), 400);
  if (line2) txt(line2, tx, y0 + 136, 24, '#6c5f8f', AL('left'), 420, '600');
  const dis = cost !== 'MAX' && S.run.coins < cost;
  const upW = sellFn ? 420 : 640;
  button('up', MX(40, upW), y0 + 250, upW, 120, t('upgrade'), cost === 'MAX' ? '#adb5bd' : dis ? '#adb5bd' : '#40c057', dis || cost === 'MAX' ? '#868e96' : '#2b8a3e', upFn, { coin: cost, disabled: cost === 'MAX' || dis, tapDisabled: cost !== 'MAX' });
  if (sellFn) button('sell', MX(490, 190), y0 + 250, 190, 120, t('sell'), '#ff8787', '#c92a2a', sellFn, { coin: refund });
}

function drawDefPanel(k, title) {
  const r = S.run, d = r.defs[k];
  title(t('d_' + k));
  const y0 = PANEL_Y + 110;
  const max = defenseMaxHp(k, d.lvl);
  for (let i = 0; i < DEFENSE_MAX; i++) star(MX(60 + i * 44), y0 + 24, 16, i < d.lvl ? '#ffd43b' : '#dee2e6');
  bar(40, y0 + 64, 640, 40, d.hp / max, d.hp / max > 0.6 ? '#51cf66' : d.hp / max > 0.3 ? '#fcc419' : '#ff6b6b');
  otxt(Math.ceil(d.hp) + ' / ' + max, W / 2, y0 + 84, 26, '#fff');
  const upCost = d.lvl >= DEFENSE_MAX ? 'MAX' : P.defenseUpgradeCost(d.lvl);
  const upDis = upCost !== 'MAX' && r.coins < upCost;
  const nextTxt = d.lvl < DEFENSE_MAX ? t('upgrade') + '  +' + (defenseMaxHp(k, d.lvl + 1) - max) + ' HP' : t('upgrade');
  button('dup', MX(40, 310), y0 + 140, 310, 120, nextTxt, upDis || upCost === 'MAX' ? '#adb5bd' : '#40c057', upDis || upCost === 'MAX' ? '#868e96' : '#2b8a3e', () => P.upgradeDefense(k), { coin: upCost, disabled: upDis || upCost === 'MAX', tapDisabled: upCost !== 'MAX' });
  const rc = P.repairDefenseCost(k);
  button('drep', MX(370, 310), y0 + 140, 310, 120, t('repair'), rc <= 0 ? '#adb5bd' : '#339af0', rc <= 0 ? '#868e96' : '#1864ab', () => P.repairDefense(k), { coin: rc <= 0 ? 0 : rc, disabled: rc <= 0, tapDisabled: rc > 0 });
  const ra = P.repairAllCost();
  button('drepall', 40, y0 + 290, 640, 110, t('repairAll'), ra <= 0 ? '#adb5bd' : '#339af0', ra <= 0 ? '#868e96' : '#1864ab', () => P.repairAll(), { coin: ra, disabled: ra <= 0, tapDisabled: ra > 0, icon: 'wrench' });
}

/* ---------------- FTUE hints ---------------- */
function arrowAt(x, y) { icon('arrowDown', x, y - 40 - Math.abs(Math.sin(S.t * 5)) * 18, 56); }

function drawFTUE() {
  const r = S.run;
  if (!r || !r.ftue || S.overlay) return;
  if (r.tut) return; // day 1 is guided by the spotlight tutorial below
  if (r.phase === 'day' && r.day === 2 && !r.panel && !r.supports[0]) {
    arrowAt(SUPPORT_POS[0][0], SUPPORT_POS[0][1] - 30);
  } else if (r.phase === 'day' && r.day === 3 && !r.panel && r.workHits < 1) {
    arrowAt(360, 1020);
  }
}

/* ---------------- spotlight tutorial (day 1 and night 1) ---------------- */
function tutHole(step) {
  const r = S.run;
  const pad = (x, y, w, h, p, rad) => ({ x: x - p, y: y - p, w: w + 2 * p, h: h + 2 * p, r: rad });
  switch (step) {
    case 'work': case 'ring': return pad(160, 1020, 400, 136, 12, 34);
    case 'turret': return pad(TURRET_POS[0][0] - 60, TURRET_POS[0][1] - 66, 120, 124, 10, 60);
    case 'build': return pad(MX(490, 190), PANEL_Y + 104 + ROW_H / 2 - 38, 190, 76, 10, 26);
    case 'night': return pad(160, 1170, 400, 90, 10, 30);
    case 'flash': { const s = P.tutSpirit(); if (!s) return null; const rad = s.r + 46; return { x: s.x - rad, y: s.y - rad, w: rad * 2, h: rad * 2, r: rad }; }
    case 'repair': { const g = DEF_GEOM.window; return pad(ROOM_R - 40, g.y0 - 26, HALL_L + 90 - (ROOM_R - 40), g.y1 - g.y0 + 36, 6, 24); }
    default: return null;
  }
}

function drawTutorial() {
  const r = S.run;
  if (!r || !r.tut || S.overlay) return;
  const step = P.tutStep();
  const h = tutHole(step);
  const c = G.ctx, tt = S.t;
  if (h) {
    // dim everything except the hole, then light the hole's edge
    c.save();
    c.beginPath(); c.rect(-20, -20, W + 40, H + 40); c.roundRect(h.x, h.y, h.w, h.h, h.r);
    c.fillStyle = 'rgba(8,4,24,.66)'; c.fill('evenodd');
    const pulse = 0.5 + 0.5 * Math.sin(tt * 5);
    c.beginPath(); c.roundRect(h.x - 4, h.y - 4, h.w + 8, h.h + 8, h.r + 4);
    c.shadowColor = '#ffe066'; c.shadowBlur = 18 + 14 * pulse;
    c.strokeStyle = `rgba(255,230,102,${0.65 + 0.35 * pulse})`; c.lineWidth = 6; c.stroke();
    c.restore();
    // block taps outside the hole
    hit('blockerTa', 0, 0, W, Math.max(0, h.y), () => {});
    hit('blockerTb', 0, h.y + h.h, W, H - h.y - h.h, () => {});
    hit('blockerTc', 0, h.y, Math.max(0, h.x), h.h, () => {});
    hit('blockerTd', h.x + h.w, h.y, W - h.x - h.w, h.h, () => {});
    // pointing hand
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2, b = Math.abs(Math.sin(tt * 6)) * 16;
    icon('hand', cx + h.w * 0.22, cy + h.h * 0.32 + b, 64);
    // speech bubble above or below the hole
    const key = { work: 'tutWork', ring: 'tutRing', turret: 'tutTurret', build: 'tutBuild', night: 'tutNight', flash: 'tutFlash', repair: 'tutRepair' }[step];
    const bw = 560, bh = 112, bx = (W - bw) / 2;
    const below = cy < 560;
    const by = below ? Math.min(h.y + h.h + 28, PLAY_BOT - bh) : Math.max(PLAY_TOP + 70, h.y - bh - 28);
    rr(bx + 4, by + 6, bw, bh, 26, 'rgba(0,0,0,.3)');
    rr(bx, by, bw, bh, 26, '#fff8e7', '#ffd43b', 5);
    wrapCentered(t(key), W / 2, by + bh / 2, bw - 60, 30, OUT, 36);
  }
  // skip
  const sw = 150, sx = MX(20, sw), sy = PLAY_TOP + 12;
  button('tutSkip', sx, sy, sw, 56, t('skip'), '#868e96', '#495057', () => P.skipTutorial(), { size: 24 });
}

/* ---------------- overlays ---------------- */
export function drawOverlay() {
  const o = S.overlay;
  if (!o) return;
  if (o.type === 'settings') drawSettings();
  else if (o.type === 'lang') drawLang();
  else if (o.type === 'leaderboard') drawLeaderboard();
  else if (o.type === 'pause') drawPause();
  else if (o.type === 'dawn') drawDawn(o);
  else if (o.type === 'over') drawOver(o);
  else if (o.type === 'confirm') drawConfirm();
  else if (o.type === 'album') drawAlbum(o);
  else if (o.type === 'cardView') drawCardView(o);
}

function back() {
  const o = S.overlay;
  S.overlay = o && o.back ? o.back : null;
}

function toggle(id, x, y, on, fn) {
  const w = 150, h = 72;
  rr(x, y + 4, w, h, h / 2, 'rgba(0,0,0,.25)');
  rr(x, y, w, h, h / 2, on ? '#51cf66' : '#ced4da', OUT, 3);
  const kx = on ? x + w - h / 2 : x + h / 2;
  ell(kx, y + h / 2, h / 2 - 6, h / 2 - 6, '#fff', OUT, 3);
  otxt(on ? t('on') : t('off'), on ? x + 50 : x + w - 50, y + h / 2, 22, '#fff');
  hit(id, x, y - 10, w, h + 20, fn);
}

function drawSettings() {
  dim(); blocker(() => back());
  const x = 50, y = 210, w = 620, h = 860;
  hit('setCard', x, y, w, h, () => {});
  card(x, y, w, h, t('settings'));
  closeBtn(MX(x + w - 94, 80), y + 4, () => back());
  const s = S.save.settings;
  const rowY = [y + 130, y + 240, y + 350];
  const labels = [['sound', s.sound, () => window.__toggleSound()], ['vibration', s.haptics, () => { s.haptics = !s.haptics; window.__persist(); }], ['tips', s.tips, () => { s.tips = !s.tips; if (S.run && !s.tips) S.run.ftue = false; window.__persist(); }]];
  labels.forEach(([k, on, fn], i) => {
    txt(t(k), MX(x + 40), rowY[i] + 36, 32, OUT, AL('left'), 300);
    toggle('tg' + k, MX(x + w - 190, 150), rowY[i], on, fn);
  });
  txt(t('quality'), MX(x + 40), y + 490, 32, OUT, AL('left'), 400);
  ['auto', 'low', 'med', 'high'].forEach((q, i) => {
    const bx = MX(x + 30 + i * 142, 134), on = s.quality === q;
    button('q' + q, bx, y + 530, 134, 76, t('q_' + q), on ? '#7048e8' : '#adb5bd', on ? '#4c2fb0' : '#868e96', () => window.__setQuality(q), { size: 28 });
  });
  if (s.quality === 'auto') txt('→ ' + t('q_' + S.autoTier), MX(x + 40), y + 640, 22, '#6c5f8f', AL('left'), 400, '600');
  // language: globe icon only here
  txt(t('language'), MX(x + 40), y + 740, 32, OUT, AL('left'), 300);
  iconBtn('globe', MX(x + w - 136, 96), y + 692, 'globe', () => { S.overlay = { type: 'lang', back: S.overlay }; }, { cols: ['#74c0fc', '#1c7ed6'] });
  txt(LANG_NAMES[S.lang], MX(x + w - 156), y + 740, 26, '#6c5f8f', AL('right'), 200, '600');
}

function drawLang() {
  dim(0.4); blocker(() => back());
  const x = 110, y = 280, w = 500, h = 700;
  hit('langCard', x, y, w, h, () => {});
  card(x, y, w, h, '', ['#74c0fc', '#1c7ed6']);
  icon('globe', W / 2, y + 46, 60);
  closeBtn(MX(x + w - 94, 80), y + 4, () => back());
  LANGS.forEach((l, i) => {
    const ry = y + 110 + i * 112, on = S.lang === l;
    const id = 'lang' + l;
    rr(x + 30, ry + (S.pressed === id ? 3 : 0), w - 60, 96, 24, on ? '#d0ebff' : '#fff', on ? '#1c7ed6' : OUT, on ? 5 : 3);
    G.ctx.direction = l === 'ar' ? 'rtl' : 'ltr';
    txt(LANG_NAMES[l], x + w / 2, ry + 48, 36, OUT, 'center', 300);
    if (on) icon('check', MX(x + w - 80), ry + 48, 40);
    hit(id, x + 30, ry, w - 60, 96, () => window.__setLang(l));
  });
}

/* ---------------- sharing (lib.share) ---------------- */
// Share images are 720x1080; the host draws its PLAY button over y 940-1041, so art stays above 920.
function paintShare(kind, o) {
  return (c) => {
    const tt = S.t;
    G.night = true;
    c.fillStyle = lg(0, 0, 0, 1080, ['#3b2f7a', '#1c1748', '#0f0b26']); c.fillRect(0, 0, 720, 1080);
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173) % 720, sy = (i * 97) % 900;
      c.globalAlpha = 0.25 + (i % 5) * 0.12; star(sx, sy, 2 + (i % 3), '#fff9db'); c.globalAlpha = 1;
    }
    // game title
    c.save(); c.translate(360, 92); c.rotate(-0.03); otxt(t('title1'), 0, 0, 64, '#fff', 'center', 600, 10); c.restore();
    otxt(t('title2'), 360, 160, 34, '#ffd43b', 'center', 620, 8);
    // hero art
    const glow = c.createRadialGradient(360, 480, 20, 360, 480, 300);
    glow.addColorStop(0, 'rgba(255,212,59,.35)'); glow.addColorStop(1, 'rgba(255,212,59,0)');
    c.fillStyle = glow; c.fillRect(0, 180, 720, 600);
    if (kind === 'card') {
      const cd = CARD_BY_ID[o.id];
      if (cd) drawCardTile(cd, 220, 210, 280, 280 * 468 / 340, tt);
    } else if (kind === 'rank') {
      c.save(); c.translate(360, 470); c.scale(1, 1); icon('trophy', 0, 0, 300); c.restore();
      otxt('#' + o.rank, 360, 470, 96, '#fff', 'center', 300, 12);
    } else if (kind === 'boss') {
      const bk = o.bossKind || 'boss';
      const list = bk === 'both' ? [['boss', 220], ['bride', 500]] : [[bk, 360]];
      for (const [k, bx] of list) {
        c.save(); c.translate(bx, 470); c.scale(list.length > 1 ? 1.9 : 2.4, list.length > 1 ? 1.9 : 2.4);
        drawSpirit({ kind: k, x: 0, y: 0, r: SPIRITS[k].r, seed: 0.3, alpha: 1, hit: 0, slow: 0, stun: 1, ward: 0 }, tt);
        c.restore();
      }
      c.save(); c.translate(360, 640); c.rotate(-0.12);
      rr(-220, -46, 440, 92, 20, '#40c057', OUT, 5); otxt(t('banishedStamp'), 0, 2, 50, '#fff', 'center', 400, 8);
      c.restore();
    } else {
      // the kid holding the line with two turrets
      c.save(); c.translate(360, 560); c.scale(2.6, 2.6); drawKid(0, 0, 'idle', tt, 1); c.restore();
      for (const [ty, tx] of [['lantern', 130], [o.turret || 'fairy', 590]]) {
        c.save(); c.translate(tx, 620); c.scale(1.7, 1.7); drawTurret({ type: ty, lvl: 6, kick: 0 }, 0, 0, tt); c.restore();
      }
      drawSpirit({ kind: 'wisp', x: 120, y: 330, r: 26, seed: 0.1, alpha: 1, hit: 0, slow: 0, stun: 0, ward: 0 }, tt);
      drawSpirit({ kind: 'sheet', x: 600, y: 300, r: 32, seed: 0.6, alpha: 1, hit: 0, slow: 0, stun: 0, ward: 0 }, tt);
    }
    // headline + detail line
    rr(40, 760, 640, 150, 30, 'rgba(255,248,231,.96)', OUT, 4);
    otxt(o.head, 360, 812, 40, '#ff922b', 'center', 600, 8);
    txt(o.sub || '', 360, 868, 30, '#6c5f8f', 'center', 600, '700');
  };
}

function shareNow(kind, o) {
  const ok = shareMoment(paintShare(kind, o), o.head, t('shareDesc'), o.head + ' ' + t('shareInvite'));
  if (ok) SFX.share();
}

function shareBtn(id, x, y, kind, o, size) {
  if (!canShare()) return;
  iconBtn(id, x, y, 'share', () => shareNow(kind, typeof o === 'function' ? o() : o), { size: size || 96, cols: ['#69db7c', '#2f9e44'] });
}

function drawLeaderboard() {
  dim(); blocker(() => back());
  const x = 50, y = 170, w = 620, h = 960;
  hit('lbCard', x, y, w, h, () => {});
  card(x, y, w, h, t('leaderboard'), ['#ffd43b', '#f59f00']);
  closeBtn(MX(x + w - 94, 80), y + 4, () => back());
  const lb = S.lb || { loading: true };
  if (lb.loading) { txt('…', W / 2, y + 400, 60, OUT); return; }
  if (lb.error) { txt(t('lbError'), W / 2, y + 400, 30, '#6c5f8f', 'center', 520); return; }
  if (!lb.entries.length) { txt(t('lbEmpty'), W / 2, y + 400, 30, '#6c5f8f', 'center', 520); return; }
  lb.entries.slice(0, 10).forEach((e, i) => {
    const ry = y + 110 + i * 76;
    rr(x + 24, ry, w - 48, 66, 18, i % 2 ? '#f3ecff' : '#fff', OUT, 2);
    const medal = i === 0 ? '#ffd43b' : i === 1 ? '#dee2e6' : i === 2 ? '#e8590c' : '#b197fc';
    ell(MX(x + 64), ry + 33, 22, 22, medal, OUT, 2.5);
    otxt(String(i + 1), MX(x + 64), ry + 34, 22, '#fff');
    txt(String(e.username || '?').slice(0, 16), MX(x + 100), ry + 33, 26, OUT, AL('left'), 280);
    txt(t('night', { n: Math.floor((e.score || 0) / 1000) }), MX(x + w - 44), ry + 33, 26, '#7048e8', AL('right'), 200);
  });
  if (lb.userRank) {
    otxt(t('lbYou', { n: lb.userRank }), W / 2, y + h - 50, 30, '#ffd43b');
    shareBtn('lbShare', MX(x + 14, 80), y + 4, 'rank', () => ({ rank: lb.userRank, head: t('shareRank', { n: lb.userRank }), sub: t('best', { n: S.save.bestNights }) }), 80);
  }
}

function drawPause() {
  dim(); blocker(() => {});
  const x = 110, y = 380, w = 500, h = 520;
  card(x, y, w, h, t('paused'));
  button('resume', x + 50, y + 140, w - 100, 130, t('resume'), '#40c057', '#2b8a3e', () => { S.overlay = null; }, { icon: 'play' });
  iconBtn('psnd', x + 30, y + 330, S.save.settings.sound ? 'sound' : 'mute', () => window.__toggleSound());
  iconBtn('palbum', x + 148, y + 330, 'cards', () => openAlbum(S.overlay), { cols: ['#ffd43b', '#f08c00'] });
  iconBtn('pset', x + 266, y + 330, 'gear', () => { S.overlay = { type: 'settings', back: S.overlay }; });
  iconBtn('phome', x + 384, y + 330, 'home', () => P.abandonToMenu(), { cols: ['#ff8787', '#e03131'] });
}

function drawDawn(o) {
  dim(0.45); blocker(() => {});
  const nc = o.cards && o.cards.length ? 1 : 0;
  const lbH = o.score != null ? 56 : 0;
  const x = 80, y = 300 - nc * 130 - lbH / 2, w = 560, h = 640 + nc * 250 + lbH;
  card(x, y, w, h, '', ['#ffd43b', '#ff922b']);
  icon('sun', W / 2, y + 44, 80);
  const bride = o.bossKind === 'bride', both = o.bossKind === 'both';
  otxt(o.boss ? t(both ? 'unluckyDown' : bride ? 'brideDown' : 'bossDown') : t('dawnTitle'), W / 2, y + 150, 40, both ? '#e03131' : '#ff922b', 'center', w - 60);
  if (o.boss) shareBtn('dawnShare', MX(x + w - 100, 80), y + 4, 'boss', () => ({ bossKind: o.bossKind, head: t(both ? 'shareUnlucky' : bride ? 'shareBride' : 'shareBoss', { n: o.night }), sub: t('shareBanished', { n: o.banished }) }), 80);
  const rows = [['moon', t('dawnSurvived', { n: o.night }), ''], ['ghost', t('dawnBanished'), String(o.banished)], ['coin', t('dawnCoins'), '+' + o.coins]];
  rows.forEach(([ic, label, val], i) => {
    const ry = y + 220 + i * 92;
    rr(x + 30, ry, w - 60, 78, 20, i % 2 ? '#fff3bf' : '#fff', OUT, 2.5);
    icon(ic, MX(x + 76), ry + 39, 44, '#fff3bf');
    txt(label, MX(x + 116), ry + 39, 28, OUT, AL('left'), val ? 290 : 380);
    if (val) otxt(val, MX(x + w - 60), ry + 40, 32, '#ffd43b', AL('right'));
  });
  if (lbH) drawDawnScore(o, x, y + 500, w);
  if (nc) { rr(x + 30, y + 500 + lbH, w - 60, 232, 22, 'rgba(112,72,232,.9)', OUT, 3); drawNewCardsStrip(o.cards, W / 2, y + 528 + lbH, o); }
  button('dawnGo', x + 60, y + h - 150, w - 120, 120, t('next'), '#40c057', '#2b8a3e', () => P.continueAfterDawn(), { icon: 'sun' });
}

// sunrise leaderboard line: score so far, then whether it was saved and the player's rank
function drawDawnScore(o, x, y, w) {
  let label;
  if (o.lb === 'ok') label = o.rank ? t('lbSavedRank', { s: o.score, n: o.rank }) : t('lbSaved', { s: o.score });
  else if (o.lb === 'saving') label = t('lbSaving', { s: o.score });
  else if (o.lb === 'fail') label = t('lbScore', { s: o.score });
  else label = t('lbKeep', { s: o.score, n: S.save.best });
  star(MX(x + 64), y + 22, 16, '#ffd43b');
  txt(label, MX(x + 92), y + 22, 24, o.lb === 'ok' ? '#2b8a3e' : '#6c5f8f', AL('left'), w - 130, '600');
}

function drawOver(o) {
  dim(0.55); blocker(() => {});
  const slots = internSlotsOpen(S.save.runs);
  const ni = o.internNew || slots < INTERN_UNLOCK_RUNS.length ? 44 : 0;
  const tn = o.turretNew && o.turretNew.length ? o.turretNew : null;
  const inew = o.itemNew && o.itemNew.length ? o.itemNew : null;
  const nextT = [...Object.values(TURRET_RUN_UNLOCK), ...Object.values(ITEM_RUN_UNLOCK)].filter((n) => n > S.save.runs).sort((a, b) => a - b)[0];
  const nt = (tn || inew || nextT ? 44 : 0) + (tn && inew ? 40 : 0);
  const nc = (o.cards && o.cards.length ? 44 : 0) + ni + nt;
  const x = 70, y = 220 - nc / 2, w = 580, h = (o.canRetry ? 880 : 760) + nc;
  card(x, y, w, h, '', ['#ff8787', '#e03131']);
  icon('ghost', W / 2, y + 44, 70);
  otxt(t('overTitle'), W / 2, y + 150, 40, '#e03131', 'center', w - 60);
  const rows = [['moon', t('overNights'), String(o.nights)], ['star', t('overScore'), String(o.score)]];
  rows.forEach(([ic, label, val], i) => {
    const ry = y + 210 + i * 92;
    rr(x + 30, ry, w - 60, 78, 20, i % 2 ? '#ffe3e3' : '#fff', OUT, 2.5);
    if (ic === 'star') star(MX(x + 76), ry + 39, 22, '#ffd43b'); else icon(ic, MX(x + 76), ry + 39, 44, '#fff');
    txt(label, MX(x + 116), ry + 39, 28, OUT, AL('left'), 280);
    otxt(val, MX(x + w - 60), ry + 40, 34, '#ffd43b', AL('right'));
  });
  if (o.newBest) otxt(t('newBest'), W / 2, y + 420, 36, '#ffd43b');
  else otxt(t('best', { n: S.save.bestNights }), W / 2, y + 420, 28, '#ffd43b');
  if (o.rank) txt(t('lbYou', { n: o.rank }), W / 2, y + 462, 26, '#6c5f8f', 'center', 400, '600');
  if (o.cards && o.cards.length) { icon('cards', W / 2 - 150, y + 500, 34); txt(t('newCards', { n: o.cards.length }), W / 2 + 20, y + 500, 28, '#7048e8', 'center', 300); }
  if (nt) {
    const ty = y + 500 + nc - ni - nt;
    let ly = ty;
    if (tn) { otxt(t('turretNew', { name: tn.map((k) => t('t_' + k)).join(', ') }), W / 2, ly, 28, '#e8590c', 'center', w - 80); ly += 40; }
    if (inew) otxt(t('itemNew', { name: inew.map((k) => t('i_' + k)).join(', ') }), W / 2, ly, 28, '#2b8a3e', 'center', w - 80);
    if (!tn && !inew) txt(t('unlockProgress', { have: S.save.runs, n: nextT }), W / 2, ty, 24, '#6c5f8f', 'center', w - 80, '600');
  }
  if (ni) {
    const iy = y + 500 + nc - ni;
    if (o.internNew) otxt(t('internNew'), W / 2, iy, 28, '#2b8a3e', 'center', w - 80);
    else { const need = INTERN_UNLOCK_RUNS[slots]; txt(t('internProgress', { have: S.save.runs, n: need }), W / 2, iy, 24, '#6c5f8f', 'center', w - 80, '600'); }
  }
  let by = y + 500 + nc;
  if (o.canRetry) {
    button('retry', x + 50, by, w - 100, 110, t('retryDawn'), '#7048e8', '#4c2fb0', () => P.retryFromDawn(), { icon: 'sun' });
    by += 130;
  }
  button('again', x + 50, by, w - 100, 120, t('playAgain'), '#ff922b', '#d9480f', () => P.newRun(), { icon: 'play' });
  iconBtn('ohome', MX(x + 50, 96), by + 140, 'home', () => P.abandonToMenu(), { cols: ['#adb5bd', '#868e96'] });
  shareBtn('oshare', W / 2 - 48, by + 140, o.newBest ? 'best' : 'run', () => ({
    head: t(o.newBest ? 'shareBest' : 'shareRun', { n: o.nights }), sub: t('shareScore', { n: o.score }), turret: tn ? tn[0] : 'fairy',
  }));
  iconBtn('olb', MX(x + w - 146, 96), by + 140, 'trophy', () => { const back = S.overlay; openLeaderboard(); S.overlay.back = back; });
}

function drawConfirm() {
  dim(); blocker(() => { S.overlay = null; });
  const x = 90, y = 430, w = 540, h = 420;
  hit('cfCard', x, y, w, h, () => {});
  card(x, y, w, h, t('newGame'), ['#ff8787', '#e03131']);
  txt(t('confirmNew'), W / 2, y + 170, 30, OUT, 'center', w - 60, '600');
  button('cfNo', MX(x + 40, 210), y + 260, 210, 110, t('no'), '#adb5bd', '#868e96', () => { S.overlay = null; });
  button('cfYes', MX(x + w - 250, 210), y + 260, 210, 110, t('yes'), '#ff922b', '#d9480f', () => { S.overlay = null; P.newRun(); });
}

/* ---------------- edit-mode preview ---------------- */
export function drawEditPreview() {
  const tt = S.t;
  G.night = false;
  drawBackground(0);
  drawDivider(0);
  for (const k of DEFENSES) drawDefense(k, { lvl: 1, hp: defenseMaxHp(k, 1), broken: false, flash: 0, shield: 0 }, tt);
  TURRET_TYPES.slice(0, 3).forEach((ty, i) => drawTurret({ type: ty, lvl: 1 + i * 4, kick: 0 }, TURRET_POS[i][0], TURRET_POS[i][1], tt));
  ['fridge', 'cat', 'lamp'].forEach((ty, i) => drawSupport({ type: ty, lvl: 1 + i }, SUPPORT_POS[i][0], SUPPORT_POS[i][1], tt));
  drawKid(116, 300, 'work', tt, 0);
  rr(-10, PLAY_BOT, W + 20, H - PLAY_BOT + 10, 0, lg(0, PLAY_BOT, 0, H, ['#4c3f73', '#2b2235']), OUT, 4);
  btn3d(160, 1020, 400, 130, '#ff922b', '#d9480f', false);
  otxt(t('work'), 360, 1085, 50, '#fff');
  btn3d(160, 1170, 400, 90, '#7048e8', '#4c2fb0', false);
  otxt(t('startNight'), 380, 1215, 36, '#fff');
  panelBg(MX(8, 236), 8, 236, 94, 26);
  icon('sun', 54, 55, 52); otxt(t('day', { n: 1 }), 94, 56, 34, '#fff', 'left');
}

export { DESK };

/* ---------------- card album ---------------- */
const TIER_FRAME = { 1: ['#ffc078', '#c2410c'], 2: ['#ffffff', '#868e96'], 3: ['#fff3bf', '#e67700'] };
const GROUP_BG = { spirit: ['#4a3a7a', '#1a1330'], turret: ['#fff4e0', '#e0a96d'], support: ['#e6fcf5', '#96dbb4'] };
const ART_LVL = { turret: [1, 5, 10], support: [1, 3, 5] };
const ART_K = { spirit: 0, turret: 0.86, support: 0.86 };
const cardSpirit = { kind: 'wisp', r: 26, x: 0, y: 0, hp: 1, maxHp: 1, seed: 0.3, slow: 0, stun: 0, hit: 0, alpha: 1 };
const subjName = (cd) => t((cd.group === 'spirit' ? 'n_' : cd.group === 'turret' ? 't_' : 's_') + cd.subject);

function wrapLines(s, maxW, size) {
  const c = G.ctx;
  c.font = '600 ' + size + 'px ' + FONT;
  const words = String(s).split(' '), lines = [];
  let cur = '';
  for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (c.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst; }
  if (cur) lines.push(cur);
  return lines;
}
function wrapCentered(s, cx, cy, maxW, size, col, lh) {
  let lines = wrapLines(s, maxW, size);
  if (lines.length > 2) { size = Math.round(size * 0.85); lh = Math.round(lh * 0.85); lines = wrapLines(s, maxW, size); }
  lines.forEach((l, i) => txt(l, cx, cy + (i - (lines.length - 1) / 2) * lh, size, col, 'center', maxW, '700'));
}

function wrapText(s, cx, y, maxW, size, col, lh) {
  const c = G.ctx;
  c.font = '600 ' + size + 'px ' + FONT;
  const words = String(s).split(' '), lines = [];
  let cur = '';
  for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (c.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst; }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => txt(l, cx, y + i * lh, size, col, 'center', maxW, '600'));
}

function cardArt(cd, cx, cy, s, tt) {
  const c = G.ctx, keep = G.night;
  G.night = true;
  c.save(); c.translate(cx, cy);
  if (cd.group === 'spirit') {
    const r = SPIRITS[cd.subject].r;
    c.scale(s * 30 / r, s * 30 / r); c.translate(0, -r * 0.1);
    cardSpirit.kind = cd.subject; cardSpirit.r = r; cardSpirit.seed = cd.tier * 0.21;
    drawSpirit(cardSpirit, tt);
  } else {
    c.scale(s * ART_K[cd.group], s * ART_K[cd.group]); c.translate(0, -6);
    if (cd.group === 'turret') drawTurret({ type: cd.subject, lvl: ART_LVL.turret[cd.tier - 1], kick: 0 }, 0, 0, tt);
    else drawSupport({ type: cd.subject, lvl: ART_LVL.support[cd.tier - 1] }, 0, 0, tt);
  }
  c.restore();
  G.night = keep;
}

/** One collection card. Base size 138x190; s scales everything (detail view). */
function drawCardTile(cd, x, y, w, h, tt) {
  const c = G.ctx, col = S.save.col, own = isUnlocked(col, cd), s = w / 138;
  rr(x + 4 * s, y + 7 * s, w, h, 16 * s, 'rgba(10,6,25,.4)');
  let fr;
  if (!own) fr = lg(0, y, 0, y + h, ['#adb5bd', '#5c5f66']);
  else if (cd.tier === 4) {
    fr = c.createLinearGradient(x, y, x + w, y + h);
    for (let i = 0; i <= 4; i++) fr.addColorStop(i / 4, `hsl(${(tt * 70 + i * 75) % 360},90%,72%)`);
  } else fr = lg(0, y, 0, y + h, TIER_FRAME[cd.tier]);
  rr(x, y, w, h, 16 * s, fr, OUT, 3.5 * s);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 14 * s, y + 4 * s, w - 28 * s, 3 * s);
  const ix = x + 9 * s, iy = y + 9 * s, iw = w - 18 * s, ih = h * 0.6;
  rr(ix, iy, iw, ih, 10 * s, own ? lg(0, iy, 0, iy + ih, GROUP_BG[cd.group]) : '#2b2235', OUT, 2.5 * s);
  c.save(); c.beginPath(); c.roundRect(ix, iy, iw, ih, 10 * s); c.clip();
  if (own && cd.group === 'spirit') {
    const g = c.createRadialGradient(ix + iw / 2, iy + ih / 2, 2, ix + iw / 2, iy + ih / 2, iw * 0.6);
    g.addColorStop(0, 'rgba(177,151,252,.45)'); g.addColorStop(1, 'rgba(177,151,252,0)'); c.fillStyle = g; c.fillRect(ix, iy, iw, ih);
  }
  cardArt(cd, ix + iw / 2, iy + ih * 0.5, s, tt);
  if (!own) {
    c.fillStyle = 'rgba(30,22,48,.9)'; c.fillRect(ix, iy, iw, ih);
    otxt('?', ix + iw / 2, iy + ih / 2, 56 * s, '#868e96', 'center', 0, 4 * s);
  } else if (cd.tier >= 3) {
    // a light sweep across Gold and Holo cards
    const p = ((tt * 0.45 + cd.subject.length * 0.13) % 1.8) - 0.4;
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath();
    c.moveTo(ix + iw * p, iy); c.lineTo(ix + iw * (p + 0.22), iy); c.lineTo(ix + iw * (p - 0.18), iy + ih); c.lineTo(ix + iw * (p - 0.4), iy + ih); c.closePath(); c.fill();
  }
  c.restore();
  const ny = iy + ih + 7 * s;
  rr(ix, ny, iw, 30 * s, 8 * s, own ? '#fff8e7' : '#dee2e6', OUT, 2 * s);
  txt(own ? subjName(cd) : '???', x + w / 2, ny + 15.5 * s, 16 * s, OUT, 'center', iw - 10 * s);
  const py = (ny + 30 * s + y + h) / 2;
  if (own) {
    if (cd.tier === 4) star(x + w / 2, py, 12 * s, '#fff');
    else for (let i = 0; i < cd.tier; i++) star(x + w / 2 + (i - (cd.tier - 1) / 2) * 24 * s, py, 9 * s, '#ffd43b');
  } else {
    const hv = Math.min(have(col, cd), cd.need);
    bar(x + 14 * s, py - 7 * s, w - 28 * s, 14 * s, hv / cd.need, '#b197fc');
  }
  if (col.fresh.includes(cd.id)) {
    rr(x + w - 52 * s, y - 8 * s, 58 * s, 26 * s, 13 * s, '#ff6b6b', OUT, 2.5 * s);
    otxt(t('new'), x + w - 23 * s, y + 5 * s, 15 * s, '#fff', 'center', 52 * s, 3 * s);
  }
}

const SPIRIT_ORDER = (c) => (SPIRIT_KINDS.indexOf(c.subject) * 10 + c.tier);
function albumList(group) {
  const list = CARDS.filter((c) => c.group === group);
  return group === 'spirit' ? list.slice().sort((a, b) => SPIRIT_ORDER(a) - SPIRIT_ORDER(b)) : list;
}

export function openAlbum(back) { S.overlay = { type: 'album', tab: 'spirit', back: back || null }; }
function closeAlbum(o) { S.save.col.fresh = []; window.__persist(); S.overlay = o.back || null; }

function drawAlbum(o) {
  dim(); blocker(() => closeAlbum(o));
  const x = 24, y = 92, w = 672, h = 1120, col = S.save.col;
  hit('alCard', x, y, w, h, () => {});
  card(x, y, w, h, t('album'), ['#b197fc', '#7048e8']);
  icon('cards', MX(x + 60), y + 46, 54);
  closeBtn(MX(x + w - 94, 80), y + 4, () => closeAlbum(o));
  const owned = ownedCount(col);
  bar(x + 40, y + 108, w - 80, 24, owned / CARD_COUNT, '#ffd43b');
  txt(t('cardsOwned', { n: owned, m: CARD_COUNT }), W / 2, y + 152, 24, '#6c5f8f', 'center', 500, '600');
  const tabs = [['spirit', 'tabSpirits'], ['turret', 'tabTurrets'], ['support', 'tabHelpers'], ['skin', 'tabSkins']];
  const tw = (w - 60 - 3 * 10) / 4;
  tabs.forEach(([k, key], i) => {
    const bx = MX(x + 30 + i * (tw + 10), tw), on = o.tab === k;
    const fresh = k !== 'skin' && CARDS.some((c) => c.group === k && col.fresh.includes(c.id));
    button('tab' + k, bx, y + 180, tw, 70, t(key), on ? '#7048e8' : '#adb5bd', on ? '#4c2fb0' : '#868e96', () => { o.tab = k; }, { size: 24 });
    if (fresh) ell(bx + tw - 8, y + 184, 10, 10, '#ff6b6b', OUT, 2);
  });
  const gy = y + 278;
  if (o.tab === 'skin') { drawSkins(x, gy, w); return; }
  const cw = 138, ch = 190, gap = 14, gx0 = x + (w - (4 * cw + 3 * gap)) / 2;
  const list = albumList(o.tab), pages = Math.max(1, Math.ceil(list.length / ALBUM_PAGE));
  o.page = Math.min(pages - 1, Math.max(0, (o.pages && o.pages[o.tab]) || 0));
  list.slice(o.page * ALBUM_PAGE, (o.page + 1) * ALBUM_PAGE).forEach((cd, i) => {
    const cx = MX(gx0 + (i % 4) * (cw + gap), cw), cy = gy + Math.floor(i / 4) * (ch + gap);
    drawCardTile(cd, cx, cy, cw, ch, S.t);
    hit('cd' + cd.id, cx, cy, cw, ch, () => { S.overlay = { type: 'cardView', id: cd.id, back: o }; });
  });
  if (pages > 1) {
    // page arrows + dots (arrows swap sides in RTL so "next" always points forward)
    const py = y + h - 120, setPage = (p) => { o.pages = o.pages || {}; o.pages[o.tab] = (p + pages) % pages; };
    const prev = () => setPage(o.page - 1), next = () => setPage(o.page + 1);
    iconBtn('alPrev', x + 40, py, 'play', G.rtl ? next : prev, { size: 90, flip: true });
    iconBtn('alNext', x + w - 130, py, 'play', G.rtl ? prev : next, { size: 90 });
    for (let i = 0; i < pages; i++) {
      const fresh = list.slice(i * ALBUM_PAGE, (i + 1) * ALBUM_PAGE).some((cd) => col.fresh.includes(cd.id));
      const dx = W / 2 + (G.rtl ? -1 : 1) * (i - (pages - 1) / 2) * 44;
      ell(dx, py + 45, i === o.page ? 14 : 10, i === o.page ? 14 : 10, i === o.page ? '#7048e8' : '#d0bfff', OUT, 2.5);
      if (fresh && i !== o.page) ell(dx + 10, py + 33, 6, 6, '#ff6b6b', OUT, 1.5);
      hit('alDot' + i, dx - 22, py, 44, 90, () => setPage(i));
    }
  }
}
const ALBUM_PAGE = 12;

function drawSkins(x, y, w) {
  const c = G.ctx, col = S.save.col;
  const tw = 296, th = 396, gap = 20;
  SKINS.forEach((sk, i) => {
    const gx = MX(x + (w - 2 * tw - gap) / 2 + (i % 2) * (tw + gap), tw), gy = y + Math.floor(i / 2) * (th + gap);
    const open = skinUnlocked(col, sk.id), on = col.skin === sk.id;
    rr(gx + 4, gy + 8, tw, th, 24, 'rgba(10,6,25,.3)');
    rr(gx, gy, tw, th, 24, open ? lg(0, gy, 0, gy + th, ['#fff8e7', '#e5dbff']) : lg(0, gy, 0, gy + th, ['#ced4da', '#868e96']), on ? '#f59f00' : OUT, on ? 6 : 3.5);
    ell(gx + tw / 2, gy + 276, 64, 14, 'rgba(25,12,40,.18)');
    c.save(); c.beginPath(); c.rect(gx + 6, gy + 6, tw - 12, th - 12); c.clip(); c.translate(gx + tw / 2, gy + 190); c.scale(2.3, 2.3);
    const keep = G.kidSkin; G.kidSkin = sk.id; drawKid(0, 0, 'idle', S.t + i, 1); G.kidSkin = keep;
    c.restore();
    if (!open) {
      rr(gx + 3, gy + 3, tw - 6, th - 6, 22, 'rgba(43,34,53,.55)');
      icon('lock', gx + tw / 2, gy + 150, 70);
    }
    txt(t('skin_' + sk.id), gx + tw / 2, gy + th - 84, 30, OUT, 'center', tw - 30);
    if (on) { icon('check', gx + tw / 2 - 70, gy + th - 46, 30); txt(t('equipped'), gx + tw / 2 + 14, gy + th - 46, 24, '#2b8a3e', 'center', 170, '600'); }
    else if (open) txt(t('equip'), gx + tw / 2, gy + th - 46, 26, '#7048e8', 'center', tw - 40);
    else txt(t('skinNeed', { n: sk.need }), gx + tw / 2, gy + th - 46, 22, '#fff3bf', 'center', tw - 30, '600');
    hit('skin' + sk.id, gx, gy, tw, th, open ? () => { col.skin = sk.id; window.__persist(); } : null);
  });
}

function drawCardView(o) {
  dim(0.78); blocker(() => back());
  const cd = CARD_BY_ID[o.id], col = S.save.col;
  if (!cd) { back(); return; }
  const own = isUnlocked(col, cd);
  col.fresh = col.fresh.filter((id) => id !== cd.id);
  const w = 340, h = 468, x = (W - w) / 2, y = 120;
  drawCardTile(cd, x, y, w, h, S.t);
  const py = y + h + 36;
  rr(54, py + 6, 612, 330, 28, 'rgba(10,6,25,.4)');
  rr(50, py, 620, 330, 28, '#fff8e7', OUT, 4);
  txt(own ? P.cardName(cd.id) : '??? · ' + t('tier' + cd.tier), W / 2, py + 48, 34, OUT, 'center', 560);
  wrapText(own ? t('lore_' + cd.subject) : '…', W / 2, py + 112, 540, 25, '#6c5f8f', 34);
  let line, colr;
  if (own) {
    colr = '#2b8a3e';
    line = cd.tier === 4 ? t(cd.subject === 'bride' ? 'holoBride' : 'holoDesc') : t(cd.group === 'spirit' ? 'bonusSpirit' : 'bonusBuild', { v: Math.round(BONUS_PER_TIER * 100) });
  } else {
    colr = '#7048e8';
    const hv = Math.min(have(col, cd), cd.need);
    if (cd.tier === 4) line = t(cd.subject === 'bride' ? 'needBride' : 'needBoss');
    else if (cd.group === 'spirit') line = t('needKill', { n: cd.need, have: hv });
    else if (cd.tier === 1) line = t('needBuild');
    else line = t('needLevel', { n: cd.need, have: hv });
  }
  rr(90, py + 220, 540, 76, 22, own ? '#d3f9d8' : '#e5dbff', OUT, 2.5);
  txt(line, W / 2, py + 258, 26, colr, 'center', 500);
  if (own && cd.tier >= 3 && canShare()) {
    button('cvShare', W / 2 - 160, py + 356, 320, 100, t('share'), '#69db7c', '#2f9e44',
      () => shareNow('card', { id: cd.id, head: t('shareCard', { name: P.cardName(cd.id) }), sub: t('lore_' + cd.subject) }), { icon: 'share' });
  }
}

function drawNewCardsStrip(ids, cx, y, back0) {
  const n = ids.length, show = ids.slice(0, 4);
  otxt(t('newCards', { n }), cx, y, 30, '#ffd43b');
  const cw = 104, ch = 143, gap = 12, total = show.length * cw + (show.length - 1) * gap;
  show.forEach((id, i) => {
    const bx = cx - total / 2 + i * (cw + gap), by = y + 28 + Math.sin(S.t * 3 + i) * 3;
    drawCardTile(CARD_BY_ID[id], bx, by, cw, ch, S.t);
  });
  if (n > 4) otxt('+' + (n - 4), cx + total / 2 + 30, y + 100, 30, '#fff');
  hit('stripAlbum', cx - total / 2, y + 20, total, ch + 16, () => openAlbum(back0));
}
