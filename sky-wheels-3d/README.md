# Sky Wheels 3D

An absurd 3D physics-based endless wheelchair sky-parkour arcade game built with Three.js and cannon-es.

## Code Structure
- `game.js` — Main entry (`run(mode)` / `window.run = run`), game loop, input, HUD, haptics, and leaderboard/save integration.
- `src/courseGenerator.js` — Pure procedural endless course generator (guarantees passable gaps and clear lanes).
- `src/physicsMath.js` — Pure steering, speed, ramp support, and scoring math.
- `src/wheelchairRig.js` — 3D articulated wheelchair & rider rig with cannon-es ragdoll wipeout physics.
- `src/world3d.js` — Three.js scene, sky themes, clouds, wooden planks, obstacles, coins, and particle bursts.
- `src/audio.js` — Audio manager for BGM and SFX via `lib.getAsset()`.
- `src/i18n.js` — Player-facing text in English (default), Indonesian and Arabic; `t(key, params)`, RTL flag.
- `src/quality.js` — Pure graphics tier presets (low/mid/high), device-based starting tier, and FPS monitor for auto-downgrade.
- `src/editMode.js` — Interactive Edit mode for positioning start offset and customizing colors.
- `tests/core.test.mjs` — Unit tests for procedural course generation and physics math.

## First-time tutorial (FTUE)
On a player's first runs, `generateNextSegment({ ftue: true })` serves 4 scripted obstacle-free planks (steer coins -> one 5.0-unit gap needing a jump -> boost coin line -> breathing room). `game.js` shows one short hint per stage and pulses the JUMP/BOOST button on touch devices. Completion is stored as `ftueDone` in `lib.saveUserGameState` next to `bestScore`.

## Loading screen & main menu
`index.html` shows a themed loading screen (rolling wheelchair progress bar) from the first paint. `game.js` loads saved state, preloads title/plank images and all audio (8s hard cap, audio capped at 2.5s because mobile browsers may not buffer before a tap), keeps the screen up for at least 0.8s, then fades it out. The main menu has PLAY, Settings, Help and Sound buttons (96x96) over the live 3D sky; the game-over card has a HOME button back to the menu.

## Graphics quality
Settings -> AUTO / LOW / MID / HIGH. Low: pixel ratio 1, shadows off, 6 clouds, half particles, no antialiasing. Mid: 1.5, 512 shadow map, 14 clouds. High: 2, 1024 shadow map, 28 clouds. AUTO starts from a device guess (touch, CPU cores, RAM) or last session's result and steps one tier down if the first 2s of play (after a 0.6s warm-up) average under 40 FPS. The choice and auto result are saved as `quality` / `autoTier` in user game state. Antialiasing only follows the tier chosen at load (WebGL limitation).

## Languages
English (default), Indonesian and Arabic. The globe button on the main menu opens the language list (names shown in their own script); the choice is saved as `lang` in user game state. `applyLanguage()` in `game.js` fills every `data-i18n` element and sets `dir` on `.rtl-aware` text panels only, so the HUD and the JUMP/BOOST buttons never move in Arabic. Add a string by adding the same key to all three tables in `src/i18n.js` (a unit test fails if one is missing). The title art image and the creator-only parameter panel stay English.
