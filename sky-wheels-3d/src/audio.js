/**
 * Audio manager for Sky Wheels 3D using lib.getAsset().
 */

export function createAudioManager() {
  const sfxCache = new Map();
  let bgm = null;
  let muted = false;
  let bgmStarted = false;

  function loadAudio(id, loop = false, volume = 0.7) {
    const asset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset(id) : null;
    if (!asset || !asset.url) return null;
    const audio = new Audio(asset.url);
    audio.loop = loop;
    audio.volume = volume;
    audio.preload = 'auto';
    return audio;
  }

  function init() {
    bgm = loadAudio('bgm_sky', true, 0.35);
    ['sfx_jump', 'sfx_coin', 'sfx_hit', 'sfx_fall', 'sfx_boost'].forEach((id) => {
      const a = loadAudio(id, false, id === 'sfx_coin' ? 0.55 : 0.75);
      if (a) sfxCache.set(id, a);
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
    unlockAndPlayBgm,
    pauseBgm,
    playSfx,
    toggleMute,
    isMuted,
  };
}
