# Sky Wheels 3D

An absurd 3D physics-based endless wheelchair sky-parkour arcade game built with Three.js and cannon-es.

## Code Structure
- `game.js` — Main entry (`run(mode)` / `window.run = run`), game loop, input, HUD, haptics, and leaderboard/save integration.
- `src/courseGenerator.js` — Pure procedural endless course generator (guarantees passable gaps and clear lanes).
- `src/physicsMath.js` — Pure steering, speed, ramp support, and scoring math.
- `src/wheelchairRig.js` — 3D articulated wheelchair & rider rig with cannon-es ragdoll wipeout physics.
- `src/world3d.js` — Three.js scene, sky themes, clouds, wooden planks, obstacles, coins, and particle bursts.
- `src/audio.js` — Audio manager for BGM and SFX via `lib.getAsset()`.
- `src/wheelchairRig.js` — Rider + sport wheelchair model (goggles, scarf, thrusters with boost flames, glowing rims), one accessory set per skin (`setSkin`), ragdoll wipeout.
- `src/progression.js` — Pure meta rules: coin wallet, 6 skins, daily missions, revive cost, checkpoint bonus.
- `src/leaderboard.js` — Pure helpers for leaderboard rows and ranks.
- `src/metaUi.js` — DOM rendering for the skin shop and missions panel.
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

## Progression (shop, missions)
Coins from each run are banked into a wallet (checkpoint bonuses count too, but not for score). The shop sells 6 skins (100-1500 coins; `classic` is free and follows the creator's edit-mode colours); each skin also sets the wheel-trail colour. Three daily missions are picked deterministically from the date (collect coins, reach a distance, boost seconds, perfect landings, gaps cleared, runs played); claim rewards in the Missions panel. Saved in user game state: `wallet`, `skinsOwned`, `skinSelected`, `missions` (with its `day`).

## Gameplay variety
- Wind gust planks (from 150 m): a 10-unit zone pushes the player ~2 units sideways.
- Fragile planks (from 250 m): crack when touched and fall after 0.9s; keep moving or jump to the next plank.
- Checkpoint gate every 300 m: +10 wallet coins and a fanfare.
- Perfect landing (centre of a plank after >=0.35s in the air): x1.5 score from distance and coins for 3s.
- Biomes every 500 m (sunny -> sunset -> neon, starting from the creator's theme; toggle with Auto Biome); the neon biome crossfades to a second music track.

## Controls
Visible joystick (bottom-left) steers left/right with an analog dead zone; JUMP sits above BOOST on the right. Keyboard: A/D or arrows, Space, W. Dragging the canvas still steers as a fallback.

## Polish
Revive once per run for 40 coins (5s prompt, back on the last solid plank with 2.2s of grace; only after 50 m). Pause (button, Esc/P, or when the tab hides). Boost widens the field of view and shakes the camera slightly. Speed trail behind the wheels. Share button on the game-over card (`lib.share`).

## Character and shop visuals
The rider is a sky-parkour pilot (goggles, windswept hair, fluttering scarf, jacket stripes) on a sport chair with glowing rims, chrome push-rims, rear thrusters and boost flames. Players see the back most of the time, so the backrest, jacket back, wings and scarf carry the detail. Each shop skin has its own accessories: sunny (visor cap + sun emblem), ocean (bandana + fins), candy (headphones + star), neon (glass helmet, LED strips, underglow), golden (wings, halo, gem). In the shop, tapping a card previews the skin on the live spinning 3D model; the action button equips or buys it. Note: the scene has no environment map, so metal materials use low metalness to avoid rendering black.

## Leaderboard
Declared in `game_config.json` (higher is better). Each finished run submits its score (combo bonus included). The game-over card shows the player's rank (`userRank`) and the top 3 with their own row highlighted; waiting for the leaderboard is capped at 4s so it never delays the card. The 🏆 button on the main menu opens the Top 10 (`getTopNEntriesFromLeaderboard`) with the own row highlighted and a separate rank line when the player is outside the top 10. Leaving a run through pause -> HOME does not submit a score.
