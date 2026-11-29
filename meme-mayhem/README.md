# Meme Mayhem — 3D Meme Rampage

A fast-paced 3D katamari-style meme rampage game built with Three.js and Cannon.js.

## Concept & Mechanics
- **Direct Control**: Drag with your thumb (or use WASD / Arrow Keys) to roll your 3D Meme Hero through a bustling Meme City Plaza, and hit **DASH!** (or Space) for a turbo burst.
- **Grow from SMOL to TITAN**: Smash smaller cones, LOL crates, dancing meme NPCs, TNT barrels, cars, statues, and skyscrapers! Every smash grows your size and unlocks bigger targets.
- **Fever Rampage**: Chain smashes to fill the Fever meter and trigger **FEVER RAMPAGE** — doubling points and letting you flatten anything regardless of size!
- **5 Unlockable Meme Heroes**: Doge, Bouncy Frog, Chonky Cat, Hyper Banana, and Sigma Moai.

## Code Structure
- `game.js` — Entry point (`window.run(mode)`), rampage state machine, joystick/keyboard input, and settings.
- `src/constants.js` — Pure data for meme heroes, city prop tiers, and deterministic city layout generator.
- `src/scoring.js` — Pure logic for combos, growth, crushability checks, unlocks, and joystick normalization.
- `src/physics.js` — `cannon.js` 3D arena physics, NPC wandering, proximity smash/bonk, and TNT chain explosions.
- `src/renderer.js` — `three.js` 3D city plaza, dynamic follow camera, Fever aura, particles, and camera shake.
- `src/ui.js` — Mobile-first (720x1280) UI overlays for Title, HUD, Hero Gallery, Leaderboard, Pause, Game Over, and Edit mode.
- `src/audio.js` — BGM and SFX playback via `lib.getAsset`.
- `src/storage.js` — Player progress and leaderboard persistence via `lib`.
- `tests/` — Plain `.mjs` unit tests for scoring, growth, and city generation.
