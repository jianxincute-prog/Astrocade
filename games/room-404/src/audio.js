// Procedural WebAudio: short SFX and a tiny step sequencer for menu/day/night music.
let AC = null, master = null, musGain = null, sfxGain = null;
let enabled = true;
let track = null, step = 0, nextT = 0;

export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    AC = new Ctor();
    master = AC.createGain(); master.gain.value = enabled ? 0.8 : 0; master.connect(AC.destination);
    musGain = AC.createGain(); musGain.gain.value = 0.22; musGain.connect(master);
    sfxGain = AC.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
  } catch (e) { AC = null; }
}

export function setSound(on) {
  enabled = on;
  if (master && AC) master.gain.setTargetAtTime(on ? 0.8 : 0, AC.currentTime, 0.05);
}

export function suspendAudio(s) {
  if (!AC) return;
  try { if (s) AC.suspend(); else AC.resume(); } catch (e) { /* ignore */ }
}

function tone(freq, dur, type, vol, when, slide, dest) {
  if (!AC) return;
  const t0 = when || AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || sfxGain);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, vol, freq) {
  if (!AC) return;
  const n = Math.floor(AC.sampleRate * dur);
  const buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(); s.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1200;
  const g = AC.createGain(); g.gain.value = vol || 0.3;
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start();
}

export const SFX = {
  tap: () => tone(660, 0.06, 'triangle', 0.18),
  coin: () => { tone(988, 0.08, 'square', 0.08); tone(1319, 0.12, 'square', 0.08, AC && AC.currentTime + 0.06); },
  perfect: () => { tone(784, 0.1, 'triangle', 0.25); tone(1175, 0.16, 'triangle', 0.22, AC && AC.currentTime + 0.07); },
  miss: () => tone(220, 0.12, 'sine', 0.15, 0, 0.7),
  build: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.22, AC && AC.currentTime + i * 0.06)); },
  error: () => tone(160, 0.18, 'square', 0.1, 0, 0.8),
  shoot: () => tone(1400, 0.05, 'triangle', 0.08, 0, 0.5),
  zap: () => { tone(1800, 0.06, 'square', 0.05, 0, 0.4); tone(2400, 0.05, 'square', 0.04, AC && AC.currentTime + 0.04, 0.5); },
  lob: () => tone(420, 0.18, 'sine', 0.12, 0, 1.6),
  thump: () => { noise(0.12, 0.22, 300); tone(140, 0.16, 'sine', 0.16, 0, 0.6); },
  share: () => { tone(880, 0.08, 'triangle', 0.16); tone(1320, 0.12, 'triangle', 0.14, AC && AC.currentTime + 0.06); },
  chime: () => { tone(1568, 0.4, 'sine', 0.12); tone(2093, 0.5, 'sine', 0.08, AC && AC.currentTime + 0.03); },
  flash: () => noise(0.08, 0.15, 3000),
  hitDoor: () => noise(0.09, 0.22, 400),
  poof: () => tone(900, 0.18, 'sine', 0.18, 0, 1.8),
  breach: () => { noise(0.35, 0.4, 250); tone(110, 0.4, 'sawtooth', 0.12, 0, 0.6); },
  bride: () => { [880, 784, 659, 523].forEach((f, i) => tone(f, 0.45, 'sine', 0.14, AC && AC.currentTime + i * 0.16, 0.9)); },
  song: () => { [659, 784, 659, 587].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, AC && AC.currentTime + i * 0.22)); },
  glide: () => tone(1200, 0.4, 'sine', 0.1, 0, 0.3),
  chains: () => { noise(0.18, 0.25, 2500); tone(1500, 0.12, 'square', 0.06, 0, 0.6); },
  boss: () => { tone(98, 0.8, 'sawtooth', 0.15, 0, 0.8); tone(147, 0.8, 'sawtooth', 0.1); },
  dawn: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'sine', 0.2, AC && AC.currentTime + i * 0.1)); },
  night: () => { tone(392, 0.5, 'sine', 0.18); tone(311, 0.7, 'sine', 0.18, AC && AC.currentTime + 0.25); },
  over: () => { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, AC && AC.currentTime + i * 0.18)); },
  repair: () => { noise(0.05, 0.2, 900); tone(700, 0.08, 'square', 0.06); },
};

// note numbers: semitones from A3 (220 Hz); null = rest
const TRACKS = {
  menu: { bpm: 84, lead: [12, null, 15, null, 19, null, 15, null, 10, null, 14, null, 17, null, 14, null], bass: [0, null, null, null, -2, null, null, null, -4, null, null, null, -5, null, null, null], wave: 'sine' },
  day: { bpm: 112, lead: [19, 23, 26, 23, 21, null, 19, null, 17, 21, 24, 21, 19, null, 16, null], bass: [7, null, 7, null, 5, null, 5, null, 2, null, 2, null, 0, null, 4, null], wave: 'triangle' },
  night: { bpm: 96, lead: [12, null, null, 13, 12, null, 8, null, 10, null, null, 11, 10, null, 7, null], bass: [0, null, 0, null, -1, null, -1, null, -4, null, -4, null, -5, null, -5, null], wave: 'sine' },
};

export function playMusic(name) {
  track = TRACKS[name] || null;
  step = 0;
  if (AC) nextT = AC.currentTime + 0.05;
}

export function musicTick() {
  if (!AC || !track || !enabled) return;
  const spb = 60 / track.bpm / 2;
  while (nextT < AC.currentTime + 0.15) {
    const i = step % 16;
    const l = track.lead[i], b = track.bass[i];
    if (l !== null && l !== undefined) tone(220 * Math.pow(2, l / 12), spb * 1.6, track.wave, 0.22, nextT, 0, musGain);
    if (b !== null && b !== undefined) tone(110 * Math.pow(2, b / 12), spb * 3.5, 'sine', 0.3, nextT, 0, musGain);
    nextT += spb; step++;
  }
}
