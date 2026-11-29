/**
 * Audio manager for Sky Wheels 3D using lib.getAsset().
 */

export function createAudioManager() {
  const sfxCache = new Map();
  const tracks = new Map();
  let currentTrack = 'bgm_sky';
  let fadeTimer = null;
  let muted = false;
  let bgmStarted = false;
  const loadables = [];

  const BGM_VOLUME = 0.35;

  function loadAudio(id, loop = false, volume = 0.7, eager = true) {
    const asset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset(id) : null;
    if (!asset || !asset.url) return null;
    const audio = new Audio(asset.url);
    audio.loop = loop;
    audio.volume = volume;
    audio.preload = eager ? 'auto' : 'metadata';
    if (eager) loadables.push(audio);
    return audio;
  }

  function init() {
    // The night-sky track is only fetched when first needed, so it never delays loading.
    tracks.set('bgm_sky', loadAudio('bgm_sky', true, BGM_VOLUME));
    tracks.set('bgm_neon', loadAudio('bgm_neon', true, BGM_VOLUME, false));
    ['sfx_jump', 'sfx_coin', 'sfx_hit', 'sfx_fall', 'sfx_boost', 'sfx_perfect', 'sfx_crack', 'sfx_checkpoint'].forEach((id) => {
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

  const bgm = () => tracks.get(currentTrack) || tracks.get('bgm_sky') || null;

  function unlockAndPlayBgm() {
    const b = bgm();
    if (muted || !b) return;
    if (!bgmStarted || b.paused) {
      bgmStarted = true;
      b.play().catch(() => {});
    }
  }

  function pauseBgm() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
    tracks.forEach((a) => {
      if (a && !a.paused) a.pause();
      if (a) a.volume = BGM_VOLUME;
    });
  }

  /** Crossfades to another background track ('bgm_sky' | 'bgm_neon'); ignored if it is missing. */
  function setTrack(id) {
    const next = tracks.get(id);
    if (!next || id === currentTrack) return;
    const prev = bgm();
    currentTrack = id;
    if (fadeTimer) clearInterval(fadeTimer);
    if (muted || !bgmStarted) return; // plays from the new track the next time music starts
    next.volume = 0;
    next.play().catch(() => {});
    let t = 0;
    fadeTimer = setInterval(() => {
      t += 0.05;
      const k = Math.min(1, t / 1.0);
      next.volume = BGM_VOLUME * k;
      if (prev) prev.volume = BGM_VOLUME * (1 - k);
      if (k >= 1) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        if (prev) {
          prev.pause();
          prev.volume = BGM_VOLUME;
        }
      }
    }, 50);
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
    setTrack,
    playSfx,
    toggleMute,
    isMuted,
  };
}
