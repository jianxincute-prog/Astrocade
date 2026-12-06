# Room 404: Hold Till Sunrise

Endless day/night defense for mobile portrait (720x1280). The screen is split: the dorm room on the left,
a long open hallway on the right, with the door, window and a weak wall between them.

## Loop
- **Day (60 s, 30 s on the very first day):** tap WORK (or the desk / Space). The kid sits at the desk and a ring
  shrinks every 1.4 s; tap when it meets the inner circle: Perfect +12, Great +8, Good +5 coins, combo +1% per hit
  (max +50%). Building panels pause the day timer. START NIGHT early turns leftover seconds into +1 coin each.
- **Room turrets (3 slots along the inner wall, Lv 1-10, unlock day 1/2/3):** they fire out through the window,
  wall and door. Salt Lantern (single target, range 260, Lv10 pierces 2),
  Wind Chime (area pulse 190 + knock-back, Lv10 stun), Moon Torch (beam 240 + slow, Lv10 two beams); range x1.2 from Lv5. Build 50,
  upgrade to L costs round(40 x 1.35^(L-2)), sell refunds 50%.
- **Room helpers (3 slots, Lv 1-5, unlock day 2/4/6, each type once):** Frost Fridge (spirit attacks -12%..-36%),
  Lucky Cat (work coins +), Lullaby Radio (turret fire rate +), Night Lamp (night regen), Salt Circle (stuns intruders).
- **Door / window / wall (Lv 1-10):** HP 100/60/150 (+40/+25/+50 per level), repair 1 coin per 2 HP.
- **Shop (bag icon):** Salt Bag, Paper Charm, Wood Plank, Battery; carry up to 3, use at night (tap item, then a spot).
- **Night:** spirits come down from the stairwell (bats fly in over the railing to the window), pick door 50% /
  window 30% / wall 20% and attack. Tap spirits for the flashlight (5 dmg, battery). Tap a damaged spot to patch
  it (+10 HP for 5 coins). A broken spot lets spirits in; each one inside drains Courage 5/s (tap it twice to
  shoo it). Courage 0 ends the run. Night count min(5 + 2N, 60), HP x(1 + 0.1(N-1)), boss every 5th night.
- **Dawn:** summary, broken spots patched to 30%, run saved. Game over offers one "retry from dawn" per run.
- Score = nights survived x 1000 + spirits banished (leaderboard, descending).
- **Card album (40 cards, fixed milestones, no random packs):** banish 10/50/200 of each spirit (Warden 2/5/15,
  plus a Holo card for the first Warden), build turrets to Lv 1/5/10 and helpers to Lv 1/3/5. Each Bronze/Silver/Gold
  card gives +2% (max +6%): damage vs that spirit, or power for that building. Outfits for the kid unlock at
  10/25/40 cards. Progress is kept outside the run, so it survives game over. New cards show at dawn, in a toast
  after building, and as a badge on the album icon (menu and pause).

## Code
- `game.js`: boot (`run(mode)`), loading steps with a real progress bar + FPS probe, quality tiers, loop, input
  (pointer, keyboard), visibility pause, global settings actions.
- `src/play.js`: gameplay state machine (day, night, sunrise, dawn, over), spirits, turrets, items, economy actions.
- `src/ui.js`: immediate-mode screens: loading, menu, HUD, day/night bottom bars, build panels, overlays
  (settings, language, leaderboard, pause, dawn, game over, confirm), FTUE arrows, edit-mode preview.
- `src/scene.js`: cached day/night background layers (room + hallway), door/window/wall, slots, the kid.
- `src/entities.js`: spirits (Ghost-fire Wisp, Tattered Shroud, Shade Bat, Grinning Mask, Hollow Warden boss: creepy but
  no gore), hallway night fog, turrets, helper buildings, item icons. `src/gfx.js`: outlined cartoon drawing helpers
  and vector icons. `src/audio.js`: procedural WebAudio SFX + step-sequencer music.
- `src/logic/rules.js` (economy, levels, waves), `lang.js` (device language -> en/id/ar/es/fr), `save.js`
  (save sanitizing), `cards.js` (card list, milestones, bonuses, outfits), `rng.js` are pure and unit-tested (tests live in the source repository: `node --test tests/*.mjs`).
- `src/config.js`: defaults merged with `gameConfig.cfg`; sliders via `lib.showGameParameters`.
- Text lives in `game_config.json -> strings.{en,id,ar,es,fr}`; `t(key)` falls back to English. Language is
  auto-detected from `navigator.languages`; the globe in Settings saves a manual choice (`language`) that wins.
  Arabic mirrors HUD/panels only, never the world.
- Save (`lib.saveUserGameState`): best, settings, language, ftueDone, card collection (`col`), and the run snapshot taken at each dawn.

## Quality
Auto/Low/Med/High. Low: pixel ratio 1, no glow, 40 particles, no lamp flicker. Med: 1.5, 120. High: 2, 250.
