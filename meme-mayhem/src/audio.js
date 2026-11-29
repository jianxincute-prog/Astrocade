/**
 * Audio manager: preloads BGM & SFX from lib.getAsset, handles mute & SFX throttling.
 */

export class AudioManager {
  constructor() {
    this.enabled = true;
    this.bgm = null;
    this.sfxUrls = {};
    this.lastSfxTime = {};
    this.unlocked = false;
  }

  init(soundEnabled = true) {
    this.enabled = Boolean(soundEnabled);
    const ids = ['bgm_chaos', 'sfx_launch', 'sfx_smash', 'sfx_boom', 'sfx_unlock'];
    for (const id of ids) {
      const asset = window.lib.getAsset(id);
      if (!asset) continue;
      const url = asset.url || asset.opus_url;
      if (!url) continue;
      if (id === 'bgm_chaos') {
        this.bgm = new Audio(url);
        this.bgm.loop = true;
        this.bgm.volume = 0.34;
      } else {
        this.sfxUrls[id] = url;
      }
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.bgm) {
      this.bgm.pause();
    } else if (this.enabled && this.unlocked && this.bgm) {
      this.bgm.play().catch(() => {});
    }
  }

  unlockAndStartBgm() {
    this.unlocked = true;
    if (this.enabled && this.bgm && this.bgm.paused) {
      this.bgm.play().catch(() => {});
    }
  }

  playSfx(id, volume = 0.65, minIntervalMs = 70) {
    if (!this.enabled) return;
    const url = this.sfxUrls[id];
    if (!url) return;
    const now = performance.now();
    if (this.lastSfxTime[id] && now - this.lastSfxTime[id] < minIntervalMs) {
      return;
    }
    this.lastSfxTime[id] = now;
    try {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.play().catch(() => {});
    } catch {
      // Ignore autoplay blocks
    }
  }
}
