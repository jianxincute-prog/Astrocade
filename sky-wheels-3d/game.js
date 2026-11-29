/**
 * Sky Wheels 3D — Main Entry Point
 *
 * Endless 3D physics-based wheelchair sky-parkour arcade game.
 * Roll, balance, jump, and boost across randomly generated floating wooden planks
 * while dodging absurd obstacles high above the clouds.
 */

import { generateNextSegment, FTUE_GAP, FRAGILE_DELAY } from './src/courseGenerator.js';
import {
  clamp,
  computeTargetSpeed,
  computeSteering,
  computeScore,
  evaluateSegmentSupport,
  windPushAt,
} from './src/physicsMath.js';
import { createAudioManager } from './src/audio.js';
import { createWheelchairRig } from './src/wheelchairRig.js';
import { createWorld3D } from './src/world3d.js';
import { startEditMode } from './src/editMode.js';
import { LANGS, createI18n } from './src/i18n.js';
import { createMetaUi, renderLeaderboardRows } from './src/metaUi.js';
import { cleanRank, rankOutsideList } from './src/leaderboard.js';
import {
  CHECKPOINT_BONUS_COINS,
  REVIVE_COST,
  applyRunStats,
  buySkin,
  claimMission,
  claimableCount,
  getSkin,
  normalizeProgress,
} from './src/progression.js';
import {
  QUALITY_SETTINGS,
  AUTO_DOWNGRADE_FPS,
  createFpsMonitor,
  detectInitialTier,
  isValidSetting,
  isValidTier,
  stepDown,
} from './src/quality.js';

let cleanupCurrentRun = null;
const i18n = createI18n('en');

function createUI() {
  const el = {
    hud: document.getElementById('hud'),
    hudScore: document.getElementById('hud-score'),
    hudCoins: document.getElementById('hud-coins'),
    btnMute: document.getElementById('btn-mute'),
    btnHelp: document.getElementById('btn-help'),
    touchControls: document.getElementById('touch-controls'),
    btnJump: document.getElementById('btn-jump'),
    btnBoost: document.getElementById('btn-boost'),
    startScreen: document.getElementById('start-screen'),
    titleImg: document.getElementById('title-img'),
    startBest: document.getElementById('start-best'),
    btnPlay: document.getElementById('btn-play'),
    gameoverScreen: document.getElementById('gameover-screen'),
    goScore: document.getElementById('go-score'),
    goBest: document.getElementById('go-best'),
    goLb: document.getElementById('go-lb'),
    btnRestart: document.getElementById('btn-restart'),
    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    editBar: document.getElementById('edit-bar'),
    btnEditChair: document.getElementById('btn-edit-chair'),
    btnEditShirt: document.getElementById('btn-edit-shirt'),
    ftueHint: document.getElementById('ftue-hint'),
    btnSettings: document.getElementById('btn-settings'),
    btnLang: document.getElementById('btn-lang'),
    langModal: document.getElementById('lang-modal'),
    langList: document.getElementById('lang-list'),
    btnCloseLang: document.getElementById('btn-close-lang'),
    btnPause: document.getElementById('btn-pause'),
    goRank: document.getElementById('go-rank'),
    btnLeaderboard: document.getElementById('btn-leaderboard'),
    lbModal: document.getElementById('lb-modal'),
    lbFull: document.getElementById('lb-full'),
    lbNote: document.getElementById('lb-note'),
    lbMe: document.getElementById('lb-me'),
    btnCloseLb: document.getElementById('btn-close-lb'),
    joystick: document.getElementById('joystick'),
    joyKnob: document.getElementById('joy-knob'),
    hudCombo: document.getElementById('hud-combo'),
    comboFill: document.getElementById('combo-fill'),
    toast: document.getElementById('toast'),
    menuCoins: document.getElementById('menu-coins'),
    btnShop: document.getElementById('btn-shop'),
    btnMissions: document.getElementById('btn-missions'),
    missionDot: document.getElementById('mission-dot'),
    shopModal: document.getElementById('shop-modal'),
    missionsModal: document.getElementById('missions-modal'),
    btnCloseShop: document.getElementById('btn-close-shop'),
    btnCloseMissions: document.getElementById('btn-close-missions'),
    goCoins: document.getElementById('go-coins'),
    goMission: document.getElementById('go-mission'),
    btnGoShop: document.getElementById('btn-go-shop'),
    btnShare: document.getElementById('btn-share'),
    reviveScreen: document.getElementById('revive-screen'),
    reviveFill: document.getElementById('revive-fill'),
    reviveCost: document.getElementById('revive-cost'),
    btnRevive: document.getElementById('btn-revive'),
    btnReviveSkip: document.getElementById('btn-revive-skip'),
    pauseScreen: document.getElementById('pause-screen'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseHome: document.getElementById('btn-pause-home'),
    btnMenuHelp: document.getElementById('btn-menu-help'),
    btnMenuMute: document.getElementById('btn-menu-mute'),
    btnHome: document.getElementById('btn-home'),
    settingsModal: document.getElementById('settings-modal'),
    segQuality: document.getElementById('seg-quality'),
    btnSetMute: document.getElementById('btn-set-mute'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
  };

  const titleAsset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset('title_art') : null;
  if (titleAsset && titleAsset.url && el.titleImg) {
    el.titleImg.src = titleAsset.url;
  }

  return {
    el,
    showStart(bestScore) {
      el.startScreen.classList.remove('hidden');
      el.gameoverScreen.classList.add('hidden');
      el.hud.classList.add('hidden');
      el.touchControls.classList.add('hidden');
      el.editBar.classList.add('hidden');
      el.ftueHint.classList.add('hidden');
      el.toast.classList.add('hidden');
      el.hudCombo.classList.add('hidden');
      el.reviveScreen.classList.add('hidden');
      el.pauseScreen.classList.add('hidden');
      if (bestScore > 0) {
        el.startBest.textContent = i18n.t('best', { n: bestScore });
        el.startBest.classList.remove('hidden');
      } else {
        el.startBest.classList.add('hidden');
      }
    },
    showPlaying() {
      el.startScreen.classList.add('hidden');
      el.gameoverScreen.classList.add('hidden');
      el.editBar.classList.add('hidden');
      el.hud.classList.remove('hidden');
      el.touchControls.classList.remove('hidden');
    },
    showGameOver(score, bestScore, lbEntries, extras = {}) {
      el.reviveScreen.classList.add('hidden');
      el.pauseScreen.classList.add('hidden');
      el.toast.classList.add('hidden');
      el.hudCombo.classList.add('hidden');
      el.goCoins.textContent = `+${extras.coinsEarned || 0} 🪙`;
      el.goCoins.classList.toggle('hidden', !extras.coinsEarned);
      el.goMission.classList.toggle('hidden', !extras.missionDone);
      el.hud.classList.add('hidden');
      el.touchControls.classList.add('hidden');
      el.ftueHint.classList.add('hidden');
      el.btnJump.classList.remove('pulse');
      el.gameoverScreen.classList.remove('hidden');
      el.goScore.textContent = String(score);
      el.goBest.textContent = i18n.t('best', { n: bestScore });
      // Player's rank (even when outside the rows shown) plus the top 3, own row highlighted
      const rank = cleanRank(extras.userRank);
      el.goRank.textContent = rank ? `🏆 ${i18n.t('rank_you', { n: rank })}` : '';
      el.goRank.classList.toggle('hidden', !rank);
      if (lbEntries && lbEntries.length > 0) {
        renderLeaderboardRows(el.goLb, lbEntries, rank, 3, i18n);
        el.goLb.classList.remove('hidden');
      } else {
        el.goLb.classList.add('hidden');
      }
    },
    setLangButtons(lang) {
      el.langList.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('on', b.dataset.lang === lang);
      });
    },
    showShopMode(on) {
      el.startScreen.classList.toggle('hidden', on);
      if (on) el.gameoverScreen.classList.add('hidden');
    },
    setQualityButtons(setting) {
      el.segQuality.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('on', b.dataset.q === setting);
      });
    },
    setMuteIcons(muted) {
      el.btnMute.textContent = muted ? '🔇' : '🔊';
      el.btnMenuMute.textContent = muted ? '🔇' : '🔊';
      el.btnSetMute.textContent = i18n.t(muted ? 'off' : 'on');
      el.btnSetMute.classList.toggle('on', !muted);
    },
    setWallet(n) {
      el.menuCoins.textContent = String(n);
    },
    setMissionDot(on) {
      el.missionDot.classList.toggle('hidden', !on);
    },
    toast(text, ms = 1400) {
      el.toast.textContent = text;
      el.toast.classList.remove('hidden');
      // restart the pop animation
      el.toast.style.animation = 'none';
      void el.toast.offsetWidth;
      el.toast.style.animation = '';
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
    },
    setCombo(active, frac) {
      el.hudCombo.classList.toggle('hidden', !active);
      if (active) el.comboFill.style.transform = `scaleX(${clamp(frac, 0, 1)})`;
    },
    showRevive(show, cost) {
      if (cost !== undefined) el.reviveCost.textContent = String(cost);
      el.reviveScreen.classList.toggle('hidden', !show);
      if (show) {
        el.hud.classList.add('hidden');
        el.touchControls.classList.add('hidden');
      }
    },
    setReviveProgress(frac) {
      el.reviveFill.style.transform = `scaleX(${clamp(frac, 0, 1)})`;
    },
    showPause(show) {
      el.pauseScreen.classList.toggle('hidden', !show);
    },
    setHint(text) {
      el.ftueHint.textContent = text || '';
      el.ftueHint.classList.toggle('hidden', !text);
    },
    pulseButton(btn, on) {
      btn.classList.toggle('pulse', !!on);
    },
    showEditOverlay(visible) {
      el.startScreen.classList.add('hidden');
      el.gameoverScreen.classList.add('hidden');
      el.hud.classList.add('hidden');
      el.touchControls.classList.add('hidden');
      el.editBar.classList.toggle('hidden', !visible);
    },
    updateHud(score, coins) {
      el.hudScore.textContent = String(score);
      el.hudCoins.textContent = String(coins);
    },
    bindEditButtons({ onCycleChair, onCycleShirt }) {
      el.btnEditChair.onclick = onCycleChair;
      el.btnEditShirt.onclick = onCycleShirt;
    },
  };
}

// FTUE copy (kept in one place so it can be localised later).
const IS_TOUCH =
  typeof lib !== 'undefined' && lib.shouldUseTouchControls
    ? lib.shouldUseTouchControls()
    : 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const ftueText = (stage) => i18n.t(`ftue_${stage}_${IS_TOUCH ? 'touch' : 'key'}`);

// Applies the current language to all static text; RTL only mirrors text panels, never the
// HUD or the touch buttons, so thumb positions stay the same in every language.
function applyLanguage() {
  document.documentElement.lang = i18n.lang;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = i18n.t(node.dataset.i18n);
  });
  document.querySelectorAll('.rtl-aware').forEach((node) => {
    node.dir = i18n.rtl ? 'rtl' : 'ltr';
  });
}

function createLoading() {
  const root = document.getElementById('loading-screen');
  const fill = document.getElementById('load-fill');
  const chair = document.getElementById('load-chair');
  const track = document.getElementById('load-track');
  let shownAt = performance.now();
  return {
    show() {
      shownAt = performance.now();
      root.classList.remove('hidden', 'fade');
      this.set(0);
    },
    set(p) {
      const v = clamp(p, 0, 1);
      fill.style.transform = `scaleX(${v})`;
      chair.style.transform = `translateX(${v * (track.clientWidth || 480)}px)`;
    },
    // Keeps the screen up for at least 0.8s so it never flashes.
    async hide() {
      this.set(1);
      const wait = Math.max(0, 800 - (performance.now() - shownAt));
      await new Promise((r) => setTimeout(r, wait));
      root.classList.add('fade');
      setTimeout(() => root.classList.add('hidden'), 400);
    },
  };
}

function withTimeout(promise, ms, fallback) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

// Saved player state; empty object when offline or slow so the game still boots.
async function loadSavedState() {
  if (typeof lib === 'undefined' || !lib.getUserGameState) return {};
  try {
    const res = await withTimeout(lib.getUserGameState(), 4000, null);
    return (res && res.state) || {};
  } catch {
    return {};
  }
}

// Preloads images and audio; progress 0..1. Hard cap 8s so a bad network never hangs the boot.
async function preloadAssets(audio, onProgress) {
  const imageIds = ['title_art', 'wood_plank_tex'];
  const total = imageIds.length + 1;
  let done = 0;
  const bump = () => onProgress(Math.min(1, ++done / total));
  const images = imageIds.map(
    (id) =>
      new Promise((resolve) => {
        const asset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset(id) : null;
        if (!asset || !asset.url) {
          bump();
          return resolve();
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = img.onerror = () => {
          bump();
          resolve();
        };
        img.src = asset.url;
      })
  );
  const sounds = audio.preload().then(bump);
  await withTimeout(Promise.all([...images, sounds]), 8000, null);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function run(mode = 'play') {
  const loading = createLoading();
  loading.show();
  if (window.__libsReady) {
    await window.__libsReady;
  }
  loading.set(0.2);
  if (cleanupCurrentRun) {
    cleanupCurrentRun();
    cleanupCurrentRun = null;
  }

  const cfg = window.gameConfig || {};
  cfg.settings = cfg.settings || {
    baseSpeed: 14,
    maxSpeed: 26,
    plankWidth: 5.2,
    gravity: 26,
    obstacleDensity: 0.65,
    skyTheme: 'sunny',
    autoBiome: true,
  };
  cfg.editor = cfg.editor || {
    startOffsetX: 0,
    wheelchairColor: '#ff4757',
    shirtColor: '#2ed573',
  };
  window.gameConfig = cfg;

  const container = document.getElementById('game-container');
  // Remove any previous canvas
  const oldCanvas = container.querySelector('canvas');
  if (oldCanvas) oldCanvas.remove();

  const saved = await loadSavedState();
  loading.set(0.3);
  i18n.set(saved.lang);
  const audio = createAudioManager();
  audio.init();
  await preloadAssets(audio, (p) => loading.set(0.3 + 0.6 * p));

  // Graphics quality: player setting ('auto' | 'low' | 'mid' | 'high'); auto starts from a
  // device guess (or last session's result) and steps down if the first seconds run below 40 FPS.
  let qualitySetting = isValidSetting(saved.quality) ? saved.quality : 'auto';
  let autoTier = isValidTier(saved.autoTier)
    ? saved.autoTier
    : detectInitialTier({
        isTouch: typeof lib !== 'undefined' && lib.shouldUseTouchControls ? lib.shouldUseTouchControls() : IS_TOUCH,
        cores: navigator.hardwareConcurrency,
        memory: navigator.deviceMemory,
      });
  const effectiveTier = () => (qualitySetting === 'auto' ? autoTier : qualitySetting);

  const world = createWorld3D(container, effectiveTier());
  world.setTheme(cfg.settings.skyTheme);

  const rig = createWheelchairRig(world.scene, {
    wheelchairColor: cfg.editor.wheelchairColor,
    shirtColor: cfg.editor.shirtColor,
  });

  const ui = createUI();
  applyLanguage();

  if (typeof lib !== 'undefined' && lib.showGameParameters) {
    lib.showGameParameters({
      name: 'Sky Wheels 3D',
      params: {
        'Base Speed': { key: 'settings.baseSpeed', type: 'slider', min: 10, max: 22, step: 1 },
        'Max Speed': { key: 'settings.maxSpeed', type: 'slider', min: 18, max: 36, step: 1 },
        'Plank Width': { key: 'settings.plankWidth', type: 'slider', min: 3.6, max: 7.0, step: 0.2 },
        Gravity: { key: 'settings.gravity', type: 'slider', min: 18, max: 36, step: 1 },
        'Obstacle Density': { key: 'settings.obstacleDensity', type: 'slider', min: 0.2, max: 1.0, step: 0.05 },
        'Auto Biome (changes every 500 m)': { key: 'settings.autoBiome', type: 'checkbox' },
        'Start Sky Theme': {
          key: 'settings.skyTheme',
          type: 'dropdown',
          options: [
            { label: 'Sunny Sky', value: 'sunny' },
            { label: 'Sunset', value: 'sunset' },
            { label: 'Neon Night', value: 'neon' },
          ],
          onChange: (val) => {
            cfg.settings.skyTheme = val;
            world.setTheme(val);
          },
        },
      },
    });
  }

  if (mode === 'edit') {
    loading.hide();
    cleanupCurrentRun = startEditMode({ world, rig, ui });
    return;
  }

  // Play Mode State
  let gameState = 'start'; // 'start' | 'playing' | 'wipeout' | 'gameover'
  let bestScore = typeof saved.bestScore === 'number' ? saved.bestScore : 0;
  let bundles = [];
  let nextSegIndex = 0;
  let nextZ = 8;
  let nextX = 0;

  let px = cfg.editor.startOffsetX || 0;
  let py = 0;
  let pz = 0;
  let vy = 0;
  let grounded = true;
  let steerTilt = 0;
  let coinsCollected = 0;
  let airBonus = 0;
  let speedPadTimer = 0;
  let wipeoutTimer = 0;
  let timeSec = 0;
  let lastScore = 0;
  let wasBoosting = false;

  // Meta progression (wallet, skins, daily missions), saved with the player's state.
  const progress = normalizeProgress(saved);
  let shopOpen = false;
  let previewSkin = progress.skinSelected;
  const classicColors = () => ({ chair: cfg.editor.wheelchairColor, shirt: cfg.editor.shirtColor });

  // Per-run stats and effects
  let bonusCoins = 0; // checkpoint bonuses (wallet only, not score)
  let bankedCoins = 0; // part of this run's coins already added to the wallet
  let boostSeconds = 0;
  let perfectCount = 0;
  let jumpCount = 0;
  let runFinalized = false;
  let reviveUsed = false;
  let reviveTimer = 0;
  let invulnTimer = 0;
  let comboTimer = 0;
  let comboBonus = 0;
  let airTime = 0;
  let lastGroundSeg = null;
  let boostBlend = 0;
  let trailTimer = 0;
  const COMBO_SECONDS = 3;
  const REVIVE_SECONDS = 5;

  // Biomes: sky theme + music change every 500 m (starting from the creator's chosen theme).
  const BIOMES = ['sunny', 'sunset', 'neon'];
  const BIOME_ICONS = { sunny: '☀️', sunset: '🌇', neon: '🌃' };
  const BIOME_LENGTH = 500;
  const startBiome = Math.max(0, BIOMES.indexOf(cfg.settings.skyTheme));
  let currentBiome = startBiome;
  const biomeFor = (dist) =>
    cfg.settings.autoBiome === false ? startBiome : (startBiome + Math.floor(dist / BIOME_LENGTH)) % BIOMES.length;
  function setBiome(idx, instant) {
    currentBiome = idx;
    const name = BIOMES[idx];
    if (instant) world.setTheme(name);
    else {
      world.blendTheme(name, 2.5);
      ui.toast(BIOME_ICONS[name], 1300);
    }
    audio.setTrack(name === 'neon' ? 'bgm_neon' : 'bgm_sky');
  }

  const currentScore = () =>
    computeScore({ distance: Math.max(0, -pz), coins: coinsCollected, airBonus }) + Math.floor(comboBonus);

  function applySkin(id = progress.skinSelected) {
    const skin = getSkin(id);
    rig.setSkin({
      style: skin.style,
      chair: skin.chair || cfg.editor.wheelchairColor,
      shirt: skin.shirt || cfg.editor.shirtColor,
      accent: skin.accent,
    });
  }

  // FTUE: first-run tutorial (steer -> jump -> boost). Persisted once finished.
  let ftueDone = saved.ftueDone === true;
  let ftueStage = 'done'; // 'steer' | 'jump' | 'boost' | 'done'
  let ftueStageTime = 0;
  let ftueJumpedInStage = false;
  let ftueBoostedInStage = false;
  const FTUE_JUMP_ZONE_START = 8 - 60 - 24; // z where the tutorial gap begins

  function setFtueStage(stage) {
    ftueStage = stage;
    ftueStageTime = 0;
    ui.setHint(stage === 'done' ? '' : ftueText(stage));
    ui.pulseButton(ui.el.joystick, stage === 'steer' && IS_TOUCH);
    ui.pulseButton(ui.el.btnJump, stage === 'jump' && IS_TOUCH);
    ui.pulseButton(ui.el.btnBoost, stage === 'boost' && IS_TOUCH);
  }

  function saveState() {
    if (typeof lib !== 'undefined' && lib.saveUserGameState) {
      lib
        .saveUserGameState({
          bestScore,
          ftueDone,
          quality: qualitySetting,
          autoTier,
          lang: i18n.lang,
          wallet: progress.wallet,
          skinsOwned: progress.skinsOwned,
          skinSelected: progress.skinSelected,
          missions: progress.missions,
        })
        .catch(() => {});
    }
  }

  function finishFtue() {
    setFtueStage('done');
    if (!ftueDone) {
      ftueDone = true;
      saveState();
    }
  }

  function updateFtue(dt) {
    if (ftueStage === 'done') return;
    ftueStageTime += dt;
    if (ftueStage === 'steer') {
      const steered = Math.abs(px - (cfg.editor.startOffsetX || 0)) > 1.2;
      if (steered || pz < -48) setFtueStage('jump');
    } else if (ftueStage === 'jump') {
      // Hint appears 20 units before the gap and clears after the landing.
      ui.el.ftueHint.classList.toggle('hidden', pz > FTUE_JUMP_ZONE_START + 20);
      if (pz < FTUE_JUMP_ZONE_START - FTUE_GAP - 3) setFtueStage('boost');
    } else if (ftueStage === 'boost') {
      // Wait for 5 coins (or 4s) before introducing boost; clear on boost or 6s.
      const ready = coinsCollected >= 5 || ftueStageTime > 4;
      ui.el.ftueHint.classList.toggle('hidden', !ready);
      ui.pulseButton(ui.el.btnBoost, ready && IS_TOUCH);
      if (ready && (ftueBoostedInStage || ftueStageTime > 10)) finishFtue();
    }
  }

  // Input state
  const keys = { left: false, right: false, boost: false, jump: false };
  let touchSteer = 0;
  let joySteer = 0;
  let touchBoosting = false;
  let dragPointerId = null;
  let dragLastX = 0;
  let joyPointerId = null;

  function releaseJoystick() {
    joyPointerId = null;
    joySteer = 0;
    ui.el.joyKnob.style.transform = 'translateX(0px)';
  }

  function clearCourse() {
    for (const b of bundles) world.removeSegmentBundle(b);
    bundles = [];
  }

  function spawnSegmentsAhead(targetZ) {
    while (nextZ > targetZ) {
      const { segment, nextZ: nz, nextX: nx } = generateNextSegment({
        index: nextSegIndex,
        zStart: nextZ,
        xCursor: nextX,
        baseWidth: cfg.settings.plankWidth,
        baseSpeed: cfg.settings.baseSpeed,
        gravity: cfg.settings.gravity,
        obstacleDensity: cfg.settings.obstacleDensity,
        ftue: !ftueDone,
      });
      bundles.push(world.buildSegmentMesh(segment));
      nextSegIndex++;
      nextZ = nz;
      nextX = nx;
    }
  }

  function resetRun() {
    clearCourse();
    rig.reset();
    rig.root.visible = true;
    applySkin();

    nextSegIndex = 0;
    nextZ = 8;
    nextX = 0;
    spawnSegmentsAhead(-120);

    px = cfg.editor.startOffsetX || 0;
    py = 0;
    pz = 0;
    vy = 0;
    grounded = true;
    steerTilt = 0;
    coinsCollected = 0;
    airBonus = 0;
    speedPadTimer = 0;
    wipeoutTimer = 0;
    wasBoosting = false;
    bonusCoins = 0;
    bankedCoins = 0;
    boostSeconds = 0;
    perfectCount = 0;
    jumpCount = 0;
    runFinalized = false;
    reviveUsed = false;
    invulnTimer = 0;
    comboTimer = 0;
    comboBonus = 0;
    airTime = 0;
    lastGroundSeg = null;
    boostBlend = 0;
    world.camera.fov = 62;
    world.camera.updateProjectionMatrix();
    ui.setCombo(false, 0);
    setBiome(startBiome, true);
    ftueBoostedInStage = false;
    ui.pulseButton(ui.el.btnJump, false);
    ui.pulseButton(ui.el.btnBoost, false);
    ui.pulseButton(ui.el.joystick, false);
    releaseJoystick();
    ui.setHint('');
    ftueStage = 'done';
    rig.root.position.set(px, py, pz);
    ui.updateHud(0, 0);
  }

  function startGame() {
    audio.unlockAndPlayBgm();
    resetRun();
    gameState = 'playing';
    ui.showPlaying();
    if (!ftueDone) setFtueStage('steer');
    if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('tap');
  }

  function triggerJump() {
    if (gameState !== 'playing' || !grounded) return;
    vy = 13.5;
    grounded = false;
    audio.playSfx('sfx_jump');
    if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('tap');
  }

  function triggerWipeout(reason, speed) {
    if (gameState !== 'playing') return;
    if (invulnTimer > 0 && reason !== 'fall') return;
    ui.setCombo(false, 0);
    comboTimer = 0;
    gameState = 'wipeout';
    wipeoutTimer = 1.45;
    if (typeof lib !== 'undefined' && lib.haptics) {
      lib.haptics.stop();
      lib.haptics.play('thud');
    }
    audio.playSfx(reason === 'fall' ? 'sfx_fall' : 'sfx_hit');
    world.spawnBurst(px, py + 0.6, pz, 0xffffff, 14);
    rig.triggerRagdoll((joySteer || touchSteer) * 6, vy, -speed, cfg.settings.gravity);
  }

  // Adds this run's coins (and checkpoint bonuses) to the wallet; safe to call repeatedly.
  function bankCoins() {
    const total = coinsCollected + bonusCoins;
    if (total > bankedCoins) {
      progress.wallet += total - bankedCoins;
      bankedCoins = total;
    }
  }

  // Applies the run to the missions once. Returns how many missions became claimable.
  function finalizeRun() {
    if (runFinalized) return 0;
    runFinalized = true;
    const before = claimableCount(progress.missions);
    progress.missions = applyRunStats(progress.missions, {
      coins: coinsCollected,
      distance: Math.floor(Math.max(0, -pz)),
      boostSeconds,
      perfect: perfectCount,
      jumps: jumpCount,
    });
    return claimableCount(progress.missions) - before;
  }

  function onWipeoutEnd() {
    bankCoins();
    const dist = Math.floor(Math.max(0, -pz));
    if (!reviveUsed && dist >= 50 && progress.wallet >= REVIVE_COST) {
      gameState = 'revive';
      reviveTimer = REVIVE_SECONDS;
      ui.showRevive(true, REVIVE_COST);
      ui.setReviveProgress(1);
    } else {
      finishGameOver();
    }
  }

  // Puts the player back on the last solid plank behind the crash point, with a short grace period.
  function acceptRevive() {
    if (gameState !== 'revive' || progress.wallet < REVIVE_COST) return;
    progress.wallet -= REVIVE_COST;
    reviveUsed = true;
    let idx = -1;
    for (let i = 0; i < bundles.length; i++) {
      const sg = bundles[i].seg;
      const solid = !sg.fragile && sg.movingAmp === 0 && sg.rampAngle === 0 && bundles[i].fragileState === 'idle';
      if (sg.z >= pz && solid) idx = i;
    }
    if (idx < 0) idx = 0;
    const spot = bundles[idx];
    // No obstacles on the landing plank or the one after it.
    for (const b of [spot, bundles[idx + 1]]) {
      if (!b) continue;
      for (const o of b.obsMeshes) {
        o.disabled = true;
        o.mesh.visible = false;
      }
    }
    px = spot.seg.x;
    pz = spot.seg.z + Math.min(4, spot.seg.length * 0.25);
    py = spot.seg.y;
    vy = 0;
    grounded = true;
    steerTilt = 0;
    touchSteer = 0;
    airTime = 0;
    lastGroundSeg = spot.seg;
    rig.reset();
    rig.root.visible = true;
    applySkin();
    rig.root.position.set(px, py, pz);
    world.camera.position.set(px * 0.75, 4.8, pz + 7.6);
    invulnTimer = 2.2;
    gameState = 'playing';
    ui.showRevive(false);
    ui.showPlaying();
    if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('success');
    saveState();
    refreshMeta();
  }

  async function finishGameOver() {
    gameState = 'gameover';
    bankCoins();
    const missionDelta = finalizeRun();
    const finalScore = currentScore();
    if (finalScore > bestScore) bestScore = finalScore;
    saveState();
    refreshMeta();

    let lbEntries = [];
    let userRank = null;
    if (typeof lib !== 'undefined' && lib.addPlayerScoreToLeaderboard) {
      try {
        // Never let a slow leaderboard hold the game-over card back
        const res = await withTimeout(lib.addPlayerScoreToLeaderboard(finalScore, 5), 4000, null);
        if (res && Array.isArray(res.entries)) lbEntries = res.entries;
        if (res) userRank = res.userRank;
      } catch {
        // ignore if unauthenticated / offline
      }
    }
    if (gameState !== 'gameover') return; // the player already left (e.g. pressed HOME)
    lastScore = finalScore;
    ui.showGameOver(finalScore, bestScore, lbEntries, {
      coinsEarned: coinsCollected + bonusCoins,
      missionDone: missionDelta > 0,
      userRank,
    });
  }

  // ---- Pause ----
  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    ui.showPause(true);
    releaseJoystick();
    audio.pauseBgm();
    if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.stop();
  }
  function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    ui.showPause(false);
    audio.unlockAndPlayBgm();
    lastTime = performance.now();
  }
  // Leaving a run keeps the coins and mission progress, but does not post a score.
  function quitToMenu() {
    bankCoins();
    finalizeRun();
    saveState();
    ui.showPause(false);
    resetRun();
    gameState = 'start';
    ui.showStart(bestScore);
    refreshMeta();
  }

  // UI Event Bindings
  ui.el.btnPlay.onclick = startGame;
  ui.el.btnRestart.onclick = startGame;
  const toggleMute = () => ui.setMuteIcons(audio.toggleMute());
  ui.el.btnMute.onclick = toggleMute;
  ui.el.btnMenuMute.onclick = toggleMute;
  ui.el.btnSetMute.onclick = toggleMute;
  const openHelp = () => ui.el.helpModal.classList.remove('hidden');
  ui.el.btnHelp.onclick = openHelp;
  ui.el.btnMenuHelp.onclick = openHelp;
  ui.el.btnCloseHelp.onclick = () => ui.el.helpModal.classList.add('hidden');
  ui.el.btnHome.onclick = () => {
    resetRun();
    gameState = 'start';
    ui.showStart(bestScore);
    refreshMeta();
  };

  // ---- Shop & missions ----
  function refreshMeta() {
    ui.setWallet(progress.wallet);
    ui.setMissionDot(claimableCount(progress.missions) > 0);
    meta.renderShop({
      wallet: progress.wallet,
      owned: progress.skinsOwned,
      equipped: progress.skinSelected,
      preview: previewSkin,
      classicColors: classicColors(),
    });
    meta.renderMissions(progress.missions);
  }
  const meta = createMetaUi({
    i18n,
    // Tapping a card only previews the skin on the 3D model; the action button equips or buys.
    onSkin: (id) => {
      previewSkin = id;
      applySkin(id);
      refreshMeta();
    },
    onAction: () => {
      const id = previewSkin;
      if (!progress.skinsOwned.includes(id)) {
        const r = buySkin(progress.wallet, progress.skinsOwned, id);
        if (!r.ok) {
          meta.flashNotEnough();
          if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('error');
          return;
        }
        progress.wallet = r.wallet;
        progress.skinsOwned = r.owned;
        audio.playSfx('sfx_coin');
        if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('success');
      }
      progress.skinSelected = id;
      saveState();
      refreshMeta();
    },
    onClaim: (i) => {
      const r = claimMission(progress.missions, i);
      if (r.reward <= 0) return;
      progress.missions = r.missions;
      progress.wallet += r.reward;
      audio.playSfx('sfx_checkpoint');
      if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('success');
      saveState();
      refreshMeta();
    },
  });
  // The shop shows the skin on the live 3D model (orbit view); from the game-over card it goes
  // back to the menu first so the model is whole again.
  const openShop = () => {
    if (gameState === 'gameover') {
      resetRun();
      gameState = 'start';
    }
    if (gameState !== 'start') return;
    shopOpen = true;
    previewSkin = progress.skinSelected;
    applySkin(previewSkin);
    ui.showShopMode(true);
    refreshMeta();
    ui.el.shopModal.classList.remove('hidden');
  };
  const closeShop = () => {
    shopOpen = false;
    applySkin();
    rig.root.rotation.y = 0;
    ui.el.shopModal.classList.add('hidden');
    ui.showStart(bestScore);
    refreshMeta();
  };
  ui.el.btnShop.onclick = openShop;
  ui.el.btnGoShop.onclick = openShop;
  ui.el.btnCloseShop.onclick = closeShop;
  ui.el.btnMissions.onclick = () => {
    refreshMeta();
    ui.el.missionsModal.classList.remove('hidden');
  };
  ui.el.btnCloseMissions.onclick = () => ui.el.missionsModal.classList.add('hidden');
  ui.el.btnShare.onclick = () => {
    if (typeof lib === 'undefined' || !lib.share) return;
    const text = i18n.t('share_text', { n: lastScore });
    Promise.resolve(lib.share({ title: 'Sky Wheels 3D', description: text, text })).catch(() => {});
  };

  // ---- Leaderboard screen (menu): top 10, own row highlighted, own rank if outside the list ----
  const LB_ROWS = 10;
  async function openLeaderboard() {
    const { lbFull, lbNote, lbMe, lbModal } = ui.el;
    lbModal.classList.remove('hidden');
    lbFull.textContent = '';
    lbMe.classList.add('hidden');
    lbNote.textContent = i18n.t('lb_loading');
    lbNote.classList.remove('hidden');
    let res = null;
    let failed = false;
    if (typeof lib !== 'undefined' && lib.getTopNEntriesFromLeaderboard) {
      try {
        res = await withTimeout(lib.getTopNEntriesFromLeaderboard(LB_ROWS), 6000, null);
      } catch {
        failed = true;
      }
      if (!res) failed = true;
    } else {
      failed = true;
    }
    if (lbModal.classList.contains('hidden')) return; // closed while loading
    const rank = res ? cleanRank(res.userRank) : null;
    const entries = res && Array.isArray(res.entries) ? res.entries : [];
    if (entries.length === 0) {
      lbNote.textContent = i18n.t(failed ? 'lb_error' : 'lb_empty');
      return;
    }
    lbNote.classList.add('hidden');
    renderLeaderboardRows(lbFull, entries, rank, LB_ROWS, i18n);
    if (rank && rankOutsideList(rank, LB_ROWS)) {
      lbMe.textContent = i18n.t('rank_you', { n: rank });
      lbMe.classList.remove('hidden');
    }
  }
  ui.el.btnLeaderboard.onclick = openLeaderboard;
  ui.el.btnCloseLb.onclick = () => ui.el.lbModal.classList.add('hidden');

  // ---- Revive, pause ----
  ui.el.btnRevive.onclick = acceptRevive;
  ui.el.btnReviveSkip.onclick = () => {
    if (gameState === 'revive') {
      ui.showRevive(false);
      finishGameOver();
    }
  };
  ui.el.btnPause.onclick = pauseGame;
  ui.el.btnResume.onclick = resumeGame;
  ui.el.btnPauseHome.onclick = quitToMenu;
  const togglePause = () => (gameState === 'paused' ? resumeGame() : pauseGame());
  const onVisibility = () => {
    if (document.hidden) pauseGame();
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Graphics quality (settings panel + automatic FPS-based downgrade)
  const perf = createFpsMonitor({ warmupSec: 0.6, windowSec: 2 });
  ui.setQualityButtons(qualitySetting);
  ui.setMuteIcons(audio.isMuted());
  ui.setLangButtons(i18n.lang);
  ui.el.btnLang.onclick = () => ui.el.langModal.classList.remove('hidden');
  ui.el.btnCloseLang.onclick = () => ui.el.langModal.classList.add('hidden');
  ui.el.langList.addEventListener('click', (e) => {
    const l = e.target && e.target.dataset ? e.target.dataset.lang : null;
    if (!l || !LANGS.includes(l)) return;
    i18n.set(l);
    applyLanguage();
    ui.setLangButtons(l);
    ui.setMuteIcons(audio.isMuted());
    if (gameState === 'start') ui.showStart(bestScore);
    refreshMeta();
    saveState();
  });
  ui.el.btnSettings.onclick = () => ui.el.settingsModal.classList.remove('hidden');
  ui.el.btnCloseSettings.onclick = () => ui.el.settingsModal.classList.add('hidden');
  ui.el.segQuality.addEventListener('click', (e) => {
    const q = e.target && e.target.dataset ? e.target.dataset.q : null;
    if (!q || !QUALITY_SETTINGS.includes(q)) return;
    qualitySetting = q;
    world.setQuality(effectiveTier());
    ui.setQualityButtons(qualitySetting);
    perf.reset();
    saveState();
  });

  // Touch buttons
  ui.el.btnJump.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    triggerJump();
  });
  ui.el.btnBoost.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    touchBoosting = true;
    ui.el.btnBoost.classList.add('active');
    audio.playSfx('sfx_boost');
  });
  const endBoost = () => {
    touchBoosting = false;
    ui.el.btnBoost.classList.remove('active');
  };
  ui.el.btnBoost.addEventListener('pointerup', endBoost);
  ui.el.btnBoost.addEventListener('pointercancel', endBoost);
  ui.el.btnBoost.addEventListener('pointerleave', endBoost);

  // Visible joystick (bottom-left): horizontal, analog steering with a small dead zone.
  const JOY_TRAVEL = 62;
  function setJoystick(clientX) {
    const rect = ui.el.joystick.getBoundingClientRect();
    const dx = clamp(clientX - (rect.left + rect.width / 2), -JOY_TRAVEL, JOY_TRAVEL);
    const raw = dx / JOY_TRAVEL;
    joySteer = Math.abs(raw) < 0.12 ? 0 : Math.sign(raw) * ((Math.abs(raw) - 0.12) / 0.88);
    ui.el.joyKnob.style.transform = `translateX(${dx}px)`;
  }
  ui.el.joystick.onpointerdown = (e) => {
    e.stopPropagation();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    try {
      ui.el.joystick.setPointerCapture(e.pointerId);
    } catch {
      // capture is optional
    }
    setJoystick(e.clientX);
  };
  ui.el.joystick.onpointermove = (e) => {
    if (e.pointerId === joyPointerId) setJoystick(e.clientX);
  };
  ui.el.joystick.onpointerup = ui.el.joystick.onpointercancel = (e) => {
    if (e.pointerId === joyPointerId) releaseJoystick();
  };

  // Drag steering on canvas (fallback)
  const canvas = world.renderer.domElement;
  function onPointerDown(e) {
    if (gameState !== 'playing') return;
    if (dragPointerId === null) {
      dragPointerId = e.pointerId;
      dragLastX = e.clientX;
    }
  }
  function onPointerMove(e) {
    if (e.pointerId !== dragPointerId || gameState !== 'playing') return;
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    touchSteer = clamp(touchSteer + dx * 0.018, -1, 1);
  }
  function onPointerUp(e) {
    if (e.pointerId === dragPointerId) {
      dragPointerId = null;
      touchSteer = 0;
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  // Keyboard controls
  function onKeyDown(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.boost = true;
    if (e.code === 'Space') {
      e.preventDefault();
      triggerJump();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  }
  function onKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.boost = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Initialize Start Screen
  resetRun();
  ui.showStart(bestScore);
  refreshMeta();

  let animId = 0;
  let lastTime = performance.now();

  function tick(now) {
    animId = requestAnimationFrame(tick);
    const dt = Math.min(0.11, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    timeSec += dt;

    world.updateParticles(dt);
    world.updateTheme(dt);

    if (gameState === 'start' && shopOpen) {
      // Skin preview: the model spins on the spot, camera in front and slightly above
      rig.root.rotation.y = timeSec * 0.8;
      rig.updateAnimation(dt, 18, 0, false, timeSec, true);
      world.camera.position.set(0, 1.8, 5.2);
      world.camera.lookAt(0, -0.15, 0);
      world.render();
      return;
    }

    if (gameState === 'start') {
      world.camera.position.set(Math.sin(timeSec * 0.5) * 3.5, 4.2, 6.5);
      world.camera.lookAt(px, 1.1, pz - 4);
      world.render();
      return;
    }

    if (gameState === 'wipeout') {
      rig.stepRagdoll(dt);
      wipeoutTimer -= dt;
      world.camera.position.lerp(
        { x: px + 4.5, y: Math.max(2, py + 4.5), z: pz + 8.5 },
        dt * 3
      );
      world.camera.lookAt(px, py, pz);
      world.render();
      if (wipeoutTimer <= 0) {
        onWipeoutEnd();
      }
      return;
    }

    if (gameState === 'revive') {
      reviveTimer -= dt;
      ui.setReviveProgress(reviveTimer / REVIVE_SECONDS);
      world.render();
      if (reviveTimer <= 0) {
        ui.showRevive(false);
        finishGameOver();
      }
      return;
    }

    if (gameState === 'paused') {
      world.render();
      return;
    }

    if (gameState === 'gameover') {
      world.render();
      return;
    }

    // --- PLAYING STATE ---
    if (qualitySetting === 'auto' && !perf.isDone) {
      const fps = perf.push(dt);
      if (fps !== null) {
        if (fps < AUTO_DOWNGRADE_FPS && autoTier !== 'low') {
          autoTier = stepDown(autoTier);
          world.setQuality(autoTier);
          saveState();
          perf.reset(); // measure again at the lower tier
        } else {
          perf.finish();
        }
      }
    }
    const isBoosting = keys.boost || touchBoosting;
    if (speedPadTimer > 0) speedPadTimer = Math.max(0, speedPadTimer - dt);

    if (isBoosting && !wasBoosting) {
      if (typeof lib !== 'undefined' && lib.haptics) {
        lib.haptics.start({ intensity: 0.45, sharpness: 0.7 });
      }
    } else if (!isBoosting && wasBoosting) {
      if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.stop();
    }
    wasBoosting = isBoosting;
    if (isBoosting && ftueStage === 'boost') ftueBoostedInStage = true;
    if (isBoosting) boostSeconds += dt;

    const distance = Math.max(0, -pz);
    const biome = biomeFor(distance);
    if (biome !== currentBiome) setBiome(biome, false);

    if (invulnTimer > 0) {
      invulnTimer = Math.max(0, invulnTimer - dt);
      rig.root.visible = invulnTimer <= 0 || Math.floor(timeSec * 12) % 2 === 0;
    }
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      ui.setCombo(comboTimer > 0, comboTimer / COMBO_SECONDS);
    }
    const forwardSpeed = computeTargetSpeed({
      baseSpeed: cfg.settings.baseSpeed,
      maxSpeed: cfg.settings.maxSpeed,
      distance,
      isBoosting,
      speedPadTimer,
    });

    const kbSteer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const steerInput = clamp(kbSteer !== 0 ? kbSteer : joySteer !== 0 ? joySteer : touchSteer, -1, 1);
    const steer = computeSteering({
      steerInput,
      lateralSpeed: 10.5,
      currentTilt: steerTilt,
      dt,
    });
    steerTilt = steer.tilt;

    // Gentle decay on touchSteer if finger stationary
    if (dragPointerId !== null) touchSteer *= Math.pow(0.25, dt);

    // Wind gusts push sideways while the player is inside a gust zone.
    let windV = 0;
    for (const b of bundles) if (b.seg.wind) windV += windPushAt(b.seg, pz);

    px += (steer.vx + windV) * dt;
    pz -= forwardSpeed * dt;
    if (comboTimer > 0) comboBonus += 0.5 * forwardSpeed * dt;

    // Vertical physics & plank support
    vy -= cfg.settings.gravity * dt;
    py += vy * dt;

    let supported = false;
    let groundY = -999;
    let activeSeg = null;
    let activeBundle = null;
    let activeCenterX = px;

    // Animate every plank first: moving planks, shaking/falling fragile planks, wind streaks.
    for (const bundle of bundles) {
      const seg = bundle.seg;
      if (seg.movingAmp > 0) {
        bundle.group.position.x = seg.x + Math.sin(timeSec * seg.movingSpeed + seg.phase) * seg.movingAmp;
      }
      if (seg.wind) world.updateWind(bundle, timeSec);
      if (bundle.fragileState === 'shaking') {
        bundle.fragileTime -= dt;
        bundle.group.position.x = seg.x + Math.sin(timeSec * 70) * 0.07;
        bundle.group.rotation.z = Math.sin(timeSec * 55) * 0.02;
        if (bundle.fragileTime <= 0) {
          bundle.fragileState = 'fallen';
          bundle.fallVy = 0;
        }
      } else if (bundle.fragileState === 'fallen' && bundle.group.visible) {
        bundle.fallVy -= 30 * dt;
        bundle.group.position.y += bundle.fallVy * dt;
        bundle.group.rotation.z += dt * 0.7;
        if (bundle.group.position.y < -40) bundle.group.visible = false;
      }
    }

    for (const bundle of bundles) {
      if (bundle.fragileState === 'fallen') continue;
      const seg = bundle.seg;
      const res = evaluateSegmentSupport(seg, px, pz, timeSec);
      if (res.supported && py >= res.surfaceY - 0.85 && py <= res.surfaceY + 0.55 && vy <= 2) {
        supported = true;
        groundY = res.surfaceY;
        activeSeg = seg;
        activeBundle = bundle;
        activeCenterX = res.currentSegX;
        break;
      }
    }

    if (supported) {
      if (!grounded && vy < -6 && typeof lib !== 'undefined' && lib.haptics) {
        lib.haptics.play('tap');
      }
      if (!grounded) {
        // Landing: count cleared gaps and reward a centred landing after a real jump.
        const air = airTime;
        airTime = 0;
        if (air >= 0.3 && activeSeg !== lastGroundSeg) jumpCount++;
        if (air >= 0.35 && Math.abs(px - activeCenterX) <= Math.min(1.1, activeSeg.width * 0.22)) {
          perfectCount++;
          comboTimer = COMBO_SECONDS;
          audio.playSfx('sfx_perfect');
          ui.toast(i18n.t('perfect'), 1200);
          ui.setCombo(true, 1);
          world.spawnBurst(px, py + 0.3, pz, 0xffd32a, 10);
          if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('success');
        }
      }
      py = groundY;
      vy = 0;
      grounded = true;
      lastGroundSeg = activeSeg;

      // Fragile planks start to crack the moment they are touched.
      if (activeBundle.seg.fragile && activeBundle.fragileState === 'idle') {
        activeBundle.fragileState = 'shaking';
        activeBundle.fragileTime = FRAGILE_DELAY;
        audio.playSfx('sfx_crack');
        if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('warning');
      }

      // Launch boost at end of ramp!
      if (activeSeg && activeSeg.rampAngle > 0) {
        const endZ = activeSeg.z - activeSeg.length * 0.5;
        if (pz <= endZ + 1.1) {
          vy = 13.8;
          grounded = false;
          audio.playSfx('sfx_jump');
        }
      }
      if (activeSeg && activeSeg.hasSpeedPad && Math.abs(pz - activeSeg.z) < 2.2) {
        if (speedPadTimer <= 0.1) audio.playSfx('sfx_boost');
        speedPadTimer = 1.4;
      }
    } else {
      grounded = false;
      airBonus += dt * 4;
      airTime += dt;
    }

    // Fall into clouds
    if (py < -6.5) {
      triggerWipeout('fall', forwardSpeed);
      return;
    }

    // Update obstacles, spinners & coins
    for (const bundle of bundles) {
      const cp = bundle.seg.checkpointZ;
      if (cp !== null && cp !== undefined && !bundle.gatePassed && pz <= cp) {
        bundle.gatePassed = true;
        bonusCoins += CHECKPOINT_BONUS_COINS;
        audio.playSfx('sfx_checkpoint');
        ui.toast(`🚩 ${Math.round(-cp)} m  +${CHECKPOINT_BONUS_COINS} 🪙`, 1600);
        world.spawnBurst(px, py + 1.5, pz, 0x00bbf9, 12);
        if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('success');
      }
      for (const obsWrap of bundle.obsMeshes) {
        const obs = obsWrap.data;
        if (obsWrap.disabled) continue;
        if (obs.kind === 'spinner') {
          const arm = obsWrap.mesh.getObjectByName('spinnerArm');
          if (arm) arm.rotation.y += obs.speed * dt;
          // Check spinner collision if player is near Z and low enough
          if (invulnTimer <= 0 && Math.abs(pz - obs.z) < 0.75 && py < obs.height + 0.35) {
            const angle = arm ? arm.rotation.y : 0;
            const halfArm = obs.armLength;
            const dx = px - obs.x;
            const dz = pz - obs.z;
            const localX = Math.cos(angle) * dx - Math.sin(angle) * dz;
            const localZ = Math.sin(angle) * dx + Math.cos(angle) * dz;
            if (Math.abs(localX) < halfArm + 0.35 && Math.abs(localZ) < 0.45) {
              triggerWipeout('hit', forwardSpeed);
              return;
            }
          }
        } else {
          const dx = px - obs.x;
          const dz = pz - obs.z;
          if (invulnTimer <= 0 && dx * dx + dz * dz < (obs.radius + 0.45) ** 2 && py < obs.height - 0.15) {
            triggerWipeout('hit', forwardSpeed);
            return;
          }
        }
      }

      for (const coinWrap of bundle.coinMeshes) {
        if (coinWrap.collected) continue;
        coinWrap.mesh.rotation.y += dt * 3.5;
        const dx = px - coinWrap.data.x;
        const dy = py + 0.7 - coinWrap.data.y;
        const dz = pz - coinWrap.data.z;
        if (dx * dx + dy * dy + dz * dz < 1.65) {
          coinWrap.collected = true;
          coinWrap.mesh.visible = false;
          coinsCollected++;
          if (comboTimer > 0) comboBonus += 7.5; // x1.5 on coins during a combo
          audio.playSfx('sfx_coin');
          world.spawnBurst(coinWrap.data.x, coinWrap.data.y, coinWrap.data.z, 0xffd700, 8);
          if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.play('tick');
        }
      }
    }

    // Spawn ahead & recycle behind
    spawnSegmentsAhead(pz - 120);
    while (bundles.length > 0 && bundles[0].seg.z - bundles[0].seg.length * 0.5 > pz + 24) {
      const old = bundles.shift();
      world.removeSegmentBundle(old);
    }

    // Update rig, clouds, light & camera
    rig.root.position.set(px, py, pz);
    rig.updateAnimation(dt, forwardSpeed, steerTilt, !grounded, timeSec, isBoosting || speedPadTimer > 0);
    world.updateClouds(pz);

    // Wheel trail at high speed, in the skin's colour.
    trailTimer -= dt;
    if (grounded && forwardSpeed > 20 && trailTimer <= 0) {
      trailTimer = effectiveTier() === 'low' ? 0.1 : 0.05;
      const trailColor = getSkin(progress.skinSelected).trail;
      world.spawnTrail(px - 0.5, py, pz + 0.7, trailColor);
      world.spawnTrail(px + 0.5, py, pz + 0.7, trailColor);
    }

    world.dirLight.position.set(px + 12, py + 24, pz + 14);
    world.dirLight.target.position.set(px, py, pz - 8);

    const targetCamX = px * 0.75;
    const targetCamY = Math.max(3.5, py + 4.8);
    const targetCamZ = pz + 7.6;
    world.camera.position.x += (targetCamX - world.camera.position.x) * Math.min(1, dt * 7);
    world.camera.position.y += (targetCamY - world.camera.position.y) * Math.min(1, dt * 6);
    world.camera.position.z = targetCamZ;
    // Boost feel: wider field of view and a light camera shake.
    boostBlend += ((isBoosting || speedPadTimer > 0 ? 1 : 0) - boostBlend) * Math.min(1, dt * 6);
    const fov = 62 + 8 * boostBlend;
    if (Math.abs(world.camera.fov - fov) > 0.05) {
      world.camera.fov = fov;
      world.camera.updateProjectionMatrix();
    }
    if (boostBlend > 0.05) {
      world.camera.position.x += (Math.random() - 0.5) * 0.07 * boostBlend;
      world.camera.position.y += (Math.random() - 0.5) * 0.07 * boostBlend;
    }
    world.camera.lookAt(px * 0.85, py + 1.2, pz - 8);

    updateFtue(dt);

    ui.updateHud(currentScore(), coinsCollected);

    world.render();
  }

  loading.hide();
  animId = requestAnimationFrame(tick);

  cleanupCurrentRun = () => {
    cancelAnimationFrame(animId);
    if (typeof lib !== 'undefined' && lib.haptics) lib.haptics.stop();
    audio.pauseBgm();
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibility);
    clearCourse();
  };
}

// The platform boots the game by calling window.run(mode); publishing bundles
// game.js into an IIFE, so run must be assigned to window explicitly.
window.run = run;
