# Room 404: Hold Till Sunrise

Endless day/night defense for mobile portrait (720x1280). The screen is split: the dorm room on the left,
a long open hallway on the right, with the door, window and a weak wall between them.

## Loop
- **Day (60 s, 30 s on the very first day):** tap WORK (or the desk / Space). The kid sits at the desk and a ring
  shrinks every 1.4 s; tap when it meets the inner circle: Perfect +12, Great +8, Good +5 coins, combo +1% per hit
  (max +50%). Building panels pause the day timer. START NIGHT early turns leftover seconds into +1 coin each.
- **Room turrets (3 slots along the inner wall, Lv 1-10, unlock day 1/2/3):** they fire out through the window,
  wall and door. Salt Lantern (single target, range 260, Lv10 pierces 2),
  Wind Chime (area pulse 190 + knock-back, Lv10 stun), Moon Torch (beam 240 + slow, Lv10 two beams); range x1.2 from Lv5. Two more types unlock with finished runs
  (`runs` in the save): Fairy Lights after 2 runs (chain zap 5 dmg every 1.4 s, range 230, jumps to 2/3/4 more
  spirits within 160 at x0.7 per jump at Lv1/5/10) and Pillow Cannon after 3 runs (lobbed pillow 14 dmg every
  2.6 s, range 300, splash 70 + 0.4 s daze, Lv10 splash 100 + 0.8 s; the Warden is not dazed). Locked types show
  in the build list with a lock and the run count; game over names a newly opened turret. Build 50,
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
- The leaderboard is updated at every sunrise, not only at game over: when the run's score so far beats the
  player's best, it is sent right away (`isNewBest` in rules.js) and the dawn panel shows "saved · Rank #n".
  A lower score is never sent, so a weaker run cannot replace a better entry; game over sends only a new best
  and otherwise just fetches the rank. `bestHit` in the run snapshot keeps the "New best!" banner across resumes.
- **Tutorial (first day and night):** a spotlight dims the screen and lights one target with a hand and a short
  bubble: WORK, the rhythm ring (until 50 coins), the first turret slot, the build button, START NIGHT, then the
  first spirit (time slows to 0.3x until 2 flashes), then a scripted window crack to fix (free taps, until 80% HP).
  Taps outside the light are ignored; the day clock waits; Skip is always shown. Night 1 cannot end mid-tutorial.
- **Interns:** desk 1 opens after 3 finished runs, desk 2 after 5 (`runs` in the save). Hire 40, Lv 2 for 100,
  Lv 3 for 220; they earn 1 / 1.8 / 2.8 coins per second during the day on their own.
- **New spirits:** Sockling (night 2+, HP 14, fast, arrives in groups of 3), Ink Blot (night 3+, HP 40, splits
  into 2 small blots at 35% HP when banished), Chain Rattler (elite, night 6+, 1 per night, 2 from night 16; HP 130,
  gold crown; chained armor halves turret damage until one flashlight hit snaps it; 4 taps if it gets inside).
- **Crimson Bride (boss, nights 10, 20, 30…; the Warden keeps 5, 15, 25…):** a ghost bride in a red gown and veil.
  Every 11 s (first at 4 s) she sings a 3.5 s lullaby that halves turret fire rate; a flashlight hit during the song
  breaks it and stuns her 1.5 s. Every 7 s she glides (0.9 s, untargetable) to another unbroken defense. Same HP
  growth as the Warden (base 380); inside she needs 12 taps and drains courage x4.
- **Warden (boss, nights 5, 15, 25…):** HP grows +35% per earlier Warden. Calls 2 wisps every 6 s, raises a ward for
  3.5 s every 9 s (turrets do nothing, the flashlight does x3), smashes its target for 22 every 4 s. Once inside it
  drains Courage 4x from the moment it enters and needs 10 taps. Sim (8 runs each, with all spirits): slow tappers lose on night 5,
  fast casual tappers often fall to the Bride (10) or the Warden (15), fast skilled players mostly reach 17+.
- **Run-gated content:** the first run has only the original spirits and the Warden on every boss night. From run 2
  (1 finished run) Sockling, Ink Blot, Chain Rattler and Crimson Bride join, each from its own night (2, 3, 6, 10),
  with a "New spirit" toast the first time; the Unlucky Night also needs the Bride unlocked.
- **Five run-unlocked items (shop page 2):** Night Light (run 2, 60: +40 courage, freezes spirits in the room 2 s),
  Toolbox (run 3, 70: every defense to full + 4 s shield), Confetti Popper (run 4, 55: hallway blast 150 px for
  30 + 8 x night, bosses take half, snaps Rattler chains), Snow Globe (run 5, 80: freezes the hallway 4 s, bosses 2 s,
  stops the Bride's song), Super Flashlight (run 5, 55: 10 s of free flashes at half cooldown and x3 damage).
  Sim (8 runs, run-5 save, bot buys Globe/Toolbox/Night Light): casual 1.6 taps/s goes from 7/8 dying on night 5 to
  4/8; skilled 1.6 taps/s from 1/8 to 7/8 reaching night 15+.
- **Random night events (`cfg.nightEventChance` 0.4, from night 3, not on boss nights):** hit when 35-70% of the
  night's queue has spawned. Blackout (turrets fire at half rate 8 s, room dims), Cold wind (hallway spirits x1.5 speed
  8 s), Ambush (3 + night/8 Grinning Masks at once), Battery drain (flashlight to 20%), Thick fog (hallway hidden 8 s).
  Timer chips stack at the bottom of the hallway.
- **One boss per boss night:** the queue holds exactly one boss (Warden or Bride, alternating). Only on an
  **Unlucky Night** (`cfg.doubleBossChance`, default 0.00001 = 0.001%, rolled when a boss night starts) do both
  come: the night's own boss at 60% of the queue, the other at 85%. Red warning toast, special dawn title and share
  image with both bosses.
- **Random day events (`cfg.dayEventChance` 0.45, from day 2, never during the tutorial):** one per day, 10-30 s in.
  Pizza delivery (tap the box within 8 s: 15 + 5 x day coins), Deadline rush (work pays x2 for 15 s), Handyman (all
  defenses repaired to full), Spooky omen (tonight +25% spirits, each worth x1.5 coins; badge at the hallway bottom),
  Stray cat (tap within 8 s: a free random item, or 20 coins when the bag is full).
- **Card album (59 cards, 12 per page with arrows and dots, fixed milestones, no random packs):** banish 10/50/200 of each spirit (Sockling 15/75/300, Rattler 3/10/30,
  Warden 2/5/15, Bride 1/3/8, plus a Holo card for the first win over each boss), build turrets to Lv 1/5/10 and helpers to Lv 1/3/5. Each Bronze/Silver/Gold
  card gives +2% (max +6%): damage vs that spirit, or power for that building. Outfits for the kid unlock at
  10/25/59 cards. Progress is kept outside the run, so it survives game over. New cards show at dawn, in a toast
  after building, and as a badge on the album icon (menu and pause).

- **Sharing (`lib.share`, `src/share.js`):** a green share button appears only when the host has `lib.share`.
  Moments: game over (new best or nights survived + score), dawn after a boss night (Warden or Bride), Gold/Holo cards in the
  album, and your rank on the leaderboard. Each paints its own 720x1080 image with the game's vector art, keeping
  y 940-1041 clear for the host's PLAY button; title/description/text are localized and cut to 48/120/140 chars.

## Code
- `game.js`: boot (`run(mode)`), loading steps with a real progress bar + FPS probe, quality tiers, loop, input
  (pointer, keyboard), visibility pause, global settings actions.
- `src/play.js`: gameplay state machine (day, night, sunrise, dawn, over), spirits, turrets, items, economy actions.
- `src/ui.js`: immediate-mode screens: loading, menu, HUD, day/night bottom bars, build panels, overlays
  (settings, language, leaderboard, pause, dawn, game over, confirm), FTUE arrows, edit-mode preview.
- `src/scene.js`: cached day/night background layers (room + hallway), door/window/wall, slots, the kid.
- `src/entities.js`: spirits (Ghost-fire Wisp, Tattered Shroud, Shade Bat, Grinning Mask, Sockling, Ink Blot, Chain Rattler, Hollow Warden and Crimson Bride bosses: creepy but
  no gore), hallway night fog, turrets, helper buildings, item icons. `src/gfx.js`: outlined cartoon drawing helpers
  and vector icons. `src/audio.js`: procedural WebAudio SFX + step-sequencer music.
- `src/logic/rules.js` (economy, levels, waves), `lang.js` (device language -> en/id/ar/es/fr), `save.js`
  (save sanitizing), `cards.js` (card list, milestones, bonuses, outfits), `rng.js` are pure and unit-tested (tests live in the source repository: `node --test tests/*.mjs`).
- `src/config.js`: defaults merged with `gameConfig.cfg`; sliders via `lib.showGameParameters`.
- Text lives in `game_config.json -> strings.{en,id,ar,es,fr}`; `t(key)` falls back to English. Language is
  auto-detected from `navigator.languages`; the globe in Settings saves a manual choice (`language`) that wins.
  Arabic mirrors HUD/panels only, never the world.
- Save (`lib.saveUserGameState`): best, settings, language, ftueDone, finished runs (`runs`), card collection (`col`), and the run snapshot taken at each dawn.

## Quality
Auto/Low/Med/High. Low: pixel ratio 1, no glow, 40 particles, no lamp flicker. Med: 1.5, 120. High: 2, 250.
