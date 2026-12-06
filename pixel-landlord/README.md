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

## Controls
- Mobile / mouse: drag tenants (dragging over a floor tab switches floor), tap coins, rooms and tabs.
- Keyboard: 1-4 send the first waiting tenant to that room on the shown floor (or unlock / zoom it),
  Up / Down (PageUp / PageDown) switch floor, C collects all coins, Enter / Space starts from the menu.
- F fixes the first complaint on the shown floor (or in the zoomed room).
- Zoom view: 1-6 pick a slot; with an empty slot picked, 1-3 buy that shop card (Q / E switch tab); Delete / Backspace / S
  sells the picked item; Esc deselects, then closes the zoom.

## Files
- `game.js` main loop, input, rendering. `src/logic.js` pure rules, `src/config.js` tunables
  (`game_config.json` → `cfg`), `src/i18n.js` languages (`game_config.json` → `strings`),
  `src/sprites.js` pixel art.
- Tests: `node --test tests/*.test.mjs`.
