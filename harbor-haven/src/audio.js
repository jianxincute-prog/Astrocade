// WebAudio sound: decoded buffers for one-shots, a looping mower, and background music that never drops out.
//
// Music: two tracks alternate with crossfades, silence at either end of a file is trimmed, and a watchdog
// re-schedules the next track ahead of time and nudges the context back to life after interruptions.
// If decoding fails the music falls back to a looping <audio> element.

let ctx = null;
const buffers = {};
const trims = {};
let musicGain = null;
let sfxGain = null;
let mowerSrc = null;
let mowerGain = null;
let settings = { music: 0.5, sfx: 0.8, muted: false };

const MUSIC = ['music', 'music_b'];
const SOUNDS = [...MUSIC, 'sfx_mower', 'sfx_scrape', 'sfx_hammer', 'sfx_paint', 'sfx_cash', 'sfx_pry_a', 'sfx_pry_b', 'sfx_pry_c', 'sfx_pry_d', 'sfx_debris', 'sfx_scrub', 'sfx_sparkle',
  'sfx_fanfare', 'sfx_pickup', 'sfx_glass', 'sfx_whoosh', 'sfx_box', 'sfx_click', 'sfx_leaves',
  'loop_scrape', 'loop_scrub', 'loop_roller', 'sfx_step_grass', 'sfx_step_wood', 'amb_yard', 'sfx_gull', 'sfx_bell', 'sfx_splash'];
const CROSSFADE = 3;

let wantMusic = false;
let current = null; // { src, gain, end, idx }
let trackIdx = 0;
let fallbackEl = null;
let watchdog = null;

export function initAudio(cfg) {
  settings = { ...settings, ...cfg };
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return;
  }
  musicGain = ctx.createGain();
  sfxGain = ctx.createGain();
  musicGain.connect(ctx.destination);
  sfxGain.connect(ctx.destination);
  applyVolumes();
  for (const id of SOUNDS) {
    const a = lib.getAsset(id);
    if (!a) continue;
    fetch(a.url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        buffers[id] = buf;
        if (id === 'amb_yard' && wantMusic) startAmbience();
        if (MUSIC.includes(id)) trims[id] = findAudible(buf);
        if (MUSIC.includes(id)) tickMusic();
      })
      .catch(() => {});
  }
  // any touch, click or key brings a suspended context back (browsers only allow it inside a gesture)
  const wake = () => resume();
  for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, wake, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  watchdog = setInterval(tickMusic, 500);
}

/** [offset, duration] of the audible part of a buffer (skips silent lead-in / tail). */
function findAudible(buf) {
  const data = buf.getChannelData(0);
  const th = 0.004;
  let a = 0;
  let b = data.length - 1;
  while (a < data.length && Math.abs(data[a]) < th) a++;
  while (b > a && Math.abs(data[b]) < th) b--;
  const sr = buf.sampleRate;
  const off = a / sr;
  const dur = Math.max(1, (b - a) / sr);
  return [off, dur];
}

function applyVolumes() {
  if (!ctx) return;
  musicGain.gain.value = settings.muted ? 0 : settings.music * 0.6;
  sfxGain.gain.value = settings.muted ? 0 : settings.sfx;
  if (fallbackEl) fallbackEl.volume = settings.muted ? 0 : settings.music * 0.6;
}

export function setVolumes(cfg) {
  settings = { ...settings, ...cfg };
  applyVolumes();
}

export const isMuted = () => settings.muted;

export function resume() {
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') {
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }
  if (fallbackEl && wantMusic && fallbackEl.paused) fallbackEl.play().catch(() => {});
}

export function startMusic() {
  wantMusic = true;
  tickMusic();
  startAmbience();
  // decoding failed or is very slow: stream the track through a plain element instead
  setTimeout(() => {
    if (!wantMusic || current || fallbackEl) return;
    const a = lib.getAsset('music');
    if (!a) return;
    fallbackEl = new Audio(a.url);
    fallbackEl.loop = true;
    fallbackEl.crossOrigin = 'anonymous';
    applyVolumes();
    fallbackEl.play().catch(() => {});
  }, 9000);
}

/** Keep music going: schedule the next track before the current one ends, crossfading between them. */
function tickMusic() {
  if (!ctx || !wantMusic) return;
  if (ctx.state === 'suspended') resume();
  const now = ctx.currentTime;
  if (current && now < current.end - CROSSFADE - 1.5) return;
  const ready = MUSIC.filter((id) => buffers[id]);
  if (!ready.length) return;
  if (fallbackEl) { fallbackEl.pause(); fallbackEl = null; }
  const id = ready[trackIdx % ready.length];
  trackIdx++;
  const [off, dur] = trims[id] || [0, buffers[id].duration];
  const start = current ? Math.max(now, current.end - CROSSFADE) : now + 0.05;
  const src = ctx.createBufferSource();
  src.buffer = buffers[id];
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(1, start + (current ? CROSSFADE : 1.2));
  g.gain.setValueAtTime(1, start + dur - CROSSFADE);
  g.gain.linearRampToValueAtTime(0.0001, start + dur);
  src.connect(g).connect(musicGain);
  src.start(start, off, dur);
  src.onended = () => { try { g.disconnect(); } catch (e) { /* already gone */ } };
  current = { src, gain: g, end: start + dur, id };
}

const lastPlay = {};
export function play(id, { vol = 1, rate = 1, minGap = 0 } = {}) {
  if (!ctx || !buffers[id]) return;
  const now = ctx.currentTime;
  if (minGap && lastPlay[id] && now - lastPlay[id] < minGap) return;
  lastPlay[id] = now;
  const src = ctx.createBufferSource();
  src.buffer = buffers[id];
  src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(g).connect(sfxGain);
  src.start();
}

// ---------- continuous loops (mower engine, scraping, scrubbing, rolling) ----------
const loops = {};
/** Fade a seamless loop in or out. Music dips a little while a tool is running so the work sounds sit on top. */
export function loop(id, on, vol = 0.5) {
  if (!ctx || !buffers[id]) return;
  let l = loops[id];
  if (on && !l) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[id];
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(g).connect(sfxGain);
    src.start(0, Math.random() * buffers[id].duration);
    l = loops[id] = { src, g };
  }
  if (!l) return;
  l.g.gain.setTargetAtTime(on ? vol : 0.0001, ctx.currentTime, on ? 0.05 : 0.12);
  if (!on) {
    delete loops[id];
    setTimeout(() => { try { l.src.stop(); } catch (e) { /* stopped */ } }, 700);
  }
  const busy = Object.keys(loops).length > 0;
  musicGain.gain.setTargetAtTime(settings.muted ? 0 : settings.music * 0.6 * (busy ? 0.7 : 1), ctx.currentTime, 0.3);
}

export function stopLoops() {
  for (const id of Object.keys(loops)) loop(id, false);
}

export function mower(on) {
  loop('sfx_mower', on, 0.45);
}

// ---------- harbor ambience: waves & creaking ropes, plus the odd gull or buoy bell; quieter inside ----------
let amb = null;
function startAmbience() {
  if (!ctx || amb || !buffers.amb_yard) return;
  const src = ctx.createBufferSource();
  src.buffer = buffers.amb_yard;
  src.loop = true;
  const g = ctx.createGain();
  g.gain.value = 0.0001;
  src.connect(g).connect(sfxGain);
  src.start();
  amb = { src, g, level: 0 };
}

/** level 0..1: 1 out in the yard, low inside the house. */
export function ambience(level) {
  if (!amb) { if (wantMusic) startAmbience(); return; }
  if (Math.abs(level - amb.level) < 0.02) return;
  amb.level = level;
  amb.g.gain.setTargetAtTime(Math.max(0.0001, level * 0.28), ctx.currentTime, 0.6);
}

/** Every 9–20 s outdoors a gull flies past (most often) or the buoy bell rings, panned left/right at random. */
let nextCall = 8;
/** Distant harbor sounds: gulls by day; at night the gulls sleep and only the buoy bell rings now and then. */
export function harborCalls(dt, night = 0) {
  if (!ctx || !amb || amb.level < 0.5 || settings.muted) return;
  nextCall -= dt;
  if (nextCall > 0) return;
  nextCall = 9 + Math.random() * 11;
  const id = night < 0.6 && Math.random() < 0.7 ? 'sfx_gull' : 'sfx_bell';
  const buf = buffers[id];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const g = ctx.createGain();
  g.gain.value = (id === 'sfx_gull' ? 0.22 : 0.18) * amb.level;
  let out = src.connect(g);
  if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; out = out.connect(pan); }
  out.connect(sfxGain);
  src.start();
}

/** Snapshot for diagnostics: context state, decoded sounds and the track playing. */
export const status = () => ({ ctx: ctx && ctx.state, decoded: Object.keys(buffers).length, track: current && current.id, fallback: !!fallbackEl, want: wantMusic });
