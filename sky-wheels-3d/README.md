# Sky Wheels 3D

An absurd 3D physics-based endless wheelchair sky-parkour arcade game built with Three.js and cannon-es.

## Code Structure
- `game.js` — Main entry (`run(mode)` / `window.run = run`), game loop, input, HUD, haptics, and leaderboard/save integration.
- `src/courseGenerator.js` — Pure procedural endless course generator (guarantees passable gaps and clear lanes).
- `src/physicsMath.js` — Pure steering, speed, ramp support, and scoring math.
- `src/wheelchairRig.js` — 3D articulated wheelchair & rider rig with cannon-es ragdoll wipeout physics.
- `src/world3d.js` — Three.js scene, sky themes, clouds, wooden planks, obstacles, coins, and particle bursts.
- `src/audio.js` — Audio manager for BGM and SFX via `lib.getAsset()`.
- `src/editMode.js` — Interactive Edit mode for positioning start offset and customizing colors.
- `tests/core.test.mjs` — Unit tests for procedural course generation and physics math.

## First-time tutorial (FTUE)
On a player's first runs, `generateNextSegment({ ftue: true })` serves 4 scripted obstacle-free planks (steer coins -> one 5.0-unit gap needing a jump -> boost coin line -> breathing room). `game.js` shows one short hint per stage and pulses the JUMP/BOOST button on touch devices. Completion is stored as `ftueDone` in `lib.saveUserGameState` next to `bestScore`.
