# Deluge Drifter

3D flood-survival game for Astrocade (Three.js r128, portrait 720x1280, touch + keyboard/mouse).

The whole 500x500 world is under deep water. You start on the roof of a skyscraper in the middle of a sunken city.
Before playing you draw a random talent, then scavenge floating debris, dive for caches, craft a raft and sail to far
islands to collect 3 Beacon Parts and build the Rescue Beacon.

## Talents (data in `game_config.json` -> `talents`)
- **Magic Angler** - every rod the player crafts fishes a random item, 5 casts per in-game day; all 5 rod blueprints always available.
- **Master Diver** - 3x oxygen, faster swimming, much clearer underwater vision, no eye-sting vignette, no depth pressure.
- **Iron Fists** - punches deal 3x damage (breaks hardshell crates / pops pufferfish quickly).

## Files
- `index.html` - loading screen markup + Three.js CDN + `game.js` module.
- `game.js` - entry (`run(mode)`), game loop, player physics, raft, entities, fishing, survival, chapters, save/score.
- `src/world.js` - world generation (sea, seabed, city, start tower + stairs, islands, sky, props, quality tiers).
- `src/ui.js` - HUD, touch/keyboard input, menus, talent draw, bag/craft, settings, language, leaderboard, ending.
- `src/water.js` - realistic ocean + sky dome shaders (Fresnel reflection, sun glitter, procedural clouds, shoreline/raft foam, raft wake, splash ripples, Snell's window from below; detail scales with quality tier).
- `src/buddy.js` - Pip the seagull companion (follows, flies ahead to the objective, emoji bubbles, perches above the water).
- `src/whale.js` - friendly whale for the first-dive awe moment and rare ambient passes (path is checked against buildings).
- `src/post.js` - optional High-tier HDR bloom + ACES composite (falls back to direct rendering when float targets are unsupported).
- `src/underwater.js` - underwater FX by tier: caustics on submerged geometry, sun shafts, marine snow, exhale/splash bubbles.
- `src/audio.js` - procedural WebAudio (SFX, waves, pad music).
- `src/util.js` - math, i18n (`t()`), state defaults.
- `game_config.json` - tunables (`tuning`), talents, items, recipes, fishing table, islands, strings (en/id/ar), leaderboard declaration.

## Systems
- Languages: English (default), Indonesia, Arabic (RTL UI mirrored, world not mirrored). Saved in user game state.
- Quality: Auto/Low/Med/High (pixel ratio, shadows, water mesh density, draw distance, entity density).
- Save: `lib.saveUserGameState` (inventory, talent, raft, found islands, taken caches, settings). Leaderboard: salvage score.
- Edit mode: gameplay disabled, scene orbits; `lib.showGameParameters` exposes key tunables.

## First 30 seconds (onboarding)
- Supply crate 6 m ahead of the spawn; the first punch has hit-stop, camera shake, a POW! word and loot icons that fly into the Bag.
- A 31 m diving board leaves the roof over open water: running off it triggers slow-mo, FOV kick and a big splash (plunge).
- HUD is progressive: at start only stick + punch + pause; jump, Bag, HP, oxygen, hunger/thirst and day/score pop in as they become relevant (`S.hud` flags).
- Pip the seagull swoops in at the start, hovers over the objective (🥊 → 🏊 → 🪵 ...) with an emoji bubble when the player is idle, and reacts with emotes (💛 😮 😟 🎉 🏝️ 😲).
- First dive: a whale swims up the empty avenue north of the tower (block (0,-2) is kept clear) and sinks away; later passes are rare and path-checked against the solids.
- Visible goals: a goal widget (🛶 with per-material bars and a total like 18/22) fills as materials are collected; the Lighthouse Isle tower is tall, striped and has a sweeping beam (brighter at night) straight ahead of the diving board.
