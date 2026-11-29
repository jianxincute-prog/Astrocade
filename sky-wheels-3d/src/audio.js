/**
 * Audio manager for Sky Wheels 3D using lib.getAsset().
 */

export function createAudioManager() {
  const sfxCache = new Map();
  let bgm = null;
  let muted = false;
  let bgmStarted = false;
  const loadables = [];

  function loadAudio(id, loop = false, volume = 0.7) {
    const asset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset(id) : null;
    if (!asset || !asset.url) return null;
    const audio = new Audio(asset.url);
    audio.loop = loop;
    audio.volume = volume;
    audio.preload = 'auto';
    loadables.push(audio);
    return audio;
  }

  function init() {
    bgm = loadAudio('bgm_sky', true, 0.35);
    ['sfx_jump', 'sfx_coin', 'sfx_hit', 'sfx_fall', 'sfx_boost'].forEach((id) => {
      const a = loadAudio(id, false, id === 'sfx_coin' ? 0.55 : 0.75);
      if (a) sfxCache.set(id, a);
    });
  }

  /**
   * Resolves when every audio element can play, or after timeoutMs (some mobile
   * browsers will not buffer before a user gesture, so never wait forever).
   */
  function preload(onProgress, timeoutMs = 2500) {
    const items = loadables.slice();
    if (items.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      let done = 0;
      const tick = () => {
        done++;
        if (onProgress) onProgress(done / items.length);
        if (done >= items.length) resolve();
      };
      items.forEach((a) => {
        if (a.readyState >= 3) {
          tick();
          return;
        }
        let fired = false;
        const once = () => {
          if (fired) return;
          fired = true;
          tick();
        };
        a.addEventListener('canplaythrough', once, { once: true });
        a.addEventListener('loadeddata', once, { once: true });
        a.addEventListener('error', once, { once: true });
        try {
          a.load();
        } catch {
          once();
        }
      });
      setTimeout(resolve, timeoutMs);
    });
  }

  function unlockAndPlayBgm() {
    if (muted || !bgm) return;
    if (!bgmStarted || bgm.paused) {
      bgmStarted = true;
      bgm.play().catch(() => {});
    }
  }

  function pauseBgm() {
    if (bgm && !bgm.paused) {
      bgm.pause();
    }
  }

  function playSfx(id) {
    if (muted) return;
    const base = sfxCache.get(id);
    if (!base) return;
    try {
      const clone = base.cloneNode();
      clone.volume = base.volume;
      clone.play().catch(() => {});
    } catch {
      // ignore playback errors
    }
  }

  function toggleMute() {
    muted = !muted;
    if (muted) {
      pauseBgm();
    } else {
      unlockAndPlayBgm();
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    init,
    preload,
    unlockAndPlayBgm,
    pauseBgm,
    playSfx,
    toggleMute,
    isMuted,
  };
}
