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

## Controls
- Mobile / mouse: drag tenants (dragging over a floor tab switches floor), tap coins, rooms and tabs.
- Keyboard: 1-4 send the first waiting tenant to that room on the shown floor (or unlock / zoom it),
  Up / Down (PageUp / PageDown) switch floor, C collects all coins, Esc closes the zoom,
  Enter / Space starts from the menu.

## Files
- `game.js` main loop, input, rendering. `src/logic.js` pure rules, `src/config.js` tunables
  (`game_config.json` → `cfg`), `src/i18n.js` languages (`game_config.json` → `strings`),
  `src/sprites.js` pixel art.
- Tests: `node --test tests/*.test.mjs`.
