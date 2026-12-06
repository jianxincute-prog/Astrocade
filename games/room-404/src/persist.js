// Save/load through lib.saveUserGameState (no localStorage in the sandbox).
import { S } from './state.js';
import { sanitizeSave } from './logic/save.js';

let timer = null;

export function persist() {
  if (S.mode !== 'play') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    try {
      const p = lib.saveUserGameState(JSON.parse(JSON.stringify(S.save)));
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* offline / not signed in */ }
  }, 250);
}

export async function loadSave() {
  try {
    const res = await Promise.race([
      lib.getUserGameState(),
      new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    S.save = sanitizeSave(res && res.state);
  } catch (e) {
    S.save = sanitizeSave(null);
  }
}
