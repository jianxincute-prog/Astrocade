# Needle Finder

3D (Three.js) game: search a pile of needles for the hidden straw ("jerami"). Pick up
needles that are free on top, drop them in the cart, then deliver the straw for coins.

## Code structure
The code still lives inline in `index.html` (game.js is a placeholder).

Character, pile and silo visuals live in `index.html` (inside the inline script):
- `createCharacter()` — rounded face with visible sclera, irises, pupils, catchlights, brows,
  nose and smile; woven field hat, safety-trimmed jacket, stitched pocket/badge, knee pads,
  boots and a detailed tool backpack. The face turns with the player movement direction. The
  grabber handle is held by the left glove, with articulated jaws at the tool tip.
- `grabberCyclePose()` — pure reach/open → pinch → lift and reach → release → return poses;
  the pickup haptic lands on the pinch beat.

Pile layout and visuals:
- `makePileDefinition()` (layout version 4) packs needle centers into one compact, gently tiered
  footprint whose stack depth grows with the needle count. Exactly one slim straw stalk is placed
  fully inside the pile on a deterministic, seed-selected layer above the base; needles above it
  form the configured cover, so it becomes selectable only after they are cleared. Older saved layouts
  migrate once while retaining collected-item IDs and player progress. The stalk is represented by
  one continuous stem, one seed head and fine awns—not a tied hay bundle—and miniature single-stalk
  visuals are used inside the silo. Both needles and straw have raycast targets, with a generous
  invisible target for the tiny stalk. Pile items have unique IDs: pickup marks existing IDs as
  stored and never replenishes the pile. The HUD shows remaining pile needles.
- `createCart()` builds Arko's handcart and the separate permanent silo. The cart has a procedural
  wood-grain floor and slatted body, painted inset panels, brass rivets, a maker's plaque, long
  timber handles and large spoked wheels with rubber tread. Its parked body blocks player movement
  with an oriented collision footprint; wheels roll while it follows. The silo has a ribbed body,
  conical roof, vent, discharge valve and glass window for stored straw. Capacity starts at 0/25;
  each repeatable upgrade adds 25 places. At capacity, storage is blocked with an upgrade prompt;
  progress is saved.
- `createPileVisualKit()` — shared geometry: lathe steel needle shaft, gold eye torus,
  thread tubes, single-stalk straw geometry, soft contact-shadow texture and a small PMREM
  reflection map for polished metal. `createCartWoodTextures()` supplies procedural grain and
  bump maps for the cart's natural timber surfaces.
- `buildNeedleModel()` / `createNeedleMesh()` — sewing needle with point, gold eye,
  colored thread tail, contact shadow and an invisible fat hit capsule for easier tapping.
- `buildSingleStraw()` / `createStrawMesh()` — one narrow stalk with a single seed head and
  fine awns; the silo uses miniature versions while mini needles are reused in the cart.
- `refreshHighlights()` — top/open pieces render bright; pieces still covered are darkened
  by layer depth, so it is clear what lies on top.
- Materials flagged `userData.shared` are skipped by `disposeObjectMaterials()`.

## Loading screen, main menu and languages
The loading overlay (`#loading-overlay`) is visible from page load: needle logo, progress bar driven by
`setLoadProgress()` (0.3 engine ready, 0.5 building scene, 0.85 reading save, 1 ready) and four rotating tips.
When the save is read, `showMenuUI(true)` opens `#menu-screen` (Play, Settings, language chip at top right).
Tapping the HUD star (`#brand-icon`) reopens it with a Resume button. The menu blocks keyboard input while open.

Languages: English (default), Indonesia, Arabic (RTL). The code keeps the original Indonesian strings as keys in
`I18N` / `I18N_PATTERNS` (block between `/* i18n:start */` and `/* i18n:end */`). A MutationObserver translates every
text node and `aria-label` the game writes, so game code still calls `showToast("Indonesian text")`. To add a string,
add its Indonesian text to `I18N` (or a regex to `I18N_PATTERNS` when it contains numbers). The chosen language and the
sound toggle are stored in the save slot as `lang` and `sound` (`saveProgress()` / run start). Run
`node tests/i18n.test.mjs` to check every entry has English and Arabic text.

## Map: Lumbung Arko
The yard is 72 x 72 (`MAP_HALF_WORLD` 36, fence on that line; block between `/* map:start */` and `/* map:end */`). Nine
pads sit on a 3 x 3 grid 20 apart (`MAP_SPAWN_AREAS`; the minimum spacing is 18). The player stops at 33, piles and editor
markers stay within 28 and the cart within 34. The silo stays at (4, -5) near the middle pad, so hay runs are short.
`buildScenery()` puts three landmarks inside the fence, along the north edge where the default camera looks: the red barn
(7.4 x 4.9, centre), the windmill (north-west corner, sails face the camera and turn in `updatePlay`) and a big oak (north-east
corner). They block movement like Arko's sewing bench, the hay bales and the barrels (`staticObstacles`, resolved by
`resolveStaticObstacles()` in the block between `/* collide:start */` and `/* collide:end */`). Rolling hills (two layers, the far one from mid up,
vertex-colour gradient) and a tree ring stand behind the fence.

Draw calls: roads, pads, fence and all props are baked by `createStaticBatch()` into a few vertex-coloured meshes (yard,
roads, pads, three decoration tiers, three tree tiers, hills, lamps, sails). Decoration and tree batches carry
`userData.minTier`; `applyQuality()` shows low = 40%, mid = 75%, high = 100%. Configs from the old 150 x 150 map (pads out
to 42) are replaced by the new grid in `ensureGameConfig()`; saved piles and players are clamped into the yard.
Run `node tests/map.test.mjs`.

Draw calls of the moving models: `mergeStaticMeshes(root, keep, unify)` merges the static meshes under a node into one mesh
per material and shadow setting (textures, UVs and normals unchanged). The character is baked per moving piece (body, two legs, two arms, claw,
two jaws); the jacket colour, eye catchlights and blush keep their own materials, everything else shares three
vertex-coloured materials (matte, glossy eyes, metal). The cart is merged per material with each wheel on its own, and the
silo likewise. The camera cannot enter the barn, windmill or oak: `updateCamera()` pulls it in with
`clipSegmentToObstacles()`, rises above a wall when squeezed against it, and `resolveStaticObstacles(..., y)` pushes it out
of anything it would end a frame inside (unless it is above the obstacle's `top`).

## Filler needles and hay glow
Helpers between `/* filler:start */` and `/* filler:end */`. A pile of 30+ needles gets 90 to 300 decorative filler needles
(`fillerCountFor`: 3 per needle, 36 minimum; scaled by the quality tier's `decor` factor 0.4 / 0.75 / 1; none on the 12-needle tutorial pile)
in one instanced mesh. `planFillerNeedles` seeds them from the pile seed: each lies beside a real needle, never higher than it and always
0.1 or more under every hay, so a filler cannot cover free hay. They are dimmed, cast no shadow, and are not in the tap list or any count.
Under each buried hay lies a soft additive glow disc at the hay's height (`hayGlowStrength`): 40% strength while buried, rising to full as
the needles above it are removed, hidden once the hay is taken. Real needles hide it, the gaps show it.
Fillers thin out as real needles are taken (`fillerRemaining`: all gone after two thirds of the needles; the highest go first), so the heap sinks.

## Retention: daily tasks, golden threads, cosmetics, fastest pile
Pure helpers live between `/* retention:start */` and `/* retention:end */`.
- Daily tasks (menu > TUGAS HARIAN): three different task types per local date (`dailyTasksFor`, hashed from `YYYY-MM-DD`, so the same
  for everyone that day): drop 25 needles, find 2 hay, sell 15 needles, finish a pile under the time target, reach combo x1.5 twice,
  collect 1 golden thread. Each task pays 20 coins the moment it finishes; all three also pay 2 golden threads. State is
  `progress.daily` and a stale date is replaced by fresh tasks (`dailyNormalize`). Toasts are queued (`queueToast`) so they do not hide the hay toast.
- Golden thread: from the second pile on about 1 needle in 15 is golden (`assignNeedleTraits`, `options.golden`); storing it in the cart
  adds one thread to `progress.cosmetics.threads`.
- Collection (menu > KOLEKSI): 4 hats and 4 grabber colours bought with threads (`SHOP_ITEMS`, prices 0-8). Hats are meshes parented to the
  character (the straw hat parts are hidden, not deleted); grabber colours recolour the two metal materials.
- Leaderboard: the board now ranks the fastest pile (`sort_ascending: true`): score = centiseconds per needle, only for piles of 30+ needles,
  submitted only when it beats the player's own best (`progress.bestPile`). The pile clock runs whether or not the optional timer chip is on.

## Pile placement
`safePileCenter` (collide block) keeps every pile centre `MAP_PILE_CLEARANCE` (7.5) from the barn, windmill, oak, bales, bench, barrels and Bu Rini. Play mode clears the spawn
pads (`getSpawnAreas`) and the centre of a saved pile (`normalizeProgress`), so piles saved on the old map or pads dragged against a building are moved out. The nine default pads are
already clear and do not move; the editor shows pads as set. Tested by `tests/pile-placement.test.mjs`.

## Controls: PC and mobile kept apart
- PC: WASD/arrows walk, E acts, U opens upgrades, Esc closes a panel, left-drag turns the camera (6 px tap slop), wheel zooms. Ctrl/Cmd/Alt combinations are left to the browser.
- Mobile: floating joystick (shown only when `shouldUseTouchControls`), drag on the world turns the camera (12 px tap slop), tap selects. A cancelled touch is never a tap, a second finger cannot steal a drag.
- Shared: stick and keys add up and are clamped to full speed; an open panel blocks walking, E and U; held keys are released on blur or tab hide; no context menu over the game. Start hint follows the device. Tested by `tests/controls.test.mjs`.

## Economy balance (prompt 5)
- Hay reward: `baseReward` 25 + `rewardStep` 6 per 10 needles above 30 (`rewardForPile`): piles of 12, 30, 50, 60 ... 100 pay 25, 25, 37, 43, 49, 55, 61, 67.
- Income per pile also counts Bu Rini (up to 12 needles at 1 coin) and, for quick players, the time bonus (10) and combo coins.
- Shop order simulated in `tests/economy.test.mjs` (`simulateShop`): telescope 20, cart 2 (25), servo 35, tongs 60 (pile 3+), cart 3 (45), scanner 50, silo 60,
  magnet 110 (pile 5+), cart 4 (70). A player with no bonuses has the 14-needle cart by pile 2, the tongs on pile 4, the magnet by pile 8 and the whole shop by pile 9.
- Time bonus target: `pileTimerTarget(needles, cartCapacity)` = 60 + 1.25 per needle, plus 8 s for every extra trip to Rini a small cart needs
  (`extraSellTrips`: covering needles = 60% of the pile, at most 22). 100 needles: 201 s with the 8-cart, 193 s with 14, 185 s with 22 or 32.

## Tools: double tongs and magnet wand
Tools replace the claw (one active; `progress.tool`, owned in `progress.upgrades.tongs/magnet`). `TOOL_SPECS` (helpers between `/* tools:start */` and `/* tools:end */`):
- Double tongs (60 coins, pile 3+): the grabbed needle plus its nearest open, untangled neighbour within 1.0.
- Magnet wand (110 coins, pile 5+): the grabbed needle plus up to 3 open needles of the same layer within 1.5; pickup takes 1.7x as long (store 1.3x).
Extras are chosen by `choosePartners` (`pickPartners`), limited to what fits in the cart (`extrasThatFit`; otherwise fewer or a single needle), fly and ride in the
hand (`carriedPartners`, `captureFlight`, `PARTNER_HAND_OFFSETS`) and are stored together. Only the grabbed needle earns a combo bonus; a heavy needle in hand slows the
carrier and the cart-full test counts everything in hand (`cartBlocksCarried`). Each upgrade-panel row buys the tool and then swaps between it and the claw (`buyTool`).
Models: the tongs add a second pair of jaws, a bridge and red tape (`tongsParts`); the magnet is a red and blue horseshoe with white tips (`magnetParts`) and hides the jaws.

## Tools: the double tongs (first version)
Tools replace the claw (one active). The double tongs (`upgrades.prices.tongs` 60, sold from pile 3: `toolUnlocked`) take the grabbed needle plus its nearest
open, untangled neighbour within 1.0 (`pickPartner`, helpers between `/* tools:start */` and `/* tools:end */`) when the cart has room for both (`tongsPairFits`;
otherwise the grab takes one). The partner flies and is carried with the first (`carriedPartner`, `captureFlight`) and both are stored together; a combo grab pays
its bonus per needle and a heavy needle in either hand slows the carrier. The upgrade panel row "Penjepit Ganda" buys the tongs, then swaps between claw and tongs
(`progress.upgrades.tongs`, `progress.tool`). The model is a second pair of jaws, a bridge and red tape (`tongsParts`), hidden until the tongs are equipped.
With a pair in hand the cart-full test counts both needles (`cartBlocksCarried`).

## Cart capacity and cart levels
Four carts (`CART_LEVEL_CAPACITY` 8 / 14 / 22 / 32, prices `upgrades.prices.cart1..3` = 25 / 45 / 70; level 0 takes its capacity from `economy.cartCapacity`):
Hand Cart, Plank Cart, Big Cart and Arko Wagon. They share one footprint (so cart collision and the camera are unchanged) and differ by part
groups built in `createCart` and merged per group: `cartLowGroup` (starter rail, level 0 only), `cartHighGroup` (upper planks, rail, straps, badge, level 1+),
`cartBigGroup` (extra row, brass posts and stripe, level 2+) and `cartCanopyGroup` (cloth canopy, hoops, lantern, level 3). `applyCartLevel`
switches them. The upgrade panel row "Gerobak Jarum" shows the next model and buys it (`buyCartUpgrade`); the level is saved as `progress.cartLevel`.

## Cart capacity (the limit)
The cart holds 8 needles (`economy.cartCapacity`, `CART_BASE_CAPACITY`). With a full cart, DROP shows "CART FULL" and refuses (the carried needle is kept);
the HUD chip "Cart n/8" turns orange.
Next to Rini with a full cart and a needle in hand, the button reads SELL and empties the cart, then the needle can be dropped.
The only way to free room is Bu Rini, who now takes every needle in the cart: she pays 1 coin each only
while the pile's demand cap (12) has room, the rest go for free, so the cart can always be emptied (`sellPlan`: count = taken, paid = paid for).
Daily "sell" progress counts paid needles only. Old saves keep their stock and simply count as full until sold.

## Economy and Bu Rini (needle buyer)
Pure helper `sellPlan()` sits between `/* economy:start */` and `/* economy:end */`; numbers come from `game_config.json`
(`economy.sellPrice` 1 coin per needle, `economy.sellCapPerPile` 12 needles per pile; upgrade prices and hay rewards are unchanged).
- Every needle dropped in the cart also goes into the sellable stock `progress.cartNeedles` (saved; old saves start with the
  current pile's stored needles). Bu Rini stands west of the sewing bench; near her, with nothing selected or carried, the action
  button reads "SELL n NEEDLES". A sale empties that many needles from the cart (the pile's own counters are untouched), adds
  coins, and counts against the pile's demand cap `progress.pileSold`, which resets with each new pile. A spinning coin over her
  head shows when she can buy.
- Targets (checked by `tests/economy.test.mjs` with no timer or combo bonus at all): the first upgrade (20 coins) is affordable
  right after the tutorial pile, all four purchases (20 / 35 / 50 / silo 60) are done by pile 5, and a player who also earns the
  time bonus and combo finishes the fourth by pile 4.

## Gameplay rules: timer, combo, tangled and heavy needles
Constants and pure helpers sit in the block between `/* play:start */` and `/* play:end */`.
- Timer (optional, Settings > Pengatur waktu, saved as `timer`): starts at the first pickup of a pile and stops when the hay is
  stored. Target is `60 + 1.25 x needles` seconds (30 needles: 98 s). Finishing within it adds +10 coins to the hay reward; being
  late only loses the bonus (the chip then reads "Time bonus missed"). No timer on the 12-needle tutorial pile. The elapsed time is
  saved in `progress.pileTimer`.
- Combo: a pickup within 2 s of the previous drop continues the chain, each step adds 0.25 up to x2. A stored needle pays
  `round((multiplier - 1) x 2)` extra coins. A late pickup or a grab at a covered/out-of-reach item breaks the chain.
- From the third pile on, 12% of the needles are tangled (red thread: the first GRAB only loosens it, the second picks it up)
  and 12% are heavy (darker, thicker: carrying one slows movement to 70%). Traits are seeded (`assignNeedleTraits`) and saved
  with the pile items.

## Piles: layers, three layouts, instancing
`makePileDefinition()` builds a short, wide pile in coloured layers (helpers in the block between `/* pile:start */` and
`/* pile:end */`, layout version 5). 3 to 6 layers by needle count (`pileLayerCount`), each layer holding more needles than
the one above (`pileSplit`), so the pile is a cone; each layer has its own colour (`PILE_LAYER_PALETTES`, blue on top).
The hay lies in the layer whose cover (needles above it) is closest to the straw-cover target (22, 18 on small piles);
`planPileLayers()` picks it, the HUD chip "Lapisan jerami" shows that layer's colour, and the tutorial pile is fixed at 4 / 4 / 4.
Layouts rotate with the number of piles finished (`pileKindFor`): cone (needles alternate across and along the ring, like a
log cabin), twin (two cones side by side; the taller one hides the hay, the lower one is a decoy) and star (needles in
four or five spokes). Needles in a ring never overlap, rings widen downward (`pileRingRadii`), the bed (mound) reaches 0.7
past the farthest needle and every item rests on its surface.

Rendering: pile needles are four instanced meshes plus one per thread shape (`buildInstancedNeedles`), so a pile of 100 costs
about the same few draw calls as a pile of 12. A needle that is selected or lit by the scanner is promoted to a full mesh
(`promoteNeedle`) and goes back to being an instance afterwards (`demoteNeedle`); picking one up always promotes it first.
Depth shading is the instance colour. The cart load is two instanced meshes (up to 32 needles).

## Graphics quality
Three presets in `QUALITY_TIERS` (block between `/* quality:start */` and `/* quality:end */`): low (pixel ratio 1,
no shadows, 40% of decorations), mid (ratio 1.25, 512 px non-soft shadows, 75% decorations) and high (ratio 1.5, 1024 px
soft shadows, all decorations; the original look). `pickInitialTier()` guesses from touch, cores, device memory and the
GPU name (software and old mobile GPUs start low). In Auto mode `sampleFrame()` takes the median frame time of 90 frames
after the game is ready: under 42 fps drops one tier for good, a steady 57+ fps earns one upgrade trial, and the result is
saved as `autoTier`. Screens above ~100 Hz are held to about 60 fps. Settings has a Graphics row that cycles
Auto, Low, Mid, High (`quality` in the save slot). Antialiasing is chosen once when the renderer is created.
Run `node tests/quality.test.mjs` for the pure decision logic.

## First-time guidance (FTUE)
A new player starts on a tutorial pile of 12 needles where the hay lies under only 4 (`FTUE_PILE_NEEDLES`,
`FTUE_PILE_COVER`; `makePileDefinition(..., { coverCount })`). Later piles go 30, 50, then +10 each. `updateFtue()` runs
every frame until the first hay is stored and shows one arrow with a short caption (`FTUE_CAPTIONS`): walk to the
glowing needle, press GRAB (the guided needle is selected automatically), carry it to the cart, press DROP, repeat,
then the same for the hay and the silo. A chip shows how many needles still cover the hay, the joystick pulses until the
player moves, and the action button pulses on each press step. After the first hay a toast and a pulse nudge the player
to spend the coins in UPGRADE. `ftueDone` and `ftueUpgradeSeen` are saved; players with earlier progress skip it.
Hay rewards never drop below the base reward for piles under 50 needles. Run `node tests/ftue.test.mjs`.

## Tests
Run `node tests/pile-layout.test.mjs`, `node tests/silo-capacity.test.mjs`,
`node tests/grabber-cycle.test.mjs`, and `node tests/cart-collision.test.mjs`. They extract
production helpers from the legacy inline script to check pile generation and migration, silo
capacity, grabber timing, and rotated cart collision bounds.
