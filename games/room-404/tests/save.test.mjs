import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeSave, defaultSave } from '../src/logic/save.js';
import { readFileSync } from 'node:fs';

test('garbage gives defaults', () => {
  assert.deepEqual(sanitizeSave(null), defaultSave());
  assert.deepEqual(sanitizeSave('x'), defaultSave());
});

test('run is clamped and deduplicated', () => {
  const s = sanitizeSave({
    best: 3042, language: 'ar', settings: { quality: 'ultra', sound: false },
    run: { day: 4, coins: 120, turrets: [{ type: 'lantern', lvl: 99 }, { type: 'nope', lvl: 2 }],
      supports: [{ type: 'fridge', lvl: 2 }, { type: 'fridge', lvl: 3 }], defs: { door: { lvl: 2, hp: 9999 } },
      items: ['salt', 'bad', 'charm', 'plank', 'battery'] },
  });
  assert.equal(s.language, 'ar'); assert.equal(s.settings.quality, 'auto'); assert.equal(s.settings.sound, false);
  assert.equal(s.run.turrets[0].lvl, 10); assert.equal(s.run.turrets[1], null);
  assert.equal(s.run.supports[1], null);
  assert.equal(s.run.defs.door.hp, 140); assert.equal(s.run.defs.window.hp, 60);
  assert.deepEqual(s.run.items, ['salt', 'charm', 'plank']);
});

test('every language has every string key', () => {
  const cfg = JSON.parse(readFileSync(new URL('../game_config.json', import.meta.url)));
  const en = Object.keys(cfg.strings.en);
  for (const l of ['id', 'ar', 'es', 'fr']) assert.deepEqual(Object.keys(cfg.strings[l]).sort(), en.slice().sort(), l);
  assert.equal(cfg.persistent_storage_config.leaderboard.sort_ascending, false);
});
