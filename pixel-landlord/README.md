# Pixel Landlord: Rent Day Rush

A cozy pixel-art apartment manager. Tenants wait on the sidewalk with a wish and a budget;
drag each one into a room they like, then tap the rent coins that pop out before they fade.

## Stage 1 (this build)
- Top-down camera (like a floor plan seen from above, back walls in 3/4 view): one floor per
  screen with 2x2 rooms around a corridor, the entrance and waiting tenants at the bottom.
  Pixel art drawn in code (180x320 world buffer scaled x4). Floor tabs 1F/2F at the top.
- Tap an open room to zoom in (room drawn x9) with rent, tenant, wish and mood; X / Esc closes.
- Tenants arrive every 15 s (max 3 waiting). Each shows a wish icon and a budget.
- Drag a tenant over a room: green = affordable and the room has their wish, yellow = affordable,
  red = too expensive (refused). Moving in pays welcome coins.
- Occupied rooms pop a rent coin every 12 s. Tap it for full value; untouched coins
  auto-collect for half after 8 s.
- Tap a locked room to unlock it (30 / 60 / 90 / 120 coins).
- FTUE: the first tenant is a sure perfect match for room 1 with a pointing hand, then a coin tip.
- Loading screen, themed menu, language auto-detect (en, id, ar, es, fr; fallback en).

## Stage 2: furniture shop (in the zoom view)
- Rooms are empty themed spaces (cozy / green / quiet look) with 4 furniture slots; each starts
  with one item. Rent = base 8 + 2 x total appeal; a room's wishes = the tags of its furniture.
- In the zoom view tap a "+" slot to open the shop (8 cards: plant 6, bed 10, bookshelf 15, TV 20,
  pet house 20, air con 25, mini kitchen 30, piano 40). Cards show price, wish tag and rent gain;
  cards you cannot afford are greyed and shake. Buying the item a tenant wishes for lifts their
  mood to 4 hearts ("Wish granted!").
- Tap a furnished slot to sell it back for half its price (a tenant who loses their wish drops to 3 hearts).
- Tenant budgets grow with the building: +2 per point of average appeal of open rooms.
- FTUE continues after the first coin: hand on room 1, then on an empty slot, then on the plant card.

## Stage 3: complaints, hearts, new tenant art
- Tenants are redrawn as 16x25 chibi sprites: outlined arms, hands, legs and shoes with light and shadow,
  shining eyes, blush, six outfits with three looks each (skin tone, hair colour, hair style) and
  five frames (idle, two walking, happy with arms up, sad with a tear).
- Every 30 s a tenant raises a complaint bubble: a repair (leak, light, wifi; tap to fix for 2 coins),
  "rent" (rent above what they accept: budget, or budget +50% when their wish is met) or "wish"
  (their wished item is missing). Rent and wish complaints open the room with a hint; they clear when
  the room changes (sell an item / buy the wish), which also gives +1 heart.
- The bubble's bar runs out in 15 s: then -1 heart and it starts again. At 0 hearts the tenant walks out sadly.
- Content tenants (wish met, fair rent) regain a heart every 40 s. Rent coins scale with hearts
  (1 heart x0.5, 3 hearts x1, 5 hearts x1.5).
- The zoom strip shows rent / the tenant's limit (red when over); shop cards that would push rent over the
  limit get a red "!".
- FTUE: after the first purchase room 1 gets a leak; the hand points at it and the first repair is free.
  Complaints only start after the tutorial.

## Stage 4: Rent Day
- A week clock (calendar badge, top) counts down 2:00 (`rentDayEvery`). In the last 10 s it turns red and
  ticks; the clock only runs after the tutorial.
- At 0:00 "RENT DAY!" slides in and every tenant on every floor drops a pile of coins: about one full
  rent each (`rentDayShare`), scaled by hearts. Tenants with 5 hearts add a sparkling tip coin (+30%).
- Swipe across the coins for 8 s (`rushTime`). Pickups within 0.7 s chain a combo; tabs still switch
  floors and show how many coins are left upstairs. Arrivals, complaints and the week clock pause.
- Results card: collected / total, half of the leftovers paid anyway, +1 per 5 combo, +20% for
  collecting everything, 1-3 stars and the best payout so far.
- Keyboard: during Rent Day Space / C picks up a coin and Up / Down switch floor; Enter closes the results.

## Stage 5: neighbours, 6-slot rooms, new furniture
- Rooms hold 6 items: three against the back wall, three along the front. Tenants walk in the aisle between,
  and everything is drawn back to front (a tenant passes in front of the desk and behind the TV).
- 15 items, each drawn at its own size (a small pot is 10x15 px, a bed 22x27): bed, floor lamp, armchair,
  plant, monstera, study desk, bookshelf, fridge, mini kitchen, guitar + amp, piano, pet house, aquarium,
  TV + console, arcade. New wish tag "fun" (TV, arcade).
- Each tenant type has a favourite item that suits them (student: desk, chef: kitchen, musician: guitar,
  bookworm: bookshelf, nurse: armchair, gamer: TV): +1 heart when it is in their room; their wish is usually
  that item's tag. Shop cards show a heart on the favourite.
- The shop is sorted into 7 tag tabs; it opens on the tenant's missing wish (or their favourite's tag).
  A red dot marks the wished tab.
- Neighbours share the hall (left / right) or a wall (above / below). Liked pairs (student-chef,
  musician-gamer, bookworm-nurse) show a heart between the rooms and each gain +1 heart on Rent Day.
  Disliked pairs (student-musician, chef-gamer, musician-bookworm, nurse-gamer) show a bolt: complaints come
  `noiseMult` (2x) sooner and are often "noise", which a free tap calms (no heart).
- While dragging a tenant, the panel shows whom they like / dislike and free rooms show heart / bolt icons.
- Keyboard in the zoom view: 1-6 pick a slot; with an empty slot picked, Q / E (or Tab) switch tab and 1-3 buy.

## Stage 6: building stars, floors, tenant album
- Building score = every heart + 2 per occupied room + furniture appeal in open rooms. Thresholds
  `star2`..`star5` (15 / 35 / 65 / 110) give a 1-5 star rating, shown in the bottom panel with a bar to the
  next star. The rating never drops.
- Rating up: a fanfare card (game paused) with the stars, the new tenant types and the floor it unlocks,
  plus Share (`lib.share` with a 720x1080 card: logo, stars, the current floor) and Continue.
- The game starts with one floor (4 rooms). Floor n+1 needs n+1 stars and costs `floorCost` x 1.5^(n-1)
  (60, 90, 135, 203); max 5 floors. The floor stepper in the top bar (down / "2F" / up) shows the next floor
  as a building site with a Build button (or the stars it needs). The up arrow blinks green when a floor can
  be built; arrows carry Rent Day coin badges for floors above / below. Mouse wheel also switches floor;
  holding a dragged tenant over an arrow moves to that floor.
- 12 tenant types: 6 at 1 star, then grandma + baker (2), painter + gardener (3), office worker (4), pet lover (5),
  each with an outfit, a favourite (piano, fridge, new easel, monstera, arcade, pet house) and neighbour
  likes / dislikes. The newest unlocked types arrive twice as often.
- Tenant Album (book button, bottom right): 12 slots, a type is collected the first time it moves in;
  others show a silhouette (with the stars they need). A "!" marks new entries.

## Stage 7: loading, menu, language, random events
- Loading: pixel logo, a floor plan that fills with the real sprite-cache progress, and a rotating tip
  (4 tips, 2.2 s each). The menu appears in about 0.4 s.
- Menu: the live building with four tenants walking about behind the logo band, PLAY below, and 104x104
  buttons for settings, sound and the album. PLAY replaces the demo with the real starting building.
- Settings (menu, or the gear in the bottom panel during play; game paused): Language opens a 5-option
  list (English, Indonesia, العربية, Español, Français) and Sound toggles mute. Both are saved with
  `lib.saveUserGameState` ({ language, muted }, merged) and a saved language beats the device language.
- Random events after the tutorial, one at a time on the shown floor, every `eventEvery` (40 s, ±25%):
  - Cockroach: runs around an occupied room; tap it for `roachCoins`, or the tenant loses a heart.
  - Parcel: a box inside the entrance; tap for `parcelCoins` (+50% per extra floor).
  - Birthday: a cake and balloons in a tenant's room; tap for +1 heart and a tip of one rent.
  - Power cut: the floor goes dark (no rent coins); tap the sparking fuse box in the corridor, or every tenant
    there loses a heart.
  - Trending boom: tenants arrive twice as fast with `boomBudget` (+40%) budget for `boomTime` (30 s).
  A missed event never makes anyone move out (hearts stop at 1). Floor arrows show "!" when an event runs
  on another floor. Events pause in the room view, on Rent Day and behind panels.

## Stage 8: saved progress, away rent, daily guest, streak, leaderboard
- Save: `lib.saveUserGameState` keeps one merged object `{ language, muted, game, streak, guestDay }`. `game`
  (`src/progress.js` `serializeGame`) holds floors/rooms (open, theme, furniture), tenants (type, budget, wish,
  look, hearts, special), coins, stars, album, Rent Day count/best, best building value and the week clock.
  It is written every 6 s after the tutorial, on buy / unlock / move-in / floor / Rent Day / card collect,
  and when the tab is hidden or closed. A broken or old save starts a new game.
- Returning players see their own building on the menu. PLAY then shows "While you were away": rent for the
  time away (`awayCoins`, from `awayMin` 60 s, capped at `awayCap` 2 Rent Days, hearts count), one tap to
  collect. The same card appears after the tab was hidden for a while.
- Daily login streak card (after the away card, or after the tutorial for new players): days 1-7 pay
  20 / 10 / 40 / 15 / 20 / 25 / 80 (big days 1, 3, 7), then the week repeats; a missed day restarts at 1.
  The streak is stored when the card is collected.
- Special guest: once per calendar day, `guestDelay` (20 s) into play, a rare guest with double budget and a
  crown joins the queue (same guest for everyone that day, from the unlocked types). Stored as `guestDay`
  when it moves in.
- Leaderboard (`persistent_storage_config.leaderboard.sort_ascending: false`): every Rent Day sends the
  building value (sum of rents of occupied rooms) with `lib.addPlayerScoreToLeaderboard`; the results card
  shows the value and rank. The trophy button on the menu shows the top 10 (`getTopNEntriesFromLeaderboard`),
  with "unavailable" when offline. Leaderboard errors never stop play.

## Stage 9: juice, audio, PC controls, graphics quality
- Juice: coin bursts (gold sparks + a coin that flies to the HUD counter, which bumps and ticks), dust puffs
  at the feet on move-in, rooms squash and spring back when tapped / unlocked / moved into, pressed buttons
  shrink for a moment, screen-safe flashes on Rent Day, rating up, new floor, unlock, roach hit and reward
  cards (at most one every 0.34 s, so never more than 3 per second, alpha ≤ 0.4).
- Audio: 8-bit WebAudio sounds as before plus an original 8-bar chiptune loop (`src/music.js`: square lead,
  triangle bass, kick and hat, 104 BPM, faster during the Rent Day rush). Settings has Sound (all audio)
  and Music toggles, both saved. Audio starts on the first tap or key and pauses while the tab is hidden.
  Haptics on move-in, cockroach hit and Rent Day (app only).
- PC: mouse drag works like touch; the cursor shows grab over a waiting tenant and pointer over anything
  tappable; mouse wheel switches floor (Ctrl/Cmd/Alt + wheel and key combos are ignored); Esc closes the open
  panel, or opens settings when nothing is open; any open panel blocks the world.
- Graphics quality (Settings → Graphics: Auto / Low / Medium / High, saved as `quality`; `src/quality.js`):
  Auto measures 45 menu frames (median) plus CPU cores / memory hints, then steps one level down during play
  if a 5 s window averages under 35 FPS. Low: 30 particles, no clouds or twinkles, canvas drawn at 540x960 and
  scaled up by CSS. Medium: 80 particles, 2 cloud layers. High: 160 particles, 3 parallax cloud layers and
  star twinkles on the menu sky. Tenants on floors that are not shown stop animating; the static building /
  street layer is drawn once and cached. Delta time stays capped at 0.11 s.
- Measured with 6x CPU throttling, update + render per frame: High 16.2 ms, Medium 12.2 ms, Low 8.7 ms.
- Locked rooms: the price plate uses a 5x5 coin with a 3 px gap before the digits.

## Controls
- Mobile / mouse: drag tenants (holding over a floor arrow switches floor), tap coins, rooms and arrows;
  mouse wheel switches floor (cursor shows grab / pointer).
- Keyboard: 1-4 send the first waiting tenant to that room on the shown floor (or unlock / zoom it),
  Up / Down (PageUp / PageDown) switch floor, C collects all coins, Enter / Space starts from the menu.
- F fixes the first complaint on the shown floor (or in the zoomed room). A opens the album; B / Enter builds
  the floor on a building site; Enter / Esc closes the rating card (S shares). O opens settings (1-5 pick a
  language there), M toggles sound. L opens the leaderboard on the menu; Enter / Space / Esc collects a
  reward card. Esc with nothing open opens settings.
- Zoom view: 1-6 pick a slot; with an empty slot picked, 1-3 buy that shop card (Q / E switch tab); Delete / Backspace / S
  sells the picked item; Esc deselects, then closes the zoom.

## Files
- `game.js` main loop, input, rendering. `src/logic.js` pure rules, `src/config.js` tunables
  (`game_config.json` → `cfg`), `src/i18n.js` languages (`game_config.json` → `strings`),
  `src/sprites.js` pixel art, `src/progress.js` save / away rent / streak / special guest / building value, `src/quality.js` graphics
  tiers and FPS probe, `src/music.js` chiptune loop.
- Tests: `node --test tests/*.test.mjs`.
