/* Procedural gamelan-flavored audio (WebAudio, no asset files) and haptics through lib.haptics.
   Audio only starts after the first player gesture. */
let AC = null, musicT = null, master = null, gestured = false;
let settings = { sound: true, vib: true };
export function setAudioSettings(s) { settings = s; }
export function unlockAudio() { gestured = true; ac(); }
function ac() {
  if (!gestured) return null;
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination); }
    catch (e) { AC = null; }
  }
  if (AC && AC.state === "suspended") AC.resume();
  return AC;
}
export function tone(f, d = .15, type = "sine", v = .12, when = 0, bell = false) {
  if (!settings.sound) return; const a = ac(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .008); g.gain.exponentialRampToValueAtTime(.0005, t0 + d);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + d + .02);
  if (bell) { // inharmonic partial like a bonang kettle
    const o2 = a.createOscillator(), g2 = a.createGain(); o2.frequency.value = f * 2.76;
    g2.gain.setValueAtTime(v * .25, t0); g2.gain.exponentialRampToValueAtTime(.0005, t0 + d * .6);
    o2.connect(g2); g2.connect(master); o2.start(t0); o2.stop(t0 + d);
  }
}
const SLENDRO = [293.7, 336.6, 387.0, 445.8, 509.2, 587.3];
export const sfx = {
  tap: () => tone(720, .07, "triangle", .07),
  age: () => { tone(SLENDRO[2], .35, "sine", .12, 0, true); tone(SLENDRO[4], .45, "sine", .1, .08, true); },
  good: () => { [0, 2, 4].forEach((i, k) => tone(SLENDRO[i] * 2, .3, "sine", .1, k * .07, true)); },
  bad: () => { tone(196, .25, "triangle", .12); tone(165, .35, "triangle", .1, .12); },
  coin: () => { tone(988, .1, "square", .05); tone(1319, .25, "square", .05, .08); },
  win: () => { [0, 1, 2, 3, 4, 5].forEach((i, k) => tone(SLENDRO[i] * 2, .4, "sine", .1, k * .08, true)); }
};
export function startMusic() {
  stopMusic(); if (!settings.sound) return; let step = 0;
  const pat = [0, 2, 1, 3, 2, 4, 3, 1];
  musicT = setInterval(() => {
    if (document.hidden) return;
    tone(SLENDRO[pat[step % 8]], .9, "sine", .035, 0, true);
    if (step % 4 === 0) tone(SLENDRO[0] / 2, 1.4, "sine", .04);
    step++;
  }, 420);
}
export function stopMusic() { if (musicT) { clearInterval(musicT); musicT = null; } }
/* light: UI/tap, medium: bad outcome, heavy: big drama, win: success */
const HAPTIC = { light: "tick", tap: "tap", medium: "error", heavy: "thud", win: "success" };
export function haptic(kind) {
  if (!settings.vib || !window.lib || !window.lib.haptics) return;
  lib.haptics.play(HAPTIC[kind] || "tap");
}
