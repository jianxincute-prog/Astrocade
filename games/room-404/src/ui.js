// Screens, HUD, panels and overlays. Immediate-mode: every frame registers tap regions in S.hits.
import { S } from './state.js';
import { CFG } from './config.js';
import { t, isRTL } from './i18n.js';
import { G, OUT, rr, ell, lg, txt, otxt, btn3d, panelBg, bar, icon, star } from './gfx.js';
import {
  W, H, PLAY_TOP, PLAY_BOT, ROOM_R, HALL_L, DEF_GEOM, TURRET_POS, SUPPORT_POS, DESK, BED, BED_SPOT,
  drawBackground, drawDivider, drawDefense, drawSlotEmpty, drawKid,
} from './scene.js';
import { drawSpirit, drawTurret, drawSupport, drawTypeIcon, drawHallFog } from './entities.js';
import {
  TURRET_TYPES, SUPPORT_TYPES, DEFENSES, ITEM_TYPES, ITEM_PRICE, ITEM_MAX, TURRET_MAX, SUPPORT_MAX, DEFENSE_MAX,
  TURRET_UNLOCK, SUPPORT_UNLOCK, defenseMaxHp, supportEffect, turretStats,
} from './logic/rules.js';
import { LANGS, LANG_NAMES } from './logic/lang.js';
import * as P from './play.js';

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
  icon(name, x + s / 2, y + s / 2 + (pressed ? 4 : 0), s * 0.52);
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
  G.night = true;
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
  const y = 1110;
  iconBtn('lb', MX(164, 96), y, 'trophy', () => openLeaderboard());
  iconBtn('snd', MX(312, 96), y, S.save.settings.sound ? 'sound' : 'mute', () => window.__toggleSound());
  iconBtn('set', MX(460, 96), y, 'gear', () => { S.overlay = { type: 'settings' }; });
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
  // turrets
  r.turrets.forEach((tu, i) => {
    const [x, y] = TURRET_POS[i];
    if (tu) drawTurret(tu, x, y, tt);
    else if (r.phase === 'day' || r.nightK < 0.5) drawSlotEmpty(x, y, tt, !P.isTurretUnlocked(i), P.isTurretUnlocked(i) && r.day === TURRET_UNLOCK[i]);
  });
  if (r.panel) {
    const pos = r.panel.kind === 'turret' ? TURRET_POS[r.panel.i] : r.panel.kind === 'support' ? SUPPORT_POS[r.panel.i] : null;
    if (pos) { c.globalAlpha = 0.6 + 0.3 * Math.sin(tt * 8); ell(pos[0], pos[1] + 10, 62, 46, null, '#ffd43b', 6); c.globalAlpha = 1; }
  }
  drawKid(r.kid.x, r.kid.y, r.kid.pose, tt, r.kid.face);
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
  if (r.flashFx) {
    c.save(); c.globalAlpha = r.flashFx.t / 0.18; c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(r.flashFx.x, r.flashFx.y, 4, r.flashFx.x, r.flashFx.y, 70);
    rg.addColorStop(0, 'rgba(255,255,220,.9)'); rg.addColorStop(1, 'rgba(255,255,220,0)');
    c.fillStyle = rg; c.fillRect(r.flashFx.x - 70, r.flashFx.y - 70, 140, 140); c.restore();
  }
  // sunrise glow
  if (r.phase === 'sunrise') { c.fillStyle = `rgba(255,200,120,${0.25 * Math.sin(Math.PI * (1 - r.sunriseT / 2))})`; c.fillRect(0, PLAY_TOP, W, PLAY_BOT - PLAY_TOP); }
  drawParticles(dt);
  c.restore();

  drawHUD();
  if (r.phase === 'day' || r.phase === 'dawn') drawDayBar(); else drawNightBar();
  if (r.panel && r.phase === 'day') drawPanel();
  drawFTUE();
  drawFloaters(dt);
  drawToasts(dt);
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
    const a = Math.min(1, to.t * 2, (1.6 - to.t) * 5);
    G.ctx.globalAlpha = Math.max(0, a);
    const y = 160 + i * 62;
    panelBg(130, y - 28, 460, 56, 28, 0.75);
    otxt(to.text, W / 2, y, 30, to.col, 'center', 430);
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
  if (r.items[i] === 'battery') { P.useItem(i, 0, 0); return; }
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
        row(j, ty, t('t_' + ty), t('td_' + ty), free ? 'FREE' : CFG.turretBuildCost, () => P.buildTurret(pn.i, ty), !free && r.coins < CFG.turretBuildCost);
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
      avail.forEach((ty, j) => row(j, ty, t('s_' + ty), supportDesc(ty, 1), CFG.supportBuildCost, () => P.buildSupport(pn.i, ty), r.coins < CFG.supportBuildCost, 96));
    } else {
      title(t('s_' + sp.type));
      const cost = sp.lvl >= SUPPORT_MAX ? 'MAX' : P.supportUpgradeCost(sp.lvl);
      const next = sp.lvl < SUPPORT_MAX ? '  →  ' + supportDesc(sp.type, sp.lvl + 1) : '';
      detail(sp.type, sp.lvl, SUPPORT_MAX, supportDesc(sp.type, sp.lvl), next ? t('nextLv') + next : '', cost,
        () => P.upgradeSupport(pn.i), Math.floor(sp.spent * 0.5), () => P.sellSupport(pn.i));
    }
  } else if (pn.kind === 'def') {
    drawDefPanel(pn.key, title);
  } else if (pn.kind === 'shop') {
    title(t('shop') + '  ' + r.items.length + '/' + ITEM_MAX);
    ITEM_TYPES.forEach((ty, j) => row(j, ty, t('i_' + ty), t('id_' + ty), ITEM_PRICE[ty], () => P.buyItem(ty), r.coins < ITEM_PRICE[ty] || r.items.length >= ITEM_MAX));
  }
}

function turretLine(tu) {
  const st = turretStats(tu.type, tu.lvl, CFG, 1);
  const lv = t('level', { n: tu.lvl }) + ' / ' + TURRET_MAX;
  if (tu.type === 'torch') return lv + '   ⚡ ' + st.dps.toFixed(1) + '/s';
  return lv + '   ⚡ ' + st.damage.toFixed(1);
}

function supportDesc(type, lvl) {
  const v = supportEffect(type, lvl);
  const val = type === 'lamp' || type === 'circle' ? (Math.round(v * 10) / 10) : Math.round(v * 100);
  return t('sd_' + type, { v: val });
}

function row(j, kind, name, desc, cost, fn, disabled, hgt) {
  const h = hgt || 118, y = PANEL_Y + 104 + j * (h + 8);
  const id = 'row' + j;
  rr(24, y, W - 48, h, 22, j % 2 ? '#f3ecff' : '#fff', OUT, 3);
  const ix = MX(90);
  ell(ix, y + h / 2, h * 0.42, h * 0.42, '#e5dbff', OUT, 2.5);
  drawTypeIcon(kind, ix, y + h / 2 + 2, h * 0.62, S.t);
  const tx = MX(160);
  txt(name, tx, y + h * 0.34, 30, OUT, AL('left'), 300);
  txt(desc, tx, y + h * 0.7, 22, '#6c5f8f', AL('left'), 310, '600');
  button(id, MX(490, 190), y + h / 2 - 38, 190, 70, '', disabled ? '#adb5bd' : '#40c057', disabled ? '#868e96' : '#2b8a3e', fn, { coin: cost, disabled, tapDisabled: true });
}

function detail(kind, lvl, max, desc, line2, cost, upFn, refund, sellFn) {
  const y0 = PANEL_Y + 110, c = G.ctx;
  const ix = MX(140);
  ell(ix, y0 + 100, 100, 100, '#e5dbff', OUT, 3);
  c.save(); c.translate(ix, y0 + 110); c.scale(1.5, 1.5);
  if (TURRET_TYPES.includes(kind)) drawTurret({ type: kind, lvl, kick: 0 }, 0, 0, S.t); else drawSupport({ type: kind, lvl }, 0, 0, S.t);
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
  button('up', MX(40, 420), y0 + 250, 420, 120, t('upgrade'), cost === 'MAX' ? '#adb5bd' : dis ? '#adb5bd' : '#40c057', dis || cost === 'MAX' ? '#868e96' : '#2b8a3e', upFn, { coin: cost, disabled: cost === 'MAX' || dis, tapDisabled: cost !== 'MAX' });
  button('sell', MX(490, 190), y0 + 250, 190, 120, t('sell'), '#ff8787', '#c92a2a', sellFn, { coin: refund });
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
  if (r.phase === 'day' && r.day === 1) {
    if (r.panel) {
      if (r.panel.kind === 'turret' && r.panel.i === 0 && !r.turrets[0]) arrowAt(MX(585), PANEL_Y + 104 + 22);
      return;
    }
    if (r.workHits < 4) arrowAt(360, 1020);
    else if (!r.turrets[0]) arrowAt(TURRET_POS[0][0], TURRET_POS[0][1] - 30);
    else arrowAt(360, 1170);
  } else if (r.phase === 'night' && r.day === 1 && r.flashed < 2) {
    const s = r.spirits.find((x) => !x.dead && x.alpha > 0.8);
    if (s) { const b = Math.abs(Math.sin(S.t * 6)) * 14; icon('hand', s.x + 24, s.y + 46 + b, 56); }
  } else if (r.phase === 'day' && r.day === 2 && !r.panel && !r.supports[0]) {
    arrowAt(SUPPORT_POS[0][0], SUPPORT_POS[0][1] - 30);
  } else if (r.phase === 'day' && r.day === 3 && !r.panel && r.workHits < 1) {
    arrowAt(360, 1020);
  }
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
  if (lb.userRank) otxt(t('lbYou', { n: lb.userRank }), W / 2, y + h - 50, 30, '#ffd43b');
}

function drawPause() {
  dim(); blocker(() => {});
  const x = 110, y = 380, w = 500, h = 520;
  card(x, y, w, h, t('paused'));
  button('resume', x + 50, y + 140, w - 100, 130, t('resume'), '#40c057', '#2b8a3e', () => { S.overlay = null; }, { icon: 'play' });
  iconBtn('psnd', x + 70, y + 330, S.save.settings.sound ? 'sound' : 'mute', () => window.__toggleSound());
  iconBtn('pset', x + w / 2 - 48, y + 330, 'gear', () => { S.overlay = { type: 'settings', back: S.overlay }; });
  iconBtn('phome', x + w - 166, y + 330, 'home', () => P.abandonToMenu(), { cols: ['#ff8787', '#e03131'] });
}

function drawDawn(o) {
  dim(0.45); blocker(() => {});
  const x = 80, y = 300, w = 560, h = 640;
  card(x, y, w, h, '', ['#ffd43b', '#ff922b']);
  icon('sun', W / 2, y + 44, 80);
  otxt(t('dawnTitle'), W / 2, y + 150, 40, '#ff922b', 'center', w - 60);
  const rows = [['moon', t('dawnSurvived', { n: o.night }), ''], ['ghost', t('dawnBanished'), String(o.banished)], ['coin', t('dawnCoins'), '+' + o.coins]];
  rows.forEach(([ic, label, val], i) => {
    const ry = y + 220 + i * 92;
    rr(x + 30, ry, w - 60, 78, 20, i % 2 ? '#fff3bf' : '#fff', OUT, 2.5);
    icon(ic, MX(x + 76), ry + 39, 44, '#fff3bf');
    txt(label, MX(x + 116), ry + 39, 28, OUT, AL('left'), val ? 290 : 380);
    if (val) otxt(val, MX(x + w - 60), ry + 40, 32, '#ffd43b', AL('right'));
  });
  button('dawnGo', x + 60, y + h - 150, w - 120, 120, t('next'), '#40c057', '#2b8a3e', () => P.continueAfterDawn(), { icon: 'sun' });
}

function drawOver(o) {
  dim(0.55); blocker(() => {});
  const x = 70, y = 220, w = 580, h = o.canRetry ? 880 : 760;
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
  let by = y + 500;
  if (o.canRetry) {
    button('retry', x + 50, by, w - 100, 110, t('retryDawn'), '#7048e8', '#4c2fb0', () => P.retryFromDawn(), { icon: 'sun' });
    by += 130;
  }
  button('again', x + 50, by, w - 100, 120, t('playAgain'), '#ff922b', '#d9480f', () => P.newRun(), { icon: 'play' });
  iconBtn('ohome', MX(x + 50, 96), by + 140, 'home', () => P.abandonToMenu(), { cols: ['#adb5bd', '#868e96'] });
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
  TURRET_TYPES.forEach((ty, i) => drawTurret({ type: ty, lvl: 1 + i * 4, kick: 0 }, TURRET_POS[i][0], TURRET_POS[i][1], tt));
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
