/* =========================================================
   ROOM 404: HOLD TILL SUNRISE
   Endless day/night defense in a split view: dorm room (left) + open hallway (right).
   Day: work at the desk (timing ring) for coins, build/upgrade 3 hallway turrets (Lv 1-10),
   3 room support buildings (Lv 1-5), and the door/window/wall. Night: cute spirits walk down
   the hallway and attack the door, window and wall; turrets + the player's flashlight push
   them back. A breach lets spirits into the room, where they drain Courage. Courage 0 = run over.
   All art and audio are procedural (canvas 2D + WebAudio). Tunables: game_config.json -> cfg.
   ========================================================= */
import { S, TIERS } from './src/state.js';
import { applyConfig, showParams } from './src/config.js';
import { setStrings, setLang } from './src/i18n.js';
import { drawTypeIcon } from './src/entities.js';
import { G, setCtx } from './src/gfx.js';
import { buildLayers, W, H, TURRET_POS, SUPPORT_POS, INTERN_POS, DEF_GEOM, DESK, ROOM_R, HALL_L } from './src/scene.js';
import { initAudio, setSound, playMusic, musicTick, suspendAudio, SFX } from './src/audio.js';
import { resolveLang, deviceLanguages } from './src/logic/lang.js';
import { DEFENSES } from './src/logic/rules.js';
import { loadSave, persist } from './src/persist.js';
import * as UI from './src/ui.js';
import * as P from './src/play.js';

const cv = document.getElementById('c');
let ctx = cv.getContext('2d');
setCtx(ctx);

let started = false, last = 0, fpsSamples = [];
const loadSteps = [];
let loadIdx = 0, tipIdx = 0, tipT = 0;
const TIPS = ['tip1', 'tip2', 'tip3'];

function run(mode) {
  S.mode = mode === 'edit' ? 'edit' : 'play';
  window.mode = S.mode;
  applyConfig(window.gameConfig || {});
  setStrings((window.gameConfig && window.gameConfig.strings) || {});
  showParams(lib);
  S.lang = resolveLang(null, deviceLanguages());
  applyLang();
  S.touch = safeTouch();
  setupCanvas();
  if (!started) {
    started = true;
    bindInput();
    requestAnimationFrame(frame);
  }
  if (S.mode === 'edit') { S.screen = 'edit'; return; }
  S.screen = 'loading'; S.loadP = 0; loadIdx = 0; fpsSamples = [];
  loadSteps.length = 0;
  loadSteps.push(
    { w: 1, fn: async () => { await loadSave(); } },
    { w: 1, fn: async () => { S.lang = resolveLang(S.save.language, deviceLanguages()); applyLang(); setSound(S.save.settings.sound); } },
    { w: 2, fn: async () => { applyQuality(); buildLayers(S.dpr); } },
    { w: 1, fn: async () => { warmSprites(); } },
    { w: 3, probe: true },
  );
  stepLoad();
}

function safeTouch() { try { return !!lib.shouldUseTouchControls(); } catch (e) { return 'ontouchstart' in window; } }

function applyLang() {
  setLang(S.lang);
  G.rtl = S.lang === 'ar';
}

async function stepLoad() {
  const tot = loadSteps.reduce((s, x) => s + x.w, 0);
  let done = 0;
  for (let i = 0; i < loadSteps.length; i++) {
    const st = loadSteps[i];
    if (st.probe) {
      // FPS probe for ~1.2 s, progress advances as samples arrive
      await new Promise((res) => {
        const t0 = performance.now();
        const tick = () => {
          const k = Math.min(1, (performance.now() - t0) / 1200);
          S.loadP = (done + st.w * k) / tot;
          if (k >= 1) res(); else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      decideAutoTier();
      applyQuality();
      buildLayers(S.dpr);
    } else {
      try { await st.fn(); } catch (e) { /* keep loading */ }
    }
    done += st.w;
    S.loadP = done / tot;
  }
  S.screen = 'menu';
  playMusic('menu');
}

function decideAutoTier() {
  const s = fpsSamples.slice(5);
  if (!s.length) { S.autoTier = 'med'; return; }
  const avg = s.reduce((a, b) => a + b, 0) / s.length; // ms per frame
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (avg > 26 || mem <= 2 || cores <= 2) S.autoTier = 'low';
  else if (avg > 18 || mem <= 4) S.autoTier = 'med';
  else S.autoTier = 'high';
}

function applyQuality() {
  const q = S.save.settings.quality;
  S.tier = q === 'auto' ? S.autoTier : q;
  S.tierCfg = TIERS[S.tier] || TIERS.med;
  S.maxParticles = S.tierCfg.particles;
  G.glow = S.tierCfg.glow;
  setupCanvas();
}

function setupCanvas() {
  const cap = (S.tierCfg && S.tierCfg.dprCap) || 1.5;
  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, cap));
  if (dpr !== S.dpr || cv.width !== Math.round(W * dpr)) {
    S.dpr = dpr;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  if (S.screen !== 'loading') buildLayers(S.dpr);
}

function warmSprites() {
  // draw every spirit/turret/support once offscreen so the first night has no hitch
  const c = document.createElement('canvas'); c.width = 200; c.height = 200;
  const keep = G.ctx; G.ctx = c.getContext('2d');
  try {
    G.ctx.translate(100, 100);
    for (const k of ['lantern', 'chime', 'torch', 'fridge', 'cat', 'radio', 'lamp', 'circle', 'salt', 'charm', 'plank', 'battery']) drawTypeIcon(k, 0, 0, 80, 0);
  } finally { G.ctx = keep; }
}

/* ---------------- global actions used by UI ---------------- */
window.__persist = () => persist();
window.__toggleSound = () => {
  S.save.settings.sound = !S.save.settings.sound;
  setSound(S.save.settings.sound);
  persist();
};
window.__setQuality = (q) => {
  S.save.settings.quality = q;
  applyQuality(); buildLayers(S.dpr);
  persist();
};
window.__setLang = (l) => {
  S.save.language = l; // manual choice is saved and wins over auto-detect
  S.lang = l; applyLang();
  persist();
};

/* ---------------- loop ---------------- */
function frame(now) {
  requestAnimationFrame(frame);
  const raw = last ? (now - last) : 16;
  last = now;
  if (S.screen === 'loading' && fpsSamples.length < 200) fpsSamples.push(raw);
  const dt = Math.min(0.11, raw / 1000);
  S.t += dt;
  S.hits.length = 0;
  ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
  G.ctx = ctx;
  try {
    if (S.screen === 'edit') { UI.drawEditPreview(); return; }
    if (S.screen === 'loading') {
      tipT += dt; if (tipT > 2.5) { tipT = 0; tipIdx = (tipIdx + 1) % TIPS.length; }
      UI.drawLoading(S.loadP, TIPS[tipIdx]);
      return;
    }
    musicTick();
    S.shake = Math.max(0, S.shake - dt);
    if (S.screen === 'menu') { UI.drawMenu(); UI.drawOverlay(); return; }
    if (S.screen === 'game') {
      const paused = !!S.overlay;
      if (!paused) P.updateRun(dt);
      UI.drawGame(paused ? 0 : dt);
      UI.drawOverlay();
    }
  } catch (e) {
    try { lib.log('frame error: ' + (e && e.stack || e)); } catch (e2) { /* ignore */ }
  }
}

/* ---------------- input ---------------- */
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}

function findHit(x, y) {
  for (let i = S.hits.length - 1; i >= 0; i--) {
    const h = S.hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

let downHit = null, downAt = null, lastTapAt = 0;

function bindInput() {
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    if (S.screen === 'loading' || S.screen === 'edit') return;
    const now = performance.now();
    if (now - lastTapAt < 80) return; // double-fire guard
    lastTapAt = now;
    const p = toLogical(e);
    downAt = p;
    const h = findHit(p.x, p.y);
    downHit = h;
    if (h) {
      S.pressed = h.id;
      // gameplay buttons react on press for responsiveness
      if (h.id === 'work' || h.id.startsWith('item')) { if (h.fn) h.fn(); downHit = null; }
      return;
    }
    worldTap(p.x, p.y);
  });
  const up = (e) => {
    if (S.screen === 'loading' || S.screen === 'edit') return;
    const p = toLogical(e);
    const h = downHit;
    S.pressed = null; downHit = null;
    if (!h) return;
    const h2 = findHit(p.x, p.y);
    if (h2 && h2.id === h.id && h.fn) { h.fn(); if (!h.id.startsWith('blocker') && h.id !== 'panelOutside' && h.id !== 'panelBlock') SFX.tap(); }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', () => { S.pressed = null; downHit = null; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspendAudio(true);
      if (S.screen === 'game' && S.run && !S.overlay) UI.openPause();
    } else suspendAudio(false);
  });
  window.addEventListener('blur', () => { if (S.screen === 'game' && S.run && !S.overlay) UI.openPause(); });
}

function worldTap(x, y) {
  const r = S.run;
  if (S.screen !== 'game' || !r || S.overlay) return;
  if (r.phase === 'night') {
    if (r.selItem != null) {
      if (!P.useItem(r.selItem, x, y)) r.selItem = null;
      return;
    }
    if (P.flashAt(x, y)) return;
    for (const k of DEFENSES) if (defHit(k, x, y)) { P.emergencyRepair(k); return; }
    return;
  }
  if (r.phase !== 'day' || r.panel) return;
  for (let i = 0; i < 3; i++) {
    if (Math.hypot(x - TURRET_POS[i][0], y - TURRET_POS[i][1]) < 64) { P.openPanel('turret', i); return; }
    if (Math.hypot(x - SUPPORT_POS[i][0], y - SUPPORT_POS[i][1]) < 64) { P.openPanel('support', i); return; }
  }
  for (let i = 0; i < 2; i++) if (Math.hypot(x - INTERN_POS[i][0], y - INTERN_POS[i][1] - 10) < 56) { P.openPanel('intern', i); return; }
  for (const k of DEFENSES) if (defHit(k, x, y)) { r.panel = { kind: 'def', key: k }; SFX.tap(); return; }
  if (x >= DESK.x && x <= DESK.x + DESK.w && y >= DESK.y - 20 && y <= DESK.y + DESK.h + 60) P.workTap();
}

function defHit(k, x, y) {
  const g = DEF_GEOM[k];
  return x >= ROOM_R - 40 && x <= HALL_L + 90 && y >= g.y0 - 26 && y <= g.y1 + 10;
}

function onKey(e) {
  if (S.screen === 'loading' || S.screen === 'edit') return;
  initAudio();
  const k = e.key;
  if (k === ' ' || k === 'Enter' || k === 'Escape' || k.startsWith('Arrow')) e.preventDefault();
  const r = S.run;
  if (k === 'Escape') {
    if (S.overlay) {
      if (S.overlay.type === 'pause' || S.overlay.type === 'settings' || S.overlay.type === 'lang' || S.overlay.type === 'leaderboard' || S.overlay.type === 'confirm') S.overlay = S.overlay.back || null;
    } else if (r && r.panel) P.closePanel();
    else if (S.screen === 'game') UI.openPause();
    return;
  }
  if (S.screen === 'menu' && !S.overlay) {
    if (k === 'Enter' || k === ' ') { if (S.save.run) P.continueRun(); else P.newRun(); }
    return;
  }
  if (S.screen !== 'game' || !r) return;
  if (S.overlay) {
    if (k === 'Enter' || k === ' ') {
      if (S.overlay.type === 'dawn') P.continueAfterDawn();
      else if (S.overlay.type === 'pause') S.overlay = null;
      else if (S.overlay.type === 'over') P.newRun();
    }
    return;
  }
  if (r.phase === 'day') {
    if (k === ' ') { if (!e.repeat) P.workTap(); }
    else if (k === 'Enter') P.startNight(true);
    else if (k === 'q' || k === 'Q') P.openPanel('turret', 0);
    else if (k === 'w' || k === 'W') P.openPanel('turret', 1);
    else if (k === 'e' || k === 'E') P.openPanel('turret', 2);
    else if (k === 'b' || k === 'B') P.openPanel('shop', 0);
  } else if (r.phase === 'night') {
    if (k === ' ') P.flashNearest();
    else if (k === '1' || k === '2' || k === '3') UI.selectItem(Number(k) - 1);
  }
}

window.run = run;
