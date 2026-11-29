/**
 * Meme Mayhem — 3D Meme Rampage
 *
 * Roll and dash as an absurd 3D Meme Hero through a bustling Meme City Plaza!
 * Smash smaller props & wandering meme NPCs to grow from SMOL to TITAN,
 * detonate TNT chain reactions, and trigger FEVER mode to flatten skyscrapers!
 */

import { MEMES, COMIC_WORDS, generateCityProps } from './src/constants.js';
import {
  computeComboMultiplier,
  calculatePropPoints,
  computeNextSize,
  getSizeTierLabel,
  getNewlyUnlockedMemes,
  normalizeJoystick,
} from './src/scoring.js';
import {
  loadPlayerProgress,
  savePlayerProgress,
  submitLeaderboardScore,
  fetchLeaderboard,
} from './src/storage.js';
import { AudioManager } from './src/audio.js';
import { PhysicsWorld } from './src/physics.js';
import { GameRenderer } from './src/renderer.js';
import { UIManager } from './src/ui.js';

let initialized = false;
let animFrameId = null;

async function run(mode) {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }

  const cfg = window.gameConfig || {};
  const getStartPos = () => cfg.playerStartPos || { x: 0, y: 1.2, z: 12 };
  const getRoundDuration = () => Number(cfg.roundDuration) || 60;
  const getMoveSpeed = () => Number(cfg.moveSpeed) || 18;
  const getDashMult = () => Number(cfg.dashMultiplier) || 1.85;

  let state = mode === 'edit' ? 'EDIT' : 'TITLE';
  let score = 0;
  let roundStartBest = 0;
  let bestScore = 0;
  let selectedMemeId = 'doge';
  let timeLeft = getRoundDuration();
  let comboCount = 0;
  let comboTimer = 0;
  let playerSize = 1.0;
  let maxSizeReached = 1.0;
  let prevTier = 'SMOL';
  let feverMeter = 0;
  let feverTimer = 0;
  let dashTimer = 0;
  let dashCooldown = 0;
  let citySeed = 1;

  // Input state
  let joyActive = false;
  let joyOrigin = { x: 0, y: 0 };
  let joyVec = { x: 0, z: 0 };
  let lastMoveDir = { x: 0, z: -1 };
  const keys = new Set();
  let editDragging = false;

  const audio = new AudioManager();
  audio.init(cfg.soundEnabled !== false);

  const renderer = new GameRenderer();
  renderer.preloadTextures();

  const physics = new PhysicsWorld();

  function getSelectedMeme() {
    return MEMES.find((m) => m.id === selectedMemeId) || MEMES[0];
  }

  const ui = new UIManager({
    onPlay: () => startNewRound(),
    onOpenGallery: () => ui.renderGallery(Math.max(bestScore, score), selectedMemeId),
    onOpenRanks: async () => {
      const data = await fetchLeaderboard();
      ui.renderLeaderboard(data);
    },
    onPause: () => {
      if (state === 'PLAYING') {
        state = 'PAUSED';
        window.lib.haptics.stop();
        ui.updateSoundButton(audio.enabled);
        ui.showModal('mod-pause');
      }
    },
    onResume: () => {
      if (state === 'PAUSED') {
        state = 'PLAYING';
        ui.hideModals();
      }
    },
    onToggleSound: () => {
      audio.setEnabled(!audio.enabled);
      ui.updateSoundButton(audio.enabled);
    },
    onHome: () => {
      window.lib.haptics.stop();
      goToTitle();
    },
    onSelectMeme: (id) => {
      selectedMemeId = id;
      renderer.setPlayerMeme(getSelectedMeme());
      savePlayerProgress({ bestScore, totalWaves: 0, selectedMeme: selectedMemeId });
    },
    onDash: () => triggerDash(),
  });

  function triggerDash() {
    if (state !== 'PLAYING' || dashCooldown > 0) return;
    dashTimer = 0.42;
    dashCooldown = 1.35;
    audio.playSfx('sfx_launch', 0.72, 120);
    window.lib.haptics.start({ intensity: 0.75, sharpness: 0.65 });
    setTimeout(() => window.lib.haptics.stop(), 400);
    if (physics.playerBody) {
      const spd = getMoveSpeed() * getDashMult() * 1.3;
      physics.playerBody.velocity.x = lastMoveDir.x * spd;
      physics.playerBody.velocity.z = lastMoveDir.z * spd;
    }
  }

  function buildCity(seed = 1) {
    physics.clearAll();
    const meme = getSelectedMeme();
    playerSize = meme.startSize;
    maxSizeReached = playerSize;
    prevTier = getSizeTierLabel(playerSize);

    physics.spawnPlayer(getStartPos(), playerSize);
    physics.spawnProps(generateCityProps(seed));
    renderer.setPlayerMeme(meme);
    renderer.syncPhysics(physics);
  }

  function goToTitle() {
    state = 'TITLE';
    joyActive = false;
    joyVec = { x: 0, z: 0 };
    ui.hideModals();
    ui.showScreen('scr-title');
    ui.updateTitleBest(bestScore);
    buildCity(1);
    renderer.setEditModeVisuals(false, getStartPos());
  }

  function startNewRound() {
    audio.unlockAndStartBgm();
    state = 'PLAYING';
    score = 0;
    roundStartBest = bestScore;
    timeLeft = getRoundDuration();
    comboCount = 0;
    comboTimer = 0;
    feverMeter = 0;
    feverTimer = 0;
    dashTimer = 0;
    dashCooldown = 0;
    citySeed = 1;
    joyActive = false;
    joyVec = { x: 0, z: 0 };

    ui.hideModals();
    ui.showScreen('scr-hud');
    ui.updateJoystickVisual(0, 0);
    renderer.setEditModeVisuals(false, getStartPos());
    buildCity(citySeed);
  }

  async function endRound() {
    state = 'GAME_OVER';
    joyActive = false;
    window.lib.haptics.stop();

    const prevBest = roundStartBest;
    if (score > bestScore) bestScore = score;
    const newlyUnlocked = getNewlyUnlockedMemes(prevBest, bestScore);

    if (newlyUnlocked.length > 0) {
      audio.playSfx('sfx_unlock', 0.8);
      window.lib.haptics.play('success');
    } else {
      window.lib.haptics.play('warning');
    }

    await savePlayerProgress({ bestScore, totalWaves: 0, selectedMeme: selectedMemeId });
    if (score > 0) {
      await submitLeaderboardScore(score);
    }

    ui.showGameOver({
      score,
      maxSize: maxSizeReached,
      newlyUnlocked,
    });
  }

  // Physics callbacks
  physics.onPropSmashed = (prop) => {
    if (state !== 'PLAYING') return;
    const meme = getSelectedMeme();
    comboCount++;
    comboTimer = 1.6;
    const isFever = feverTimer > 0;

    const pts = calculatePropPoints(prop.spec.points, comboCount, isFever);
    score += pts;
    if (score > bestScore) bestScore = score;

    playerSize = computeNextSize(playerSize, prop.spec.growth, meme.growthMult, 4.2);
    if (playerSize > maxSizeReached) maxSizeReached = playerSize;
    physics.setPlayerSize(playerSize);

    const newTier = getSizeTierLabel(playerSize);
    if (newTier !== prevTier) {
      prevTier = newTier;
      audio.playSfx('sfx_unlock', 0.75);
      window.lib.haptics.play('success');
      ui.showPopup(`${newTier} MODE!`);
    } else if (comboCount % 5 === 0) {
      const word = COMIC_WORDS[Math.floor(Math.random() * COMIC_WORDS.length)];
      ui.showPopup(`${word} +${pts}`);
    }

    if (!isFever) {
      feverMeter = Math.min(1, feverMeter + 0.065);
      if (feverMeter >= 1) {
        feverTimer = 6.0;
        feverMeter = 0;
        audio.playSfx('sfx_unlock', 0.85);
        window.lib.haptics.play('success');
        ui.showPopup('FEVER RAMPAGE!!');
      }
    }

    audio.playSfx('sfx_smash', 0.6, 65);
    window.lib.haptics.play('tap');
    renderer.spawnParticles(prop.body.position, prop.spec.color, 9, 11);
    renderer.triggerShake(0.28);
  };

  physics.onBlockedHit = () => {
    if (state !== 'PLAYING') return;
    audio.playSfx('sfx_smash', 0.35, 140);
    window.lib.haptics.play('warning');
    ui.showPopup('TOO SMOL!');
  };

  physics.onExplosion = (pos) => {
    if (state !== 'PLAYING') return;
    audio.playSfx('sfx_boom', 0.85, 110);
    window.lib.haptics.play('thud');
    renderer.triggerShake(0.9);
    renderer.spawnParticles(pos, 0xff5400, 22, 18);
    renderer.spawnParticles(pos, 0xffbe0b, 14, 14);
    ui.showPopup('BOOM!');
  };

  if (!initialized) {
    initialized = true;
    window.lib.showGameParameters({
      name: 'Meme Rampage Settings',
      params: {
        'Round Time (s)': { key: 'roundDuration', type: 'slider', min: 30, max: 120, step: 5 },
        'Move Speed': { key: 'moveSpeed', type: 'slider', min: 10, max: 30, step: 1 },
        'Dash Power': { key: 'dashMultiplier', type: 'slider', min: 1.2, max: 2.6, step: 0.05 },
        Sound: {
          key: 'soundEnabled',
          type: 'checkbox',
          onChange: (val) => {
            cfg.soundEnabled = val;
            audio.setEnabled(val);
          },
        },
      },
    });
  }

  // Touch & Mouse Joystick + Edit Mode
  const canvas = renderer.renderer.domElement;

  canvas.addEventListener('pointerdown', (e) => {
    if (mode === 'edit') {
      editDragging = true;
      return;
    }
    if (state !== 'PLAYING') return;
    audio.unlockAndStartBgm();
    joyActive = true;
    joyOrigin = { x: e.clientX, y: e.clientY };
    joyVec = { x: 0, z: 0 };
    ui.updateJoystickVisual(0, 0);
  });

  window.addEventListener('pointermove', (e) => {
    if (mode === 'edit' && editDragging) {
      const hit = renderer.screenToArenaPlane(e.clientX, e.clientY);
      if (hit) {
        cfg.playerStartPos = {
          x: Math.max(-24, Math.min(24, hit.x)),
          y: 1.2,
          z: Math.max(-24, Math.min(24, hit.z)),
        };
        renderer.setEditModeVisuals(true, getStartPos());
        if (physics.playerBody) {
          physics.playerBody.position.set(cfg.playerStartPos.x, 1.2, cfg.playerStartPos.z);
          renderer.syncPhysics(physics);
        }
      }
      return;
    }
    if (!joyActive || state !== 'PLAYING') return;
    const norm = normalizeJoystick(e.clientX - joyOrigin.x, e.clientY - joyOrigin.y, 85, 8);
    joyVec = { x: norm.x, z: norm.z };
    if (norm.mag > 0.1) {
      const len = Math.hypot(norm.x, norm.z);
      lastMoveDir = { x: norm.x / len, z: norm.z / len };
    }
    ui.updateJoystickVisual(norm.x, norm.z);
  });

  window.addEventListener('pointerup', () => {
    if (mode === 'edit') {
      editDragging = false;
      return;
    }
    joyActive = false;
    joyVec = { x: 0, z: 0 };
    ui.updateJoystickVisual(0, 0);
  });

  // Keyboard support
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Space') triggerDash();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  // Load saved progress
  const saved = await loadPlayerProgress();
  bestScore = saved.bestScore;
  selectedMemeId = saved.selectedMeme;

  if (mode === 'edit') {
    ui.showScreen('scr-edit');
    buildCity(1);
    renderer.setEditModeVisuals(true, getStartPos());
  } else {
    goToTitle();
  }

  // Main loop
  let lastTime = performance.now();
  function loop(now) {
    animFrameId = requestAnimationFrame(loop);
    const dt = Math.min(0.11, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (state === 'PLAYING') {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        endRound();
        return;
      }

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) comboCount = 0;
      }
      if (dashTimer > 0) dashTimer -= dt;
      if (dashCooldown > 0) dashCooldown -= dt;
      if (feverTimer > 0) feverTimer -= dt;

      physics.isFever = feverTimer > 0;

      // Combine touch joystick + keyboard
      let moveX = joyVec.x;
      let moveZ = joyVec.z;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 1) {
        moveX /= mag;
        moveZ /= mag;
      }
      if (mag > 0.1) {
        const len = Math.hypot(moveX, moveZ);
        lastMoveDir = { x: moveX / len, z: moveZ / len };
      }

      const meme = getSelectedMeme();
      const speed =
        getMoveSpeed() *
        meme.speedMult *
        (dashTimer > 0 ? getDashMult() : 1) *
        (feverTimer > 0 ? 1.35 : 1);

      physics.drivePlayer(moveX, moveZ, speed);
      physics.step(dt);
      renderer.syncPhysics(physics, dashTimer > 0);

      // Restock city if mostly cleared!
      if (physics.getActivePropCount() < 14) {
        citySeed++;
        physics.spawnProps(generateCityProps(citySeed));
        timeLeft += 5;
        ui.showPopup('CITY RESTOCK! +5s');
      }

      ui.updateHud({
        score,
        comboMult: computeComboMultiplier(comboCount),
        size: playerSize,
        timeLeft,
        feverPct: feverTimer > 0 ? feverTimer / 6.0 : feverMeter,
        isFever: feverTimer > 0,
        dashReady: dashCooldown <= 0,
      });
    }

    renderer.update(dt, physics.playerBody, playerSize, state === 'TITLE');
  }

  animFrameId = requestAnimationFrame(loop);
}

window.run = run;
