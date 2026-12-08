/**
 * Harbor Haven — a cozy first-person dock and boat restoration toy (redesign in progress).
 *
 * Design direction: restore a weathered seaside pier and its little boats at an unhurried pace.
 * Preserve the existing first-person controls, tool interactions, work animations, progress,
 * and no-timer/no-fail comfort loop while the scene, jobs, models, and presentation are converted.
 *
 * Modules: src/logic (pure rules + layout, unit-tested), src/world (Three.js scene and models),
 * src/input.js, src/ui.js, src/audio.js, src/fx.js, src/editor.js.
 */
import { TOOLS, ZONES, makeTask, workOn, neededTool, summarize, serialize, restore, isDone, stepsOf, check, strike, cover, remainingByTool } from './src/logic/tasks.js';
import { buildTaskSpecs, buildColliders, LOT, PLAYER_START, zoneAt, houseVariant } from './src/logic/layout.js';
import { Markers } from './src/world/markers.js';
import { resolveCircle, clampToRect } from './src/logic/collide.js';
import { World } from './src/world/world.js';
import { GOLDEN } from './src/world/daynight.js';
import { UI } from './src/ui.js';
import { Input } from './src/input.js';
import { Particles, floatText } from './src/fx.js';
import * as Audio from './src/audio.js';
import { runEditor } from './src/editor.js';
import { Cutscene } from './src/cutscene.js';
import { grabFrame, makeCard } from './src/share.js';
import { newMeta, loadMeta, rankOf, dailyState, claimDaily, recordSale, evalBadges, buy, paletteOf } from './src/meta.js';
import { t as tr, setLang, getLang, detectLang, money, STR } from './src/i18n.js';

const EYE = 1.62;
const REACH = 5;
const partName = (p) => tr(`part.${p}`);
const toolName = (x) => tr(`tool.${x}`);
const zoneName = (z) => tr(`zone.${z}`);
// brush radius is in the world module; rate = wear per second at the brush centre
const BRUSH_RATE = { mower: 4.2, scraper: 6, roller: 6, sponge: 4.5 };
const PRY_SOUNDS = ['sfx_pry_a', 'sfx_pry_b', 'sfx_pry_c', 'sfx_pry_d'];
const SWING = 0.4; // seconds between crowbar / hammer blows while held
const PARTICLE_COLOR = { mower: 0x6fae45, scraper: 0xe8e2d4, sponge: 0xbfe6f5, crowbar: 0x8a6a48, hammer: 0xc9a27a, hand: 0xdddddd };

let booted = false;

/** Boot loading screen: preloads every image asset with a live progress bar, never blocks longer than 8 s. */
function bootLoader() {
  const el = document.getElementById('boot-loader');
  if (!el) return;
  const txt = el.querySelector('.bl-text');
  if (txt) txt.textContent = tr('ui.loading');
  const fill = el.querySelector('.bl-fill');
  const boat = el.querySelector('.bl-boat');
  const ids = ['icon_hand', 'icon_mower', 'icon_sponge', 'icon_scraper', 'icon_roller', 'icon_crowbar', 'icon_hammer',
    'vm_hand', 'vm_hand_grip', 'vm_mower', 'vm_sponge', 'vm_scraper', 'vm_roller', 'vm_crowbar', 'vm_hammer'];
  const urls = ids.map((id) => lib.getAsset(id)?.url).filter(Boolean);
  let done = 0;
  const step = () => {
    done++;
    const k = Math.round((done / Math.max(1, urls.length)) * 100);
    if (fill) fill.style.width = k + '%';
    if (boat) boat.style.left = k + '%';
  };
  const loads = urls.map((u) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = () => { step(); res(); }; im.src = u; }));
  const minShow = new Promise((r) => setTimeout(r, 1200));
  const cap = new Promise((r) => setTimeout(r, 8000));
  Promise.race([Promise.all([Promise.all(loads), minShow]), cap]).then(() => {
    if (fill) fill.style.width = '100%';
    if (boat) boat.style.left = '100%';
    setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), 600); }, 250);
  });
}

function run(mode) {
  if (booted) return; // the scene is persistent; config changes apply live
  booted = true;
  setLang(detectLang());
  bootLoader();
  const cfg = window.gameConfig || {};
  cfg.player ||= { moveSpeed: 3.6, lookSensitivity: 1 };
  cfg.work ||= { speed: 1 };
  cfg.audio ||= { music: 0.5, sfx: 0.8 };
  cfg.paintColors ||= ['#e8f1f2', '#9cc3d5', '#d08a68', '#7f9c76', '#4a505c', '#e6c574'];
  cfg.crates ||= {};
  cfg.world ||= { dayLength: 360 };

  const root = document.createElement('div');
  root.id = 'app';
  document.body.appendChild(root);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // Graphics presets. Low: no shadows, low resolution (old phones). Mid: small shadows (most phones).
  // High: sharp shadows and up to 1.5x resolution (PC). The adaptive resolution loop stays inside the preset's range.
  const DPR = window.devicePixelRatio || 1;
  const GFX = {
    low: { pr: Math.min(DPR, 0.85), min: 0.5, shadows: false, map: 512 },
    mid: { pr: Math.min(DPR, 1.1), min: 0.6, shadows: true, map: 1024 },
    high: { pr: Math.min(DPR, 1.5), min: 0.75, shadows: true, map: 2048 },
  };
  /** First-run guess: phones and weak machines start lighter; the player can change it in the menu. */
  function autoQuality() {
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const mem = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    if (touch) return mem <= 3 || cores <= 4 ? 'low' : 'mid';
    return mem <= 2 || cores <= 2 ? 'mid' : 'high';
  }
  let gfx = autoQuality();
  let MAX_PR = GFX[gfx].pr;
  let MIN_PR = GFX[gfx].min;
  let pixelRatio = MAX_PR;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = GFX[gfx].shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // the scene is mostly static: re-render the shadow map only after something changed
  renderer.shadowMap.autoUpdate = false;
  root.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.05, 320);
  camera.rotation.order = 'YXZ';
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  // Day / night clock shared by every scene (the cutscene's "before" harbor uses the same hour).
  // dayLength is seconds per full day; 0 freezes the harbor at golden hour.
  let dayPhase = cfg.world.dayLength > 0 ? 0.2 : GOLDEN;
  let dayShadowT = 0;
  const MENU_SCREENS = new Set(['title', 'modes', 'settings', 'starting']); // 'psettings' (from pause) keeps the game view
  let playPhase = dayPhase; // where the day clock stands in play; the main menu always shows golden hour
  function tickDay(dt) {
    const len = cfg.world.dayLength;
    if (state && MENU_SCREENS.has(state.screen)) { if (dayPhase !== GOLDEN) { dayPhase = GOLDEN; const d = H.world.setDayPhase(dayPhase); renderer.toneMappingExposure = 1.05 + d.night * 0.35; H.world.shadowDirty = true; } return; }
    if (!(len > 0)) { if (dayPhase !== GOLDEN) { dayPhase = GOLDEN; H.world.setDayPhase(dayPhase); H.world.shadowDirty = true; } return; }
    dayPhase = (dayPhase + dt / len) % 1;
    const d = H.world.setDayPhase(dayPhase);
    renderer.toneMappingExposure = 1.05 + d.night * 0.35; // keep the night harbor readable
    dayShadowT -= dt;
    if (dayShadowT <= 0) { dayShadowT = 1.5; H.world.shadowDirty = true; } // the sun creeps: re-cast now and then
  }

  // The current property. Selling it swaps in the next one: a fresh scene with its own look and damage.
  let H = null;
  function buildHouse(n) {
    if (H) {
      H.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      renderer.renderLists.dispose();
    }
    const variant = houseVariant(n);
    const scene = new THREE.Scene();
    const world = new World(scene, variant);
    const tasks = buildTaskSpecs(variant.seed, n).map(makeTask);
    world.addTasks(tasks);
    world.placeCrates(cfg.crates);
    world.setDayPhase(dayPhase);
    // the leaping fish splashes: droplets that fall back onto the water, plus a soft plop
    world.onSplash = (p, kind) => {
      if (!H || H.world !== world) return;
      H.fx.burst(p, 0xe6f6ff, kind === 'land' ? 18 : 12, { speed: 1.1, up: 2.2, gravity: 7, life: 0.8, spread: 0.3, floor: -0.72, colors: [0xffffff, 0xd4eefa, 0x9fd2e6] });
      if (state && state.screen === 'play' && Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 16) Audio.play('sfx_splash', { vol: kind === 'land' ? 0.55 : 0.35, rate: 0.9 + Math.random() * 0.3 });
    };
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    beacon.visible = false;
    scene.add(beacon);
    H = {
      n, scene, world, tasks, beacon,
      byId: new Map(tasks.map((t) => [t.id, t])),
      fx: new Particles(scene),
      bubbles: new Particles(scene, { size: 0.13, opacity: 0.75 }),
      markers: new Markers(scene),
      colliders: [...buildColliders(), world.shedBox, ...world.treeBoxes],
      crateBoxes: world.crateBoxes(),
    };
    applyQuality(gfx);
    return H;
  }

  /** Apply a graphics preset live: resolution range, shadows on/off and shadow map size. */
  function applyQuality(q) {
    if (!GFX[q]) q = 'mid';
    gfx = q;
    const g = GFX[q];
    MAX_PR = g.pr;
    MIN_PR = g.min;
    pixelRatio = g.pr;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    const shadowChanged = renderer.shadowMap.enabled !== g.shadows;
    renderer.shadowMap.enabled = g.shadows;
    const sun = H && H.world.sun;
    if (sun && sun.shadow.mapSize.x !== g.map) {
      sun.shadow.mapSize.set(g.map, g.map);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    if (H && shadowChanged) H.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    if (H) H.world.shadowDirty = true;
    renderer.shadowMap.needsUpdate = true;
  }
  buildHouse(1);
  THREE.DefaultLoadingManager.onProgress = () => { H.world.shadowDirty = true; };

  const frameHooks = [];
  let last = performance.now();
  let frameN = 0;
  let state = null;
  let cut = null;
  let winShot = null;
  let winSplit = 0.5;
  let lastRank = null;
  let cutDone = null;
  let ui = null;
  let shadowT = 0;
  // adaptive resolution: drop render resolution when frames run slow, recover when there is headroom
  let perfT = 0;
  let perfN = 0;
  function adaptResolution(raw) {
    if (raw > 0.25) return; // tab switch / hitch: ignore
    perfT += raw;
    perfN++;
    if (perfT < 1.5) return;
    const avg = perfT / perfN;
    perfT = perfN = 0;
    let next = pixelRatio;
    if (avg > 1 / 42) next = Math.max(MIN_PR, pixelRatio - 0.15);
    else if (avg < 1 / 57) next = Math.min(MAX_PR, pixelRatio + 0.1);
    if (Math.abs(next - pixelRatio) > 0.01) {
      pixelRatio = next;
      renderer.setPixelRatio(pixelRatio);
    }
  }

  function loop(now) {
    const raw = (now - last) / 1000;
    const dt = Math.min(0.11, raw);
    last = now;
    adaptResolution(raw);
    for (const f of frameHooks) f(dt);
    if (cut) {
      // before/after: both houses render, split by the wipe
      const shot = cut.shot;
      if (cut.update(dt)) {
        if (cut.shot !== shot) Audio.play('sfx_whoosh', { vol: 0.7 });
        ui.setCutSplit(cut.split);
        cut.render(renderer);
        // keep one before/after frame of the first shot for the share card (same task as the render)
        if (!winShot && cut.shot === 0 && cut.split <= 0.5) { winShot = grabFrame(renderer.domElement); winSplit = cut.split; }
      } else endCutscene();
      requestAnimationFrame(loop);
      return;
    }
    tickDay(dt);
    if (state) H.world.focus = state.pos;
    H.world.update(dt);
    H.fx.update(dt);
    H.bubbles.update(dt);
    shadowT -= dt;
    if (H.world.shadowDirty && shadowT <= 0) {
      renderer.shadowMap.needsUpdate = true;
      H.world.shadowDirty = false;
      shadowT = 0.25; // at most 4 shadow re-renders a second while things move
    }
    // menus and cards sit over a still scene: draw it at half rate
    const still = state && (state.screen === 'pause' || state.screen === 'win');
    frameN++;
    if (!still || frameN % 2 === 0) renderer.render(H.scene, camera);
    requestAnimationFrame(loop);
  }

  if (mode === 'edit') {
    lib.showGameParameters({
      name: 'Harbor Haven',
      params: {
        'Kecepatan Jalan': { key: 'player.moveSpeed', type: 'slider', min: 1.5, max: 7, step: 0.1 },
        'Sensitivitas Lihat': { key: 'player.lookSensitivity', type: 'slider', min: 0.3, max: 2.5, step: 0.1 },
        'Kecepatan Kerja': { key: 'work.speed', type: 'slider', min: 0.5, max: 4, step: 0.1 },
        'Volume Musik': { key: 'audio.music', type: 'slider', min: 0, max: 1, step: 0.05 },
        'Volume Efek': { key: 'audio.sfx', type: 'slider', min: 0, max: 1, step: 0.05 },
        'Lama Satu Hari (detik, 0 = sore terus)': { key: 'world.dayLength', type: 'slider', min: 0, max: 900, step: 30 },
        'Warna Cat 1': { key: 'paintColors.0', type: 'color' },
        'Warna Cat 2': { key: 'paintColors.1', type: 'color' },
        'Warna Cat 3': { key: 'paintColors.2', type: 'color' },
        'Warna Cat 4': { key: 'paintColors.3', type: 'color' },
        'Warna Cat 5': { key: 'paintColors.4', type: 'color' },
        'Warna Cat 6': { key: 'paintColors.5', type: 'color' },
      },
    });
    runEditor({ camera, renderer, world: H.world, root, config: cfg, onFrame: (f) => frameHooks.push(f) });
    requestAnimationFrame(loop);
    return;
  }

  // ---------------- play mode ----------------
  // player settings (saved): volumes, look speed, vibration
  const prefs = { music: cfg.audio?.music ?? 0.5, sfx: cfg.audio?.sfx ?? 0.8, look: 1, vibrate: true };
  // career progression (stage 5): shells, rank, daily streak, badges, unlocks; survives "new game"
  let meta = newMeta();
  let dailyShown = false;
  const pendingBadges = [];
  const haptic = {
    play: (k) => { if (prefs.vibrate) lib.haptics.play(k); },
    start: (o) => { if (prefs.vibrate) lib.haptics.start(o); },
  };
  state = {
    screen: 'title', tool: 0, color: 0, coins: 0, carrying: null, won: false,
    pos: { x: PLAYER_START.x, z: PLAYER_START.z }, yaw: PLAYER_START.yaw, pitch: -0.08,
    house: 1, markersOn: true, bob: 0, target: null, targetCrate: null, wasAction: false, sfxT: 0, fxT: 0, zonesDone: new Set(), milestone: 0, swingT: 0, tips: {},
  };
  if (window.__HH_DEBUG) { window.__HH_DEBUG.state = state; window.__HH_DEBUG.setDay = (p) => { dayPhase = p; }; window.__HH_DEBUG.finishAll = (only) => { for (const t of H.tasks) { if (only && !only(t)) continue; t.stage = stepsOf(t).length; t.progress = 1; H.world.refresh(t, true); } refreshHud(); checkZones(); }; window.__HH_DEBUG.camera = camera; window.__HH_DEBUG.gfx = () => ({ gfx, shadows: renderer.shadowMap.enabled, pr: renderer.getPixelRatio() }); } // headless test hooks only

  ui = new UI(root, {
    onTool: (i) => selectTool(i),
    onAction: (on) => { input.actionButton = on; if (on) input.tapLatch = true; },
    onActionDrag: (dx, dy) => { input.look.x += dx; input.look.y += dy; },
    onChip: () => {
      const t = state.target;
      if (!t) return;
      const need = neededTool(t, { color: paintColor() });
      if (need) selectTool(TOOLS.indexOf(need));
    },
    onMenu: () => { Audio.play('sfx_click', { vol: 0.5 }); setScreen('pause'); },
    onFind: () => { ftue.found = ftue.step === 3; findNearest(); },
    onPlay: () => {
      // the first tap is the audio unlock: the menu music starts with the mode sheet
      Audio.initAudio(cfg.audio);
      Audio.setVolumes({ music: prefs.music, sfx: prefs.sfx, muted: false });
      Audio.resume();
      Audio.startMusic();
      Audio.play('sfx_whoosh', { vol: 0.5 });
      haptic.play('tick');
      setScreen('modes');
    },
    onModeBack: () => { Audio.play('sfx_click', { vol: 0.5 }); setScreen('title'); },
    onSoon: () => { Audio.play('sfx_click', { vol: 0.4, rate: 0.7 }); haptic.play('tick'); ui.showToast(tr('mode.soonToast')); },
    onStartMode: () => {
      if (state.screen !== 'modes') return;
      Audio.play('sfx_sparkle', { vol: 0.6 });
      haptic.play('tick');
      state.screen = 'starting';
      ui.fade(true);
      setTimeout(() => {
        dayPhase = playPhase;
        H.world.setDayPhase(dayPhase);
        H.world.shadowDirty = true;
        setScreen('play');
        setTimeout(() => ui.fade(false), 120);
        if (!ftue.done) startFtue();
        else if (!state.tips.markers) {
          state.tips.markers = true;
          setTimeout(() => ui.showToast(tr('tip.markers')), 600);
        }
      }, 450);
    },
    onNewGame: () => { Audio.play('sfx_click', { vol: 0.5 }); dayPhase = playPhase; restartGame(); },
    onSettings: () => { Audio.play('sfx_whoosh', { vol: 0.35 }); syncSettings(); setScreen(state.screen === 'pause' ? 'psettings' : 'settings'); },
    onSettingsClose: () => { Audio.play('sfx_click', { vol: 0.5 }); save(); setScreen(state.screen === 'psettings' ? 'pause' : 'title'); },
    onTick: () => { Audio.play('sfx_click', { vol: 0.35 }); haptic.play('tick'); },
    onPref: (key, v) => {
      if (key === 'vibrate') { prefs.vibrate = !prefs.vibrate; Audio.play('sfx_click', { vol: 0.4 }); haptic.play('tick'); }
      else prefs[key] = v;
      if (key === 'music' || key === 'sfx') Audio.setVolumes({ music: prefs.music, sfx: prefs.sfx, muted: false });
      if (key === 'sfx') Audio.play('sfx_click', { vol: 0.6, minGap: 0.12 });
      syncSettings();
      save();
    },
    onHome: () => {
      Audio.play('sfx_click', { vol: 0.5 });
      save();
      ui.fade(true);
      setTimeout(() => {
        playPhase = dayPhase;
        ui.hideBoard();
        setScreen('title');
        setTimeout(() => ui.fade(false), 120);
        maybeDaily(700);
      }, 450);
    },
    onGfx: (level) => {
      Audio.play('sfx_click', { vol: 0.5 });
      haptic.play('tick');
      applyQuality(level);
      syncSettings();
      save();
    },
    onLang: (code) => {
      Audio.play('sfx_click', { vol: 0.5 });
      if (!STR[code]) return;
      state.lang = code;
      setLang(code);
      relabelAll();
      save();
    },
    onSkipTutorial: () => endFtue(),
    onResume: () => { Audio.play('sfx_click', { vol: 0.5 }); setScreen('play'); },
    onWinClose: () => nextHouse(),
    onBoard: () => { Audio.play('sfx_whoosh', { vol: 0.35 }); openBoard(); },
    onBoardClose: () => ui.hideBoard(),
    onLog: () => { Audio.play('sfx_whoosh', { vol: 0.35 }); pushMeta(); ui.showLog(); },
    onLogClose: () => ui.hideLog(),
    onDailyClose: () => {
      Audio.play('sfx_click', { vol: 0.4 });
      ui.hideDaily();
      // badges earned by the claim wait until the pop-up is gone
      pendingBadges.splice(0).forEach((b, i) => setTimeout(() => badgeToast(b), 300 + i * 2700));
    },
    onClaim: () => {
      const amt = claimDaily(meta);
      if (!amt) return;
      Audio.play('sfx_cash', { vol: 0.8 });
      Audio.play('sfx_sparkle', { vol: 0.6, rate: 1.2 });
      haptic.play('success');
      const nb = evalBadges(meta, state.coins);
      pushMeta();
      if (!ui.daily.classList.contains('hidden')) { ui.showDaily(amt); pendingBadges.push(...nb); return save(); }
      ui.showToast(tr('daily.got', amt));
      nb.forEach((b, i) => setTimeout(() => badgeToast(b), 900 + i * 2700));
      save();
    },
    onBuy: (kind, id) => {
      const r = buy(meta, kind, id);
      if (r === 'ok') {
        Audio.play('sfx_cash', { vol: 0.7 });
        Audio.play('sfx_sparkle', { vol: 0.5 });
        haptic.play('success');
        ui.showToast(tr('lock.got'));
        if (kind === 'paint') rebuildPalette();
        pushMeta();
        save();
      } else if (r === 'poor') {
        Audio.play('sfx_click', { vol: 0.4, rate: 0.7 });
        haptic.play('tick');
        ui.showToast(tr('lock.poor'));
      }
    },
    onEquip: (id) => {
      if (!meta.plates.includes(id)) return;
      meta.plate = id;
      Audio.play('sfx_click', { vol: 0.5 });
      haptic.play('tick');
      pushMeta();
      save();
    },
    onShare: (kind) => shareMoment(kind),
    onSkipCut: () => cut && cut.skip(),
    onMarkers: () => {
      state.markersOn = !state.markersOn;
      H.markers.enabled = state.markersOn;
      Audio.play('sfx_click', { vol: 0.4 });
      syncSettings();
      save();
      markerT = 0;
    },
  });
  const input = new Input(ui.touch, ui.joyBase, ui.joyKnob);
  input.onKeyTool = (i) => selectTool(i);
  ui.relabel();
  const syncSettings = () => ui.syncSettings({ ...prefs, markers: state.markersOn, gfx });
  syncSettings();

  /** Re-translate everything on screen in place (the UI is never rebuilt: input is bound to its elements). */
  function relabelAll() {
    ui.relabel();
    syncSettings();
    ui.setTool(state.tool, TOOLS[state.tool]);
    H.world.setSold(state.won);
    refreshHud();
    if (ftue.step >= 0 && !ftue.done) ui.coach(tr(FTUE_STEPS[ftue.step].key), FTUE_STEPS[ftue.step].el());
  }

  // ---- first-time tutorial: one short coach bubble per step, each cleared by doing it ----
  const ftue = { done: false, step: -1, t: 0, moved: 0, yaw0: 0, start: null };
  const FTUE_STEPS = [
    { key: 'ftue.move', el: () => ui.joyBase },
    { key: 'ftue.look', el: () => null },
    { key: 'ftue.act', el: () => ui.actionBtn },
    { key: 'ftue.find', el: () => ui.findBtn },
    { key: 'ftue.boat', el: () => null },
  ];
  function ftueGo(i) {
    ftue.step = i;
    ftue.t = 0;
    if (i >= FTUE_STEPS.length) { endFtue(); return; }
    ftue.start = { x: state.pos.x, z: state.pos.z };
    ftue.yaw0 = state.yaw;
    ui.coach(tr(FTUE_STEPS[i].key), FTUE_STEPS[i].el());
    if (i > 0) Audio.play('sfx_sparkle', { vol: 0.5, rate: 1.4 });
  }
  function startFtue() { ftueGo(0); }
  function endFtue() {
    ftue.done = true;
    ftue.step = -1;
    ui.coach(null);
    state.tips.markers = true;
    save();
  }
  /** Advance the tutorial from what the player actually did this frame. */
  function ftueTick(dt, working) {
    if (ftue.done || ftue.step < 0 || state.screen !== 'play') return;
    ftue.t += dt;
    const s = ftue.step;
    if (s === 0 && Math.hypot(state.pos.x - ftue.start.x, state.pos.z - ftue.start.z) > 1.5) ftueGo(1);
    else if (s === 1 && Math.abs(state.yaw - ftue.yaw0) > 0.6) ftueGo(2);
    else if (s === 2 && working) ftueGo(3);
    else if (s === 3 && (ftue.t > 6 || ftue.found)) ftueGo(4);
    else if (s === 4 && ftue.t > 6) ftueGo(5);
  }

  const palette = () => paletteOf(meta, cfg.paintColors);
  const paintColor = () => palette()[state.color] || '#e8f1f2';
  function rebuildPalette() {
    if (state.color >= palette().length) state.color = 0;
    ui.buildPalette(palette(), state.color, (i) => { state.color = i; save(); });
  }
  rebuildPalette();
  function pushMeta() {
    ui.setMeta({ meta, daily: dailyState(meta), rank: rankOf(meta.sold), coins: state.coins });
  }
  function badgeToast(b) {
    ui.showToast(`${b.ic} ${tr('badge.' + b.id)} · +${b.shells} 🐚`);
    Audio.play('sfx_sparkle', { vol: 0.6, rate: 1.3 });
  }
  /** The daily reward pops up by itself once a session, on the main menu, once the tutorial is behind the player. */
  function maybeDaily(delay) {
    if (dailyShown || !ftue.done || !dailyState(meta).due) return;
    dailyShown = true;
    setTimeout(() => { if (state.screen === 'title') { Audio.play('sfx_whoosh', { vol: 0.35 }); ui.showDaily(); } else dailyShown = false; }, delay);
  }

  function selectTool(i) {
    if (i < 0) return;
    if (i !== state.tool) Audio.play('sfx_click', { vol: 0.35 });
    state.tool = i;
    ui.setTool(i, TOOLS[i]);
    haptic.play('tick');
  }
  selectTool(0);

  function setScreen(name) {
    state.screen = name;
    ui.showScreen(name);
    if (H) setMarkersVisible(!MENU_SCREENS.has(name) && name !== 'cutscene');
    input.enabled = name === 'play';
    if (name !== 'play') { input.reset(); Audio.stopLoops(); lib.haptics.stop(); ui.setWorking(false); }
  }

  // beacon to guide the player to the nearest unfinished task
  let beaconT = 0;
  function showCrate(part) {
    let best = null;
    let bd = Infinity;
    for (const [key, g] of Object.entries(H.world.crates)) {
      if (key.split('_')[1] !== part) continue;
      const d = Math.hypot(g.position.x - state.pos.x, g.position.z - state.pos.z);
      if (d < bd) { bd = d; best = g.position; }
    }
    if (!best) return;
    H.beacon.position.set(best.x, 15, best.z);
    H.beacon.visible = true;
    beaconT = 8;
  }

  function findNearest() {
    let best = null;
    let bd = Infinity;
    for (const t of H.tasks) {
      if (isDone(t)) continue;
      const p = H.world.taskAnchor(t);
      const d = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    H.beacon.position.set(best.x, 15, best.z);
    H.beacon.visible = true;
    beaconT = 8;
    haptic.play('tap');
  }

  let summary = summarize(H.tasks);
  let initialHud = true;
  let lastSubmitted = 0;
  let markerT = 0;
  const refreshHud = () => {
    summary = summarize(H.tasks);
    const zoneTools = {};
    for (const z of Object.keys(ZONES)) zoneTools[z] = remainingByTool(H.tasks, z);
    ui.setProgress(summary, state.coins, zoneTools);
    ui.setTitleInfo(state.coins, state.house, summary.pct);
    markerT = 0;
    // supply crates leave once nothing in this house needs their part; staging appears with a finished interior
    if (H.world.updateCrates(H.tasks, initialHud)) {
      H.crateBoxes = H.world.crateBoxes();
      if (state && state.carrying && !H.tasks.some((t) => t.part === state.carrying && t.stage < 2)) {
        state.carrying = null;
        ui.setCarry(null);
      }
    }
    const inside = summary.byZone.dalam;
    H.world.setStaged(!!inside && inside.done === inside.total, initialHud);
    initialHud = false;
    const ceil = H.tasks.filter((t) => t.part === 'ceiling');
    H.world.setInteriorLight(ceil.filter(isDone).length / ceil.length);
  };

  let saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      lib.saveUserGameState({ v: 2, house: state.house, tasks: serialize(H.tasks), coins: state.coins, won: state.won, colorIdx: state.color, paint: paintColor(), meta, gfx, lang: state.lang || null, ftue: ftue.done, prefs: { ...prefs, markers: state.markersOn } }).catch(() => {});
    }, 1200);
  }

  function checkZones() {
    for (const z of Object.keys(ZONES)) {
      const d = summary.byZone[z];
      if (d && d.done === d.total && !state.zonesDone.has(z)) {
        state.zonesDone.add(z);
        ui.showToast(tr('toast.zone', zoneName(z)));
        if (summary.pct < 100) ui.offerShare({ kind: 'zone', zone: z });
      }
    }
    const hulls = H.tasks.filter((t) => t.kind === 'hull');
    if (hulls.length && !state.boatDone && hulls.every(isDone)) {
      state.boatDone = true;
      ui.showToast(tr('done.hull'));
      Audio.play('sfx_fanfare', { vol: 0.6 });
      if (summary.pct < 100) ui.offerShare({ kind: 'boat' });
    }
    const m = Math.floor(summary.pct / 25) * 25;
    if (m > state.milestone && summary.pct < 100) {
      state.milestone = m;
      ui.showToast(tr('toast.milestone', m));
      submitScore();
      Audio.play('sfx_sparkle', { vol: 0.8, rate: 1.2 });
    }
    if (summary.pct === 100 && !state.won) {
      state.won = true;
      H.world.setSold(true);
      // sold: the proceeds join the player's lifetime earnings (the leaderboard score)
      const sale = 300 + H.tasks.length * 12 + state.house * 40;
      state.coins += sale;
      refreshHud();
      const winSale = sale;
      const career = recordSale(meta, state.house, sale);
      const winBadges = evalBadges(meta, state.coins);
      if (career.unlocked.some((u) => u.kind === 'paint')) rebuildPalette();
      pushMeta();
      save();
      submitScore();
      // before / after showcase, then the sale card
      Audio.play('sfx_sparkle', { vol: 0.8 });
      startCutscene(() => {
        Audio.play('sfx_fanfare');
        Audio.play('sfx_cash', { vol: 0.8 });
        haptic.play('success');
        ui.setWin({ sale: winSale, total: state.coins, shot: winShot, split: winSplit, shells: career.shells + winBadges.reduce((a, b) => a + b.shells, 0), rankUp: career.rankUp, badges: winBadges });
        setScreen('win');
      });
    }
  }

  function addCoins(n) {
    if (!n) return;
    state.coins += n;
    floatText(ui.floatLayer, `+$${n}`);
    Audio.play('sfx_cash', { vol: 0.7 });
    ui.coins.classList.remove('bump');
    void ui.coins.offsetWidth;
    ui.coins.classList.add('bump');
  }

  // load saved progress
  lib.getUserGameState().then((r) => {
    const s = r && r.state;
    if (!s || (s.v !== 1 && s.v !== 2)) return;
    // settings first: they apply even when the progress below starts a new harbor
    if (s.lang && STR[s.lang] && s.lang !== getLang()) { state.lang = s.lang; setLang(s.lang); relabelAll(); }
    if (s.gfx && GFX[s.gfx] && s.gfx !== gfx) applyQuality(s.gfx);
    if (s.prefs) { for (const k of ['music', 'sfx', 'look']) if (typeof s.prefs[k] === 'number') prefs[k] = s.prefs[k]; if (typeof s.prefs.vibrate === 'boolean') prefs.vibrate = s.prefs.vibrate; if (typeof s.prefs.markers === 'boolean') { state.markersOn = s.prefs.markers; H.markers.enabled = state.markersOn; } }
    syncSettings();
    // older saves with progress skip the tutorial
    if (s.ftue || (s.ftue == null && (s.coins > 0 || s.house > 1))) { ftue.done = true; if (ftue.step >= 0) endFtue(); }
    state.coins = s.coins || 0;
    lastSubmitted = state.coins;
    meta = loadMeta(s.meta, { house: s.house, won: s.won });
    evalBadges(meta, state.coins); // older saves earn what they already deserve, quietly
    if (s.colorIdx != null) state.color = s.colorIdx;
    if (s.paint) { const k = palette().indexOf(s.paint); if (k >= 0) state.color = k; }
    rebuildPalette();
    pushMeta();
    maybeDaily(900);
    const house = s.v === 2 ? s.house || 1 : 1;
    if (s.won) {
      // the last property was already sold: carry on with the next one
      enterHouse(house + 1);
      save();
      return;
    }
    if (house !== state.house) enterHouse(house);
    restore(H.tasks, s.tasks);
    for (const t of H.tasks) H.world.refresh(t, true);
    initialHud = true;
    refreshHud();
    for (const [z] of Object.entries(ZONES)) if (summary.byZone[z]?.done === summary.byZone[z]?.total) state.zonesDone.add(z);
    { const hs = H.tasks.filter((t) => t.kind === 'hull'); state.boatDone = hs.length > 0 && hs.every(isDone); }
    state.milestone = Math.floor(summary.pct / 25) * 25;
  }).catch(() => {});

  /** Switch to property n and put the player at its gate. */
  function enterHouse(n) {
    state.house = n;
    buildHouse(n);
    H.markers.enabled = state.markersOn;
    state.won = false;
    state.zonesDone = new Set();
    state.boatDone = false;
    state.milestone = 0;
    state.carrying = null;
    state.target = null;
    state.pos = { x: PLAYER_START.x, z: PLAYER_START.z };
    state.yaw = PLAYER_START.yaw;
    state.pitch = -0.08;
    ui.setCarry(null);
    initialHud = true;
    refreshHud();
  }

  /**
   * Start over right here, without reloading the page (a sandboxed frame may refuse to reload) and without waiting
   * on the network: wipe progress, rebuild the first house, and save the fresh state over the old one.
   */
  function restartGame() {
    ui.fade(true);
    setTimeout(() => {
      state.coins = 0;
      state.color = 0;
      state.markersOn = true;
      state.tips = {};
      rebuildPalette();
      syncSettings();
      enterHouse(1);
      selectTool(0);
      setScreen('play');
      save(); // overwrites the old save with the fresh start
      setTimeout(() => ui.fade(false), 120);
    }, 450);
  }

  // after a sale the screen fades and the next property is waiting at the gate
  function nextHouse() {
    ui.fade(true);
    setTimeout(() => {
      enterHouse(state.house + 1);
      setScreen('play');
      save();
      setTimeout(() => ui.fade(false), 120);
    }, 650);
  }

  /** Build the run-down version of the current house beside the restored one and play the wipe. */
  function startCutscene(done) {
    const variant = houseVariant(state.house);
    const scene = new THREE.Scene();
    const world = new World(scene, variant);
    world.addTasks(buildTaskSpecs(variant.seed, state.house).map(makeTask));
    world.setDayPhase(dayPhase);
    H.world.update(1); // settle any running pop / fly-off animations in the finished house
    cut = new Cutscene(camera, scene, H.scene);
    winShot = null;
    setMarkersVisible(false);
    cutDone = () => {
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      renderer.renderLists.dispose();
      done();
    };
    renderer.shadowMap.autoUpdate = true; // two scenes, two suns: keep both shadow maps live while it plays
    setScreen('cutscene');
    Audio.play('sfx_whoosh', { vol: 0.7 });
  }

  function endCutscene() {
    cut = null;
    setMarkersVisible(true);
    renderer.shadowMap.autoUpdate = false;
    H.world.shadowDirty = true;
    const d = cutDone;
    cutDone = null;
    if (d) d();
  }

  // global leaderboard: score = lifetime earnings
  async function submitScore() {
    const score = Math.floor(state.coins);
    if (score <= lastSubmitted) return;
    lastSubmitted = score;
    try { await lib.addPlayerScoreToLeaderboard(score, 10); } catch (e) { /* not saved / offline */ }
  }
  // Share-card camera angles: the dry-docked boat, each work zone and a wide establishing shot.
  const SHARE_VIEWS = {
    boat: { pos: [5.6, 2.7, -16.6], look: [0, 1.0, -12.3] },
    depan: { pos: [-7, 3.4, 18.5], look: [0, 1.8, 5] },
    belakang: { pos: [5.6, 2.7, -16.6], look: [0, 1.0, -12.3] },
    dalam: { pos: [-5.4, 1.75, 4.9], look: [2.8, 1.0, 0.8] },
    wide: { pos: [8, 3.0, 18.5], look: [0, 1.8, 3] },
  };
  const shareCam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  const setMarkersVisible = (on) => { for (const g of Object.values(H.markers.groups)) g.pts.visible = on; };
  /** Render one clean frame (no job markers) from a share angle and copy it before the browser clears it. */
  function shotFrom(view) {
    const v = SHARE_VIEWS[view] || SHARE_VIEWS.wide;
    shareCam.fov = camera.fov;
    shareCam.aspect = camera.aspect;
    shareCam.position.set(...v.pos);
    shareCam.lookAt(...v.look);
    shareCam.updateProjectionMatrix();
    shareCam.updateMatrixWorld();
    const beacon = H.beacon.visible;
    H.beacon.visible = false;
    setMarkersVisible(false);
    renderer.render(H.scene, shareCam);
    const shot = grabFrame(renderer.domElement);
    setMarkersVisible(!MENU_SCREENS.has(state.screen));
    H.beacon.visible = beacon;
    return shot;
  }

  /** Share an epic moment through Astrocade's share sheet. Called from the player's tap. */
  function shareMoment(moment) {
    if (!lib.share) return;
    const kind = moment.kind || moment;
    let shot = null;
    let card;
    if (kind === 'win' && winShot) {
      card = makeCard({ shot: winShot, split: winSplit, labels: { before: tr('cut.before'), after: tr('cut.after') },
        headline: tr('share.winTitle', state.house), sub: `💰 ${money(state.coins)}` });
    } else {
      // a fresh, clean frame of the moment: render and copy with no await in between
      shot = shotFrom(kind === 'boat' ? 'boat' : kind === 'zone' ? moment.zone : 'wide');
      if (kind === 'board') {
        card = makeCard({ shot, badge: lastRank ? `🏆 #${lastRank}` : '🏆', headline: lastRank ? tr('share.boardTitle', lastRank) : tr('share.boardNoRank'), sub: `💰 ${money(state.coins)}` });
      } else if (kind === 'boat') {
        card = makeCard({ shot, badge: '⛵✨', headline: tr('share.boatTitle'), sub: `💰 ${money(state.coins)}` });
      } else if (kind === 'zone') {
        card = makeCard({ shot, badge: '⚓✨', headline: tr('share.zoneTitle', zoneName(moment.zone)), sub: `💰 ${money(state.coins)}` });
      } else {
        card = makeCard({ shot, headline: tr('share.winTitle', state.house), sub: `💰 ${money(state.coins)}` });
      }
    }
    const title = kind === 'board' && lastRank ? tr('share.boardTitle', lastRank)
      : kind === 'board' ? tr('share.boardNoRank')
      : kind === 'boat' ? tr('share.boatTitle')
      : kind === 'zone' ? tr('share.zoneTitle', zoneName(moment.zone))
      : tr('share.winTitle', state.house);
    Audio.play('sfx_click', { vol: 0.5 });
    haptic.play('tick');
    Promise.resolve(lib.share({ image: card, title: title.slice(0, 48), description: tr('share.desc').slice(0, 120), text: tr('share.text').slice(0, 140) })).catch(() => {});
  }

  async function openBoard() {
    ui.showBoard(null);
    try {
      await submitScore();
      const r = await lib.getTopNEntriesFromLeaderboard(10);
      lastRank = (r && r.userRank) || null;
      ui.showBoard((r && r.entries) || [], r && r.userRank, state.coins);
    } catch (e) {
      ui.showBoard([], null, state.coins);
    }
  }

  let lastAimKey = '';
  let lastHit = null;
  let lastAimHouse = null;
  const ray = new THREE.Raycaster();
  ray.far = REACH;
  const center = new THREE.Vector2(0, 0);

  frameHooks.push((dt) => {
    if (H.beacon.visible) {
      beaconT -= dt;
      H.beacon.material.opacity = 0.25 + Math.sin(performance.now() / 200) * 0.12;
      if (beaconT <= 0) H.beacon.visible = false;
    }
    if (state.screen !== 'play' && !MENU_SCREENS.has(state.screen)) return;
    if (MENU_SCREENS.has(state.screen)) {
      // main menu: a slow cinematic orbit around the harbor, rising and dipping a little
      const k = performance.now() / 1000 * (Math.PI * 2 / 80) + 0.6;
      const r = 24 + Math.sin(k * 2) * 2.5;
      camera.position.set(Math.sin(k) * r, 6.5 + Math.sin(k * 3) * 1.2, Math.cos(k) * r);
      camera.lookAt(0, 3.2, 0);
      return;
    }
    // look
    const sens = 0.0045 * (cfg.player.lookSensitivity || 1) * prefs.look;
    const l = input.consumeLook();
    state.yaw -= l.x * sens;
    state.pitch = Math.max(-1.35, Math.min(1.35, state.pitch - l.y * sens));
    // move
    const mv = input.moveVector();
    const speed = cfg.player.moveSpeed || 3.6;
    const sy = Math.sin(state.yaw);
    const cy = Math.cos(state.yaw);
    state.pos.x += (-sy * mv.y + cy * mv.x) * speed * dt;
    state.pos.z += (-cy * mv.y - sy * mv.x) * speed * dt;
    resolveCircle(state.pos, 0.3, H.colliders);
    resolveCircle(state.pos, 0.3, H.crateBoxes);
    clampToRect(state.pos, LOT, 0.45);
    const moving = Math.hypot(mv.x, mv.y) > 0.1;
    if (moving) {
      const before = Math.sin(state.bob);
      state.bob += dt * 9 * Math.hypot(mv.x, mv.y);
      // a footstep at each low point of the head bob: grass outside, boards indoors
      if (before > 0 !== Math.sin(state.bob) > 0) {
        const inside = zoneAt(state.pos.x, state.pos.z) === 'dalam';
        Audio.play(inside ? 'sfx_step_wood' : 'sfx_step_grass', { vol: inside ? 0.35 : 0.45, minGap: 0.18 });
      }
    }
    Audio.ambience(zoneAt(state.pos.x, state.pos.z) === 'dalam' ? 0.3 : 1);
    Audio.harborCalls(dt, H.world.day ? H.world.day.night : 0);
    ui.setWalking(moving);
    camera.position.set(state.pos.x, EYE + Math.sin(state.bob) * 0.035, state.pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0);
    camera.updateMatrixWorld();

    // job markers & the "what's left here" strip
    markerT -= dt;
    H.markers.animate(performance.now() / 1000);
    if (markerT <= 0) {
      markerT = 0.4;
      H.markers.update(H.tasks, H.world, state.pos, state.target && state.target.id);
      const zone = zoneAt(state.pos.x, state.pos.z);
      ui.setObjectives(zoneName(zone), remainingByTool(H.tasks, zone));
    }

    // picked-up items fly to just below and right of the view, where the hand is
    H.world.collectTo.set(0.35, -0.55, -0.6).applyQuaternion(camera.quaternion).add(camera.position);

    // aim: only re-cast when the view moved, something changed, or the player is working
    const aimKey = `${state.pos.x.toFixed(3)},${state.pos.z.toFixed(3)},${state.yaw.toFixed(4)},${state.pitch.toFixed(4)},${state.bob.toFixed(2)}`;
    if (aimKey !== lastAimKey || input.action || H.world.targetsDirty || H !== lastAimHouse) {
      ray.setFromCamera(center, camera);
      lastHit = ray.intersectObjects(H.world.getTargets(H.tasks), false)[0];
      lastAimKey = aimKey;
      lastAimHouse = H;
    }
    const hit = lastHit;
    const t = hit && hit.object.userData.taskId ? H.byId.get(hit.object.userData.taskId) : null;
    const crateKey = hit && !t ? hit.object.userData.crate : null;
    state.target = t;
    const tool = TOOLS[state.tool];
    const action = input.action;
    const pressed = action && !state.wasAction;
    state.wasAction = action;
    let working = false;

    if (crateKey) {
      const part = crateKey.split('_')[1];
      ui.setTarget({ label: `📦 ${partName(part)}`, tool: null, state: 'crate' });
      if (pressed) {
        state.carrying = part;
        ui.setCarry(partName(part));
        selectTool(TOOLS.indexOf('hammer'));
        Audio.play('sfx_box', { vol: 0.9 });
        haptic.play('tap');
        floatText(ui.floatLayer, `📦 ${partName(part)}`, 'part');
      }
    } else if (t) {
      const ctx = { carrying: state.carrying, color: paintColor(), speed: cfg.work.speed || 1 };
      const need = neededTool(t, ctx);
      const label = t.kind === 'part' ? partName(t.part) : tr(`target.${t.v === 'leaves' ? 'leaves' : t.kind}`);
      let st = need === tool ? 'ok' : 'swap';
      if (need === 'hammer' && tool === 'hammer' && state.carrying !== t.part) st = 'needPart';
      if (!need) {
        // finished jobs say so plainly; only a roller loaded with a different colour offers a repaint
        const repaint = (t.kind === 'wall' || t.kind === 'hull') && tool === 'roller' && paintColor() !== t.color;
        if (repaint) ui.setTarget({ label: tr('repaint'), tool: 'roller', state: 'ok', progress: t.progress });
        else ui.setTarget({ label: t.kind === 'part' ? tr('done.part', partName(t.part)) : tr(`done.${t.kind}`), tool: null, state: 'done' });
      } else ui.setTarget({ label: st === 'needPart' ? `📦 ${partName(t.part)}?` : label, tool: need, state: st, progress: t.progress, step: Math.min(t.stage, stepsOf(t).length - 1), steps: stepsOf(t).length });
      const c = check(t, tool, ctx);
      let res = null;
      if (action && (c.status === 'ok' || c.status === 'repaint')) {
        const speed = cfg.work.speed || 1;
        if (c.mode === 'area') {
          // the surface is only worked where the player aims: sweep across it to finish
          const amount = dt * speed * BRUSH_RATE[tool];
          let cov = 0;
          if (t.kind === 'grass') cov = H.world.mowAt(t, groundPoint(hit.point, ray.ray.direction), 1.2, amount);
          else if (t.kind === 'stain') cov = H.world.brushStain(t, hit.uv, amount);
          else if (t.kind === 'hull') cov = H.world.brushHull(t, hit.uv, tool, amount, paintColor());
          else cov = H.world.brushWall(t, hit.uv, tool, amount, paintColor());
          res = cover(t, cov, ctx);
          working = true;
          feedback(tool, hit.point, dt, pressed);
          if (!state.tips.area && t.progress > 0.04) {
            state.tips.area = true;
            ui.showToast(tr('tip.sweep'));
          }
        } else if (c.mode === 'strike') {
          // one blow per swing; holding keeps swinging
          state.swingT -= dt * speed;
          if (pressed || state.swingT <= 0) {
            state.swingT = SWING;
            res = strike(t, ctx);
            strikeFx(tool, hit.point, res, t);
          }
        } else {
          res = workOn(t, tool, dt, ctx);
          working = true;
        }
        H.world.refresh(t, false, paintColor());
      } else if (action && pressed && c.status === 'wrongTool') {
        // wrong tool in hand: just swap to the right one, keep holding to work
        selectTool(TOOLS.indexOf(c.need));
      } else if (action && pressed && c.status === 'needPart') {
        // no replacement in hand: point at the nearest crate that has one
        res = c;
        showCrate(t.part);
        ui.showToast(tr('toast.fetch', partName(t.part)));
      }
      if (res) {
        if (res.status === 'stepComplete') {
          addCoins(res.reward);
          if (tool === 'hand') { Audio.play(t.v === 'leaves' ? 'sfx_leaves' : 'sfx_pickup'); haptic.play('tap'); ui.grab(); }
          if (!res.done) {
            const next = neededTool(t, ctx);
            if (t.kind === 'part' && state.carrying !== t.part) ui.showToast(tr('toast.fetch', partName(t.part)));
            else if (next) ui.showToast(tr('toast.next', toolName(next)));
          }
          if (res.done) {
            meta.tasks++;
            for (const b of evalBadges(meta, state.coins)) setTimeout(() => badgeToast(b), 1400);
            Audio.play('sfx_sparkle', { vol: 0.6 });
            H.fx.burst(hit.point, 0xfff1a8, 40, { speed: 2, up: 3, gravity: 2, life: 1 });
            if (tool !== 'hand') haptic.play('success');
          }
          refreshHud();
          checkZones();
          save();
        } else if (res.status === 'repainted') {
          Audio.play('sfx_sparkle', { vol: 0.5 });
          H.fx.burst(hit.point, paintColor(), 30, { speed: 2, up: 2.5 });
          save();
        } else if (res.status === 'wrongTool' || res.status === 'needPart') {
          ui.pulseChip();
          haptic.play('error');
        }
      } else if (pressed && !need) {
        ui.pulseChip();
      }
    } else {
      ui.setTarget(null);
    }
    H.world.flushSurfaces();
    input.endFrame();
    ui.setWorking(working || (action && !t && !crateKey && !['crowbar', 'hammer'].includes(tool)));
    ftueTick(dt, working && t && t.progress > 0);
    // continuous work sounds follow the tool actually biting into a surface
    Audio.mower(working && tool === 'mower');
    Audio.loop('loop_scrape', working && tool === 'scraper', 0.55);
    Audio.loop('loop_scrub', working && tool === 'sponge', 0.6);
    Audio.loop('loop_roller', working && tool === 'roller', 0.9);
    if (working && tool === 'mower') {
      // keep the engine rumble alive without re-sending it every frame
      state.rumbleT = (state.rumbleT || 0) - dt;
      if (!state.wasMowing || state.rumbleT <= 0) { haptic.start({ intensity: 0.35, sharpness: 0.3 }); state.rumbleT = 1.5; }
    } else if (state.wasMowing) lib.haptics.stop();
    state.wasMowing = working && tool === 'mower';
  });

  // continue the aim ray down to clump height so mowing follows where the player looks
  function groundPoint(p, dir) {
    if (dir.y > -0.05) return p;
    const k = (0.3 - p.y) / dir.y;
    return { x: p.x + dir.x * k, z: p.z + dir.z * k };
  }

  function strikeFx(tool, p, res, t) {
    ui.swing();
    if (tool === 'crowbar') {
      // a different creak / crack each blow, and debris falling when the piece finally comes off
      let k;
      do { k = PRY_SOUNDS[Math.floor(Math.random() * PRY_SOUNDS.length)]; } while (k === state.lastPry && PRY_SOUNDS.length > 1);
      state.lastPry = k;
      Audio.play(k, { vol: 0.9, rate: 0.95 + Math.random() * 0.1 });
      if (t && t.part === 'window') Audio.play('sfx_glass', { vol: 0.4 });
      if (res.status === 'stepComplete') Audio.play('sfx_debris', { vol: 0.85 });
      haptic.play(res.status === 'stepComplete' ? 'thud' : 'tap');
      H.fx.burst(p, 0x8a6a48, res.status === 'stepComplete' ? 30 : 14, { speed: 2.2, up: 2.6 });
    } else {
      Audio.play('sfx_hammer');
      haptic.play(res.status === 'stepComplete' ? 'thud' : 'tap');
      H.fx.burst(p, 0xffe0a0, 8, { speed: 1.8, up: 1.5, life: 0.4 });
      H.fx.burst(p, 0xc9a27a, 6, { speed: 1.2, up: 1.2 });
    }
  }

  function feedback(tool, p, dt, first) {
    state.fxT -= dt;
    state.sfxT -= dt;
    if (state.fxT <= 0) {
      state.fxT = 0.06;
      const col = tool === 'roller' ? paintColor() : PARTICLE_COLOR[tool] || 0xffffff;
      if (tool === 'sponge') {
        // soapy water: drips fall, a few bubbles drift up and pop
        H.fx.burst(p, col, 3, { speed: 0.5, up: 0.4, gravity: 7, life: 0.7 });
        H.bubbles.burst(p, 0xf2fbff, 2, { speed: 0.25, up: 0.5, gravity: -0.35, life: 1.3, spread: 0.3, colors: [0xf2fbff, 0xcdeeff, 0xffe9fb] });
      } else if (tool === 'scraper') {
        // old paint curls off in flakes: the boat's faded teal or the boathouse's chalky white
        const t = state.target;
        const flakes = t && t.kind === 'hull' ? [0x3d6d7c, 0x5f8f99, 0xd9d2c0] : [0xe8e2d4, 0xcfc6b2, 0x9aa7a8];
        H.fx.burst(p, col, 4, { speed: 1.1, up: 1.2, gravity: 5, life: 1, colors: flakes });
      } else H.fx.burst(p, col, tool === 'mower' ? 6 : 3, { speed: tool === 'mower' ? 2 : 1, up: tool === 'mower' ? 2.5 : 1 });
    }
    // a crisp accent on the first touch; the steady sound is the tool's loop
    if (first) {
      const s = { scraper: ['sfx_scrape', 0.6], sponge: ['sfx_scrub', 0.6], roller: ['sfx_paint', 1.2] }[tool];
      if (s) Audio.play(s[0], { vol: s[1] });
    }
  }

  refreshHud();
  pushMeta();
  setScreen('title');
  requestAnimationFrame(loop);
}

// The platform boots the game by calling window.run(mode); publishing bundles
// game.js into an IIFE, so run must be assigned to window explicitly.
window.run = run;
