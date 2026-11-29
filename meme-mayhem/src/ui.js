/**
 * Minimal, thumb-friendly mobile-first UI overlays for 3D Meme Rampage.
 */

import { MEMES } from './constants.js';
import { getUnlockedMemeIds, getSizeTierLabel } from './scoring.js';

export class UIManager {
  constructor(callbacks) {
    this.cb = callbacks;
    this.root = document.getElementById('ui-root');
    this._injectStyles();
    this._buildDom();
  }

  _injectStyles() {
    if (document.getElementById('mm-styles')) return;
    const style = document.createElement('style');
    style.id = 'mm-styles';
    style.textContent = `
      .mm-screen {
        position: absolute;
        inset: 0;
        display: none;
        flex-direction: column;
        justify-content: space-between;
        padding: 26px 22px 32px;
        pointer-events: none;
      }
      .mm-screen.active { display: flex; }
      .mm-interactive { pointer-events: auto; }

      .mm-title-logo {
        margin-top: -12px;
        text-align: center;
      }
      .mm-title-text {
        font-size: 68px;
        font-weight: 900;
        line-height: 0.95;
        letter-spacing: -1px;
        color: #ffbe0b;
        text-shadow: 0 6px 0 #d90429, 0 12px 24px rgba(0,0,0,0.45);
        transform: rotate(-2deg);
      }

      .mm-bottom-stack {
        display: flex;
        flex-direction: column;
        gap: 16px;
        align-items: center;
        margin-bottom: 16px;
      }
      .mm-btn-row {
        display: flex;
        gap: 16px;
        justify-content: center;
        width: 100%;
      }
      .mm-btn {
        min-width: 96px;
        min-height: 96px;
        border: none;
        border-radius: 26px;
        font-size: 26px;
        font-weight: 900;
        color: #fff;
        cursor: pointer;
        box-shadow: 0 8px 0 rgba(0,0,0,0.32), 0 14px 28px rgba(0,0,0,0.3);
        transition: transform 0.1s ease;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 12px 22px;
      }
      .mm-btn:active { transform: translateY(4px) scale(0.97); }
      .mm-btn-play {
        width: 82%;
        max-width: 440px;
        min-height: 108px;
        font-size: 38px;
        background: linear-gradient(180deg, #ffbe0b, #fb5607);
        color: #1a1033;
      }
      .mm-btn-purple { background: linear-gradient(180deg, #9b5de5, #7209b7); flex: 1; max-width: 210px; }
      .mm-btn-cyan { background: linear-gradient(180deg, #00bbf9, #3a86ff); flex: 1; max-width: 210px; }
      .mm-btn-red { background: linear-gradient(180deg, #ff4d6d, #d90429); }

      .mm-icon-btn {
        width: 96px;
        height: 96px;
        border-radius: 24px;
        border: 3px solid rgba(255,255,255,0.28);
        background: rgba(26, 16, 51, 0.72);
        color: #fff;
        font-size: 32px;
        font-weight: 900;
        cursor: pointer;
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .mm-icon-btn:active { transform: scale(0.94); }

      /* HUD */
      .mm-hud-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
      }
      .mm-pill {
        background: rgba(26, 16, 51, 0.78);
        border: 3px solid rgba(255,255,255,0.22);
        border-radius: 22px;
        padding: 10px 16px;
        color: #fff;
        backdrop-filter: blur(8px);
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .mm-pill-label {
        font-size: 13px;
        font-weight: 800;
        opacity: 0.75;
        letter-spacing: 1px;
      }
      .mm-pill-val {
        font-size: 32px;
        font-weight: 900;
        line-height: 1.05;
      }
      .mm-timer-warn { color: #ff4d6d; }
      .mm-combo-badge {
        margin-top: 6px;
        background: #f72585;
        color: #fff;
        font-size: 20px;
        font-weight: 900;
        padding: 4px 14px;
        border-radius: 999px;
        display: none;
      }

      /* Fever bar */
      .mm-fever-wrap {
        width: 170px;
        height: 14px;
        background: rgba(0,0,0,0.45);
        border-radius: 999px;
        overflow: hidden;
        margin-top: 6px;
        border: 2px solid rgba(255,255,255,0.25);
      }
      .mm-fever-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #ffbe0b, #f72585);
        transition: width 0.12s linear;
      }
      .mm-fever-active {
        background: linear-gradient(90deg, #00f5d4, #ffbe0b, #f72585);
      }

      /* Bottom Controls */
      .mm-hud-bottom {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        padding: 0 8px 12px;
      }
      .mm-joy-base {
        width: 148px;
        height: 148px;
        border-radius: 50%;
        background: rgba(255,255,255,0.12);
        border: 4px solid rgba(255,255,255,0.28);
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .mm-joy-knob {
        width: 68px;
        height: 68px;
        border-radius: 50%;
        background: rgba(255, 190, 11, 0.9);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        transform: translate(0px, 0px);
      }
      .mm-dash-btn {
        width: 124px;
        height: 124px;
        border-radius: 50%;
        border: 5px solid #fff;
        background: linear-gradient(180deg, #f72585, #7209b7);
        color: #fff;
        font-size: 26px;
        font-weight: 900;
        box-shadow: 0 8px 0 rgba(0,0,0,0.35), 0 12px 24px rgba(247,37,133,0.45);
        cursor: pointer;
        transition: transform 0.08s ease, opacity 0.15s ease;
      }
      .mm-dash-btn:active { transform: scale(0.92); }
      .mm-dash-btn.cooldown { opacity: 0.48; }

      /* Modal Cards */
      .mm-modal-bg {
        position: absolute;
        inset: 0;
        background: rgba(16, 8, 36, 0.82);
        backdrop-filter: blur(10px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 24px;
        pointer-events: auto;
      }
      .mm-modal-bg.active { display: flex; }
      .mm-card {
        width: 100%;
        max-width: 580px;
        max-height: 86vh;
        overflow-y: auto;
        background: #24164a;
        border: 4px solid #7209b7;
        border-radius: 32px;
        padding: 28px 24px;
        color: #fff;
        display: flex;
        flex-direction: column;
        gap: 18px;
        box-shadow: 0 24px 60px rgba(0,0,0,0.6);
      }
      .mm-card-title {
        font-size: 36px;
        font-weight: 900;
        text-align: center;
        color: #ffbe0b;
        margin: 0;
      }

      .mm-gallery-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 14px;
      }
      .mm-gallery-item {
        background: rgba(255,255,255,0.08);
        border: 3px solid transparent;
        border-radius: 22px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        text-align: center;
      }
      .mm-gallery-item.selected { border-color: #ffbe0b; background: rgba(255,190,11,0.16); }
      .mm-gallery-item.locked { opacity: 0.5; }
      .mm-gallery-item img { width: 84px; height: 84px; object-fit: contain; }

      .mm-lb-list { display: flex; flex-direction: column; gap: 10px; }
      .mm-lb-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(255,255,255,0.08);
        padding: 14px 18px;
        border-radius: 16px;
        font-size: 22px;
        font-weight: 800;
      }

      .mm-popup {
        position: fixed;
        left: 50%;
        top: 30%;
        transform: translate(-50%, -50%) scale(0.7);
        font-size: 46px;
        font-weight: 900;
        color: #ffbe0b;
        text-shadow: 0 4px 0 #d90429, 0 8px 18px rgba(0,0,0,0.5);
        pointer-events: none;
        opacity: 0;
        transition: transform 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.35s ease;
        z-index: 30;
        white-space: nowrap;
      }
      .mm-popup.show {
        opacity: 1;
        transform: translate(-50%, -95%) scale(1.08);
      }

      .mm-edit-banner {
        position: absolute;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 245, 212, 0.92);
        color: #1a1033;
        font-size: 20px;
        font-weight: 900;
        padding: 10px 22px;
        border-radius: 999px;
        pointer-events: auto;
      }
    `;
    document.head.appendChild(style);
  }

  _buildDom() {
    this.root.innerHTML = `
      <!-- TITLE SCREEN -->
      <div id="scr-title" class="mm-screen active">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div class="mm-pill">
            <span class="mm-pill-label">BEST</span>
            <span id="title-best" class="mm-pill-val">0</span>
          </div>
          <button id="btn-help" class="mm-icon-btn mm-interactive" aria-label="Help">?</button>
        </div>

        <div class="mm-title-logo">
          <div class="mm-title-text">MEME<br>MAYHEM</div>
        </div>

        <div class="mm-bottom-stack">
          <button id="btn-play" class="mm-btn mm-btn-play mm-interactive">RAMPAGE!</button>
          <div class="mm-btn-row">
            <button id="btn-memes" class="mm-btn mm-btn-purple mm-interactive">MEMES</button>
            <button id="btn-ranks" class="mm-btn mm-btn-cyan mm-interactive">RANKS</button>
          </div>
        </div>
      </div>

      <!-- PLAYING HUD -->
      <div id="scr-hud" class="mm-screen">
        <div class="mm-hud-top">
          <div style="display:flex;flex-direction:column;align-items:flex-start;">
            <div class="mm-pill">
              <span class="mm-pill-label">SCORE</span>
              <span id="hud-score" class="mm-pill-val">0</span>
            </div>
            <div id="hud-combo" class="mm-combo-badge">x2 COMBO!</div>
          </div>

          <div class="mm-pill">
            <span id="hud-tier" class="mm-pill-label">SMOL 1.0x</span>
            <span id="hud-timer" class="mm-pill-val">60</span>
            <div class="mm-fever-wrap">
              <div id="hud-fever-fill" class="mm-fever-fill"></div>
            </div>
          </div>

          <button id="btn-pause" class="mm-icon-btn mm-interactive" aria-label="Pause">II</button>
        </div>

        <div class="mm-hud-bottom">
          <div id="joy-base" class="mm-joy-base">
            <div id="joy-knob" class="mm-joy-knob"></div>
          </div>
          <button id="btn-dash" class="mm-dash-btn mm-interactive">DASH!</button>
        </div>
      </div>

      <!-- GALLERY MODAL -->
      <div id="mod-gallery" class="mm-modal-bg">
        <div class="mm-card">
          <h2 class="mm-card-title">MEME HEROES</h2>
          <div id="gallery-grid" class="mm-gallery-grid"></div>
          <button id="btn-close-gallery" class="mm-btn mm-btn-cyan" style="width:100%;max-width:none;">DONE</button>
        </div>
      </div>

      <!-- LEADERBOARD MODAL -->
      <div id="mod-ranks" class="mm-modal-bg">
        <div class="mm-card">
          <h2 class="mm-card-title">TOP CHAOS</h2>
          <div id="lb-list" class="mm-lb-list"></div>
          <button id="btn-close-ranks" class="mm-btn mm-btn-cyan" style="width:100%;max-width:none;">CLOSE</button>
        </div>
      </div>

      <!-- HELP MODAL -->
      <div id="mod-help" class="mm-modal-bg">
        <div class="mm-card">
          <h2 class="mm-card-title">HOW TO PLAY</h2>
          <div style="font-size:22px;line-height:1.45;text-align:center;">
            1. Drag to roll your Meme Hero across the city.<br><br>
            2. Smash smaller objects to GROW bigger!<br><br>
            3. Tap DASH! to burst through crowds &amp; TNT.<br><br>
            4. Fill FEVER to crush even giant buildings!
          </div>
          <button id="btn-close-help" class="mm-btn mm-btn-play" style="width:100%;max-width:none;min-height:96px;font-size:28px;">LET'S GO!</button>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div id="mod-pause" class="mm-modal-bg">
        <div class="mm-card">
          <h2 class="mm-card-title">PAUSED</h2>
          <button id="btn-resume" class="mm-btn mm-btn-play" style="width:100%;max-width:none;">RESUME</button>
          <button id="btn-sound" class="mm-btn mm-btn-purple" style="width:100%;max-width:none;">SOUND: ON</button>
          <button id="btn-quit" class="mm-btn mm-btn-red" style="width:100%;max-width:none;">HOME</button>
        </div>
      </div>

      <!-- GAME OVER MODAL -->
      <div id="mod-gameover" class="mm-modal-bg">
        <div class="mm-card" style="text-align:center;">
          <h2 class="mm-card-title">RAMPAGE OVER!</h2>
          <div style="display:flex;justify-content:space-around;">
            <div>
              <div class="mm-pill-label">SCORE</div>
              <div id="go-score" style="font-size:48px;font-weight:900;color:#fff;">0</div>
            </div>
            <div>
              <div class="mm-pill-label">MAX SIZE</div>
              <div id="go-size" style="font-size:48px;font-weight:900;color:#00f5d4;">1.0x</div>
            </div>
          </div>
          <div id="go-unlock-banner" style="display:none;background:#f72585;padding:12px;border-radius:18px;font-size:22px;font-weight:900;"></div>
          <button id="btn-retry" class="mm-btn mm-btn-play" style="width:100%;max-width:none;">PLAY AGAIN</button>
          <button id="btn-go-home" class="mm-btn mm-btn-purple" style="width:100%;max-width:none;">HOME</button>
        </div>
      </div>

      <!-- EDIT MODE OVERLAY -->
      <div id="scr-edit" class="mm-screen">
        <div class="mm-edit-banner">EDIT MODE — Drag Spawn Position</div>
      </div>

      <div id="mm-popup" class="mm-popup"></div>
    `;

    document.getElementById('btn-play').addEventListener('click', () => this.cb.onPlay());
    document.getElementById('btn-memes').addEventListener('click', () => this.cb.onOpenGallery());
    document.getElementById('btn-ranks').addEventListener('click', () => this.cb.onOpenRanks());
    document.getElementById('btn-help').addEventListener('click', () => this.showModal('mod-help'));

    document.getElementById('btn-close-gallery').addEventListener('click', () => this.hideModals());
    document.getElementById('btn-close-ranks').addEventListener('click', () => this.hideModals());
    document.getElementById('btn-close-help').addEventListener('click', () => this.hideModals());

    document.getElementById('btn-pause').addEventListener('click', () => this.cb.onPause());
    document.getElementById('btn-resume').addEventListener('click', () => this.cb.onResume());
    document.getElementById('btn-sound').addEventListener('click', () => this.cb.onToggleSound());
    document.getElementById('btn-quit').addEventListener('click', () => this.cb.onHome());

    document.getElementById('btn-retry').addEventListener('click', () => this.cb.onPlay());
    document.getElementById('btn-go-home').addEventListener('click', () => this.cb.onHome());

    const dashBtn = document.getElementById('btn-dash');
    dashBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.cb.onDash();
    });
  }

  showScreen(id) {
    for (const el of this.root.querySelectorAll('.mm-screen')) {
      el.classList.toggle('active', el.id === id);
    }
  }

  showModal(id) {
    this.hideModals();
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  hideModals() {
    for (const el of this.root.querySelectorAll('.mm-modal-bg')) {
      el.classList.remove('active');
    }
  }

  updateTitleBest(bestScore) {
    document.getElementById('title-best').textContent = Math.floor(bestScore);
  }

  updateJoystickVisual(nx, nz) {
    const knob = document.getElementById('joy-knob');
    if (knob) {
      knob.style.transform = `translate(${nx * 44}px, ${nz * 44}px)`;
    }
  }

  updateHud({ score, comboMult, size, timeLeft, feverPct, isFever, dashReady }) {
    document.getElementById('hud-score').textContent = Math.floor(score);
    document.getElementById('hud-tier').textContent = `${getSizeTierLabel(size)} ${size.toFixed(1)}x`;

    const timerEl = document.getElementById('hud-timer');
    const secs = Math.max(0, Math.ceil(timeLeft));
    timerEl.textContent = secs;
    timerEl.classList.toggle('mm-timer-warn', secs <= 10);

    const comboEl = document.getElementById('hud-combo');
    if (comboMult > 1) {
      comboEl.style.display = 'block';
      comboEl.textContent = `x${comboMult} COMBO!`;
    } else {
      comboEl.style.display = 'none';
    }

    const fill = document.getElementById('hud-fever-fill');
    fill.style.width = `${Math.max(0, Math.min(100, feverPct * 100))}%`;
    fill.classList.toggle('mm-fever-active', isFever);

    const dashBtn = document.getElementById('btn-dash');
    dashBtn.classList.toggle('cooldown', !dashReady);
  }

  updateSoundButton(enabled) {
    document.getElementById('btn-sound').textContent = `SOUND: ${enabled ? 'ON' : 'OFF'}`;
  }

  renderGallery(bestScore, selectedId) {
    const unlocked = new Set(getUnlockedMemeIds(bestScore));
    const grid = document.getElementById('gallery-grid');
    grid.innerHTML = '';

    for (const m of MEMES) {
      const isUnlocked = unlocked.has(m.id);
      const asset = window.lib.getAsset(m.assetId);
      const card = document.createElement('div');
      card.className = `mm-gallery-item ${m.id === selectedId ? 'selected' : ''} ${isUnlocked ? '' : 'locked'}`;
      card.innerHTML = `
        ${asset ? `<img src="${asset.url}" alt="${m.name}">` : ''}
        <div style="font-size:20px;font-weight:900;">${m.name}</div>
        <div style="font-size:14px;font-weight:800;color:#ffbe0b;">${isUnlocked ? m.tag : `UNLOCK: ${m.unlockScore}`}</div>
      `;
      if (isUnlocked) {
        card.addEventListener('click', () => {
          this.cb.onSelectMeme(m.id);
          this.renderGallery(bestScore, m.id);
        });
      }
      grid.appendChild(card);
    }
    this.showModal('mod-gallery');
  }

  renderLeaderboard(data) {
    const list = document.getElementById('lb-list');
    list.innerHTML = '';
    const entries = (data && data.entries) || [];
    if (entries.length === 0) {
      list.innerHTML = `<div style="text-align:center;opacity:0.75;font-size:20px;padding:24px;">No scores yet — be the first!</div>`;
    } else {
      entries.forEach((entry, idx) => {
        const row = document.createElement('div');
        row.className = 'mm-lb-row';
        row.innerHTML = `
          <span>#${idx + 1} ${entry.username || 'Player'}</span>
          <span style="color:#ffbe0b;">${Math.floor(entry.score)}</span>
        `;
        list.appendChild(row);
      });
    }
    this.showModal('mod-ranks');
  }

  showGameOver({ score, maxSize, newlyUnlocked }) {
    document.getElementById('go-score').textContent = Math.floor(score);
    document.getElementById('go-size').textContent = `${maxSize.toFixed(1)}x`;
    const banner = document.getElementById('go-unlock-banner');
    if (newlyUnlocked && newlyUnlocked.length > 0) {
      banner.style.display = 'block';
      banner.textContent = `UNLOCKED: ${newlyUnlocked.map((m) => m.name).join(', ')}!`;
    } else {
      banner.style.display = 'none';
    }
    this.showModal('mod-gameover');
  }

  showPopup(text) {
    const el = document.getElementById('mm-popup');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._popupTimer);
    this._popupTimer = setTimeout(() => el.classList.remove('show'), 720);
  }
}
