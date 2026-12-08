# Harbor Haven

A cozy, first-person seaside restoration game in progress: gently bring a weathered pier and its boats back to life. Design goals: unhurried play, warm coastal atmosphere, gradual visual renewal, and no timers or failure state.

**Preservation contract:** retain the existing first-person controls, tool interactions, work animations, touch/keyboard support, progress/save loop, and editor where practical. The current scene, task set, house-specific completion/sale loop, and models are still the original house-renovation implementation; later redesign steps must replace those rather than imply they are already nautical. The project uses Three.js r149 via CDN → global `THREE`.

Current implementation: walk around the legacy house-shaped prototype, aim at broken or dirty objects, choose a tool and hold the action button. Trash and pried-off parts are sorted into cash. Reach 100% to finish the property. No timers, no losing; progress autosaves.

## Harbor redesign (roadmap redo, steps 1–6)

The earlier steps 3+4 below only changed vocabulary. The redo replaces the visuals and adds a real boat job:

1. **Scene** (`world.js buildEnvironment`): animated sea, plank pier deck with pilings and edge beams, bollards with rope, lanterns, barrels/crates, islands and a lighthouse, golden-hour sky. No grass lot, road, trees, neighbour houses or shed.
2. **Boathouse** : walls use a procedural weathered marine lap-plank texture with flaking navy-teal paint (`T.peel`) over bare planks (`T.planks`); barrel-vault roof with corrugation ribs, arched plank end walls, brass portholes. A moored cabin sailboat (gate) and a rowboat bob in the water.
3. **Title & loading**: pure-CSS sunset harbor title (`.harbor-title`) and a night-harbor boot loader (`#boot-loader` in index.html, `bootLoader()` in game.js) that preloads tool art with a progress bar (min 1.2 s, max 8 s).
4. **Tools**: nautical icons for all 7 tools and a sea-grass trimmer viewmodel (`vm_mower`).
5. **Dry-docked boat job** (`DRYDOCK`, `hullSides()` in layout.js; `buildDrydock()` / `brushHull()` in world.js): a 6.6 m wooden boat on a timber cradle on the outer pier. Each hull side (`hull_p`, `hull_n`) is a 3-step area task: sponge the algae & barnacles → scrape the old paint → roll on a new coat (60% coverage each, $60 per finished side, repaint any time). 4 backyard sea-grass patches were removed to make room; trash never spawns on the cradle and the boat is a collider.
6. **Audio**: harbor ambience loop (`amb_yard`: waves, ropes, breeze), gulls / buoy bell every 9–20 s outdoors at random pan (`Audio.harborCalls`), wooden pier footsteps (`sfx_step_grass`), cozy seaside music (`music`).

Still open: interior furniture/fixtures are house-shaped; remaining tool viewmodels (sponge, scraper, roller…) are the originals.

## Redesign steps 3+4 — location and restoration jobs
The play-space plan maps the main (+z) yard to the **Main Pier**, the rear (-z) yard to the **Outer Pier**, and the old central footprint to the **Boat Cabin** work area. The current task categories now read as nautical restoration jobs: railings, mooring posts, portholes, cabin hatch, buoy/fittings, deck boards, canopy, boat fittings, hull panels, sea grass, salt/algae stains, and harbor litter. Existing tool interactions and work animations still drive those jobs.

This is a staged conversion: only the zone/task vocabulary and work-area mapping are updated in steps 3+4. The rendered geometry and task placement are still the legacy house scaffold; dock/boat models and a genuinely nautical scene are not yet implemented and are planned for steps 5+6.

## Tools & jobs
| Tool | Job |
|---|---|
| Tangan (hand) | pick up trash & dry-leaf piles (cash), take a replacement part from a supply crate |
| Mesin Rumput | mow tall grass patches |
| Spons | scrub stains |
| Kerok | scrape peeling wall skins (step 1) |
| Rol Cat | paint scraped walls with the chosen palette colour (step 2); repaint any time |
| Linggis | pry off broken fence / post / window / door / decor / floor / ceiling / furniture (cash) |
| Palu | install the carried replacement into an empty slot (ghost outline) |

Supply crates (outside front, backyard, and inside the living room) hand out part types; a carried
part stays in hand until another crate is used.

## Supply crates & staging
- A crate shrinks away once no task in the current house still needs its part (`world.updateCrates`), and a carried
  part that is no longer needed is dropped. Crates already unneeded when a house starts are hidden.
- Indoor layout: TV on the wall between the inner doors, sofa facing it, armchair aside; dining table and pendant
  in the kitchen; bed with bedside tables. When the whole interior is restored, staging appears (`world.setStaged`):
  rug, plants, floor lamp, wall art, pendant and bedside lamps.

## Floors, ceilings & placement
- Floor sections tile edge to edge at one height (`FLOOR_Y` 0.03) with world-space UVs, so planks run on across
  sections; broken boards are a darker texture with a flush gap and a loose plank. Furniture, indoor crates and
  staging stand on the boards; porch planters stand on the deck.
- Broken ceiling panels hang from one edge (hinged), sagging into the room without poking through walls; the hole
  is attached to the panel.

## Before / after cutscene
`src/cutscene.js`: on 100% a run-down copy of the same house (same variant and seed, all tasks at stage 0) is built
into a second scene. Three camera glides (front yard, living room, backyard) render both scenes with a scissor
wipe (left = before, right = after, `beforeShare`), letterboxed with BEFORE/AFTER labels and a skip button; then
the sale card. The temporary scene is disposed afterwards.

## Grounding & ceilings
- Install animation per part (`INSTALL_MODE`): windows/doors/posts are pushed in; furniture, decor and fence panels
  grow up from the floor (pivot at the foot); floor and ceiling boards spread across the room. Nothing hangs in the
  air mid-install.
- Broken pieces lean from their base (`leanBox`), the toppled TV lies on its cabinet, the wardrobe door rests against
  the frame; fence boards sit on a bottom rail (broken ones lean out from their foot). TV has a stand, armchair legs.
- The roof underside is lifted above the ceiling inside the rooms (it used to sit 23 cm below it and read as a dark
  ceiling). New ceilings: white gypsum with two downlights and wall cornices; broken: water-stained, sagging on a
  hinge with a hole, joists and a dangling bulb.

## Pick-up & performance (latest)
- Hand pick-up is a single tap (taps shorter than a frame are latched by `Input.endFrame`). The trash lifts, then
  flies into the hand (`world.collectTo`, below-right of the view) while the viewmodel reaches toward the crosshair
  and swaps to a gripping glove (`vm_hand_grip`) before pulling back (`ui.grab`, CSS `grab`).
- Performance: wall cores are rendered merged but raycast as separate pieces (tight bounding spheres); the aim ray
  is only re-cast when the view moved, the targets changed or the player is working; shadow map re-renders at most
  4×/s; menus/cards render at half rate; foliage and ground use Lambert shading; tall-grass patches use 90 wider
  clumps; all trash contact shadows are one InstancedMesh; crates are box + label only.

## House finishing
Outer walls run half a thickness past the corner lines (no corner slits); white corner boards, a charcoal plinth
along the outer walls (between doorways) and walnut door thresholds tidy the seams.

## Restart
Pause → ↺ Restart opens a confirm panel (warning + Restart / Back). Confirming restarts in place (`restartGame`):
coins, palette, markers and tips reset, house 1 is rebuilt and the fresh state overwrites the save. It never
reloads the page (a sandboxed frame may refuse) and never waits on the network.

## Languages
`src/i18n.js`: 13 languages (en, id, ar, es, pt, fr, de, it, ru, ja, ko, zh, tr) auto-detected from
`navigator.languages` (English fallback). `t(key, x)` for every UI string, crate label and the yard sign;
`money()` formats with the player's locale.

## Endless properties & leaderboard
- Selling a house (100%) pays a sale price into lifetime earnings and offers "Next house": the screen fades and
  a new property is built (`houseVariant(n)` + `buildTaskSpecs(seed, n)`): its own roof/wall colours, time of
  day, neighbourhood trees, and a different random set of broken parts, peeling walls, weeds, stains and trash
  (slightly more work as n grows). House 1 is the original hand-made layout. Undamaged slots render as new.
- Save v2 stores `house`; a save on a sold house continues with the next one. v1 saves load as house 1.
- Global leaderboard (`persistent_storage_config.leaderboard`, descending): score = lifetime earnings,
  submitted on every 25% milestone and each sale; 🏆 on the title screen and in the pause menu.

## Controls
Touch: left half = floating joystick, right half = drag to look, big orange button = hold to work,
toolbar at the bottom, the target chip under the crosshair shows the needed tool (tap it to switch).
🔍 shows a beacon over the nearest unfinished job. Desktop: WASD, mouse (pointer lock or drag),
hold click / Space / E to work, keys 1–7 for tools.

## Code
- `game.js` — entry; boots renderer, play loop (movement, aiming raycast, work feedback, saving, win) or the editor.
- `src/logic/tasks.js` — pure task state machine (steps, tools, rewards, summary, save/restore).
- `src/logic/layout.js` — pure layout data: house walls/openings, fence panels, every task spec, crates, colliders.
- `src/logic/collide.js` — circle-vs-box collision.
- `src/world/materials.js` — textures (generated assets + canvas), shared materials.
- `src/world/models.js` — procedural broken/new models for every part type, crates; 2D-asset props: trash/leaf sprites (`trash_*`) with blob shadows, star billboards (3–4 crossed quads) for grass clumps (`grass_a/b`, 120 per patch), trees (`tree_a/b/c`) and shrubs (`bush_a`); tree lines and shrub rows hug the fences. Mowed grass: cut clumps vanish and a masked striped-turf decal (`T.mowed`) appears along the mower's path (whole patch when done).
- `src/world/world.js` — scene, lighting, house shell with paintable wall skins, task visuals, raycast targets.
- First-person held-tool art is DOM images `vm_<tool>` (bottom-right; mower bottom-centre) with CSS bob/work animations.
- `src/audio.js` — WebAudio: two music tracks (`music`, `music_b`) alternate with 3 s crossfades, silence trimmed,
  scheduled ahead by a 0.5 s watchdog that also resumes the context after interruptions (any tap / returning to the
  app); falls back to a looping <audio> element if decoding fails. SFX: scrape, scrub, paint, hammer, four crowbar pry variants (`sfx_pry_a..d`: creak/crack, nail squeak +
  snap, clunk, groan + crunch; picked at random, never twice in a row, slight pitch variation) with falling
  `sfx_debris` when a piece comes off, glass,
  mower loop, cash, pickup, leaves, box, sparkle, fanfare, whoosh, click. Area tools play seamless loops
  (`loop_scrape`, `loop_scrub`, `loop_roller`, `Audio.loop`) while they bite, with a one-shot accent on first touch;
  music dips 30% while a loop runs. Footsteps (grass / wood) on each head-bob step; yard ambience (`amb_yard`)
  fades low indoors. `status()` for diagnostics.
- `src/ui.js`, `src/input.js`, `src/fx.js` — DOM HUD/menus, input, WebAudio, particles.
- `src/editor.js` — edit mode: orbit overview, drag supply crates (saved to `gameConfig.crates`).
- `tests/logic.test.mjs` — `node tests/logic.test.mjs`.

## Config (`game_config.json`)
`player.moveSpeed`, `player.lookSensitivity`, `work.speed`, `audio.music`, `audio.sfx`,
`paintColors[6]`, `crates` (`{ key: [x, z] }` overrides).

## Clear objectives
- `src/world/markers.js`: a pin with the needed tool's icon floats over every unfinished job (one `THREE.Points`
  batch per tool, colour-coded, refreshed every 0.4 s, shown within 24 m and hidden within ~2 m where the target chip takes over).
  Toggle in the pause menu (📍 Penanda).
- HUD strip under the progress bar: remaining jobs per tool in the zone the player stands in (`remainingByTool`,
  `zoneAt`); tap it to beacon the nearest job. The pause task list shows the same per zone.

## Clear finished state
- Finished parts and mowed patches stay aimable: the chip turns green ("✓ Jendela terpasang", "✓ Rumput sudah rapi"),
  so the ray never shows a job hidden behind something already done. A finished wall reads "✓ Dinding sudah rapi";
  only a roller with a different colour offers "🎨 Cat ulang?".

## Performance notes
- Adaptive resolution: pixel ratio drops (to 0.6) when frames average slower than ~42 fps, recovers above ~57 fps.
- Only parts/trash re-render the shadow map; tall grass, shrubs and far trees don't cast shadows.
- Static scenery (roads, path, fences, trees, roof, neighbour houses, intact floors/ceilings) is baked into
  one mesh per material by `mergeStatic`; wall cores are merged into the ray-blocker mesh.
- Every part model (broken + new) and crate is compacted with `compactGroup` (one mesh per material).
- Shadow map renders only when something changed (`world.shadowDirty`, throttled to ~8/s), 1024² PCF.
- One interior point light (no lamp lights), no physical materials, pixel ratio ≤ 1.25, particles idle-skip,
  HUD DOM writes only when values change.

## Hands-on work (where you aim, step by step)
- Step modes in `src/logic/tasks.js`: `time` (hand pickup), `area` (mower, scraper, roller, sponge),
  `strike` (crowbar, hammer: `STRIKES` blows per part).
- Area work only happens under the crosshair: `src/logic/coverage.js` keeps a wear grid per surface
  (openings excluded) and the step completes at a coverage threshold (`areaDone`: walls 60% for scraping and painting, stains 70%, grass 75%), then tidies the rest. Scraper and roller radius 0.95 m, sponge 0.5 m, mower 1.2 m.
  Walls/stains use a low-res greyscale mask canvas (`src/world/surfaces.js`) as an alphaMap read through
  its own UV scale (`useMask`, onBeforeCompile), so the sharp peel texture is scraped away in a band along
  the sweep and paint builds up stroke by stroke. Grass clumps are cut individually around the aim point.
- Every part slot has an invisible hit box (the ghost's size), so aiming into gaps between broken pieces still targets the part.
- Crowbar: each blow knocks one chunk of the broken model off (models are split into `strikes` compacted
  chunks that fly away). Hammer: each blow knocks the new part a step further into its slot (windows/doors pushed in from outside along the wall normal, posts slid in from the yard, fences/floors/furniture lowered, ceilings pushed up).
- Touch: drag the held action button to sweep the aim while working.
- Easy mode by default: pressing work with the wrong tool just swaps to the right one (blue chip, no error);
  hammering without the replacement part shows a beacon over the nearest crate that has it. Hand pickup 0.2 s,
  2–3 blows per part, a blow every 0.4 s, reach 5 m.
- The target chip shows step dots + a progress bar; toasts give the next step and 25/50/75% milestones.

### Steps 7–8: graphics presets, first-time tutorial, globe language picker
- **Graphics Low / Mid / High** (pause menu): Low turns shadows off and lowers resolution (old phones), Mid uses 1024 shadows (most phones), High uses 2048 shadows and up to 1.5× resolution (PC). The first run picks one from the device (touch, memory, cores); the choice is saved.
- **Tutorial (FTUE)**: one short bubble per step, each cleared by doing it: move → look around → work on a floating icon → 🔍 find → the boat bonus. The highlighted button pulses, there is a *Skip* button, and it runs only once (older saves with progress skip it).
- **🌐 Language**: auto-detected from the device (13 languages, now including Arabic, English fallback). The globe in the pause menu opens a picker with each language written in its own script; it switches in place without a reload and is saved with `saveUserGameState`.

### Steps 9–10: polish (water, particles, day/night) and final test
- **Day / night** (`src/world/daynight.js`): a looping day (default 6 minutes, `world.dayLength` in the config; 0 = always golden hour). Sunrise → noon → golden hour → dusk → night → dawn. The light, sky, fog and sea colour follow the clock. At night stars twinkle, pier lanterns glow with halos, the lighthouse sweeps its beam, exposure is raised slightly so the deck stays readable, and gulls go to sleep (only the buoy bell rings).
- **Sea**: rolling vertex swell, a scrolling ripple normal map with sun / moon glints, and foam lapping along the pier edge. The pier railing is now waist-high (1.05 m, 4 rails), so the water stays in view.
- **Particles and wildlife**: the sponge throws soapy drips and floating bubbles; the scraper sheds paint flakes in the boat's teal or the boathouse's white. A fish leaps beside the pier near the player, with a splash and a new `sfx_splash`. Gulls circle the harbour.
- Cleared seaweed now reveals freshly oiled deck planks instead of a striped lawn.
- **Final test**: 18 logic tests. A headless end-to-end run loads a save (Low graphics + Indonesian + tutorial done), plays, finishes the harbour (before/after cutscene, win card), moves to the next harbour and saves (house 2, settings kept), with no errors.

### Cabin interior, tool models and dock props (boat theme)
- **Tools in hand** (`vm_*`, generated to match the icons): yellow rubber glove with a sea sponge and soap bubbles, a teal marine scraper with a rope lanyard, a navy boat-paint roller, a red rope-wrapped crowbar, and a brass-banded shipwright's mallet.
- **Cabin furniture** (`furnitureModel`, same footprints and task ids):
  - sofa → planked settee with navy seat, striped cushions and a life ring
  - coffee → sea chest
  - tv → chart table with a sea chart, marine radio and a framed chart
  - armchair → captain's chair
  - counter → galley with brass sea-rail and kettle
  - dining → round mess table with barrel stools
  - bed → bunk with drawers, lee-board, striped blanket and porthole
  - wardrobe → sea locker with porthole doors and a rope coil

  Every piece also has a matching broken version.
- **Staging** after the cabin is done: coiled rope rug, barrel planters, lanterns, a ship's wheel and a life ring on the walls, sailboat prints.
- **Dock decor**:
  - planter → half-barrel with rope, grasses and lavender
  - lamp → brass ship's lantern on a post
  - mailbox → life-ring stand
  - bench → rope-lashed dock bench, moved behind the dry-docked boat (it used to sit inside the boat's footprint)
- **Supply crates**: wooden crates with a stencilled anchor, rope handles and an open lid.
- **Junk**: the cardboard box is now a broken fish crate, and the trash bag a tangled fishing net with floats (old tyres stay as dock fenders).

## Sharing epic moments (`src/share.js`)
`lib.share` is offered at the game's big moments, always from the player's own tap:
- **Boat restored** (every hull side done) and **zone restored**: a blue 📤 chip pops under the toast for 6 s.
- **Harbor restored**: a 📤 button on the win card. The card uses a before/after frame grabbed mid-wipe in the first cutscene shot.
- **Leaderboard**: a 📤 button in the Harbor Keepers panel; the card shows the player's rank (#N) and earnings.

`makeCard()` draws a 720 x 1080 picture: a clean frame (job markers and beacon hidden) from a fixed share camera
(`SHARE_VIEWS` in game.js: boat, each zone, wide), the HARBOR HAVEN / BOAT RESTORER 3D logo, a badge, the headline and
earnings. The band y 940-1041 stays clear for the preview's PLAY button. `grabFrame()` copies the WebGL canvas in the
same task as the render. Titles, descriptions and messages are translated (`share.*` keys, all 13 languages).

## Main menu & mode select (menu redesign, stages 1–2)

- **Live 3D menu.** The title screen is a transparent overlay on the real harbor: the camera slowly orbits the pier (`MENU_SCREENS` frame hook in `game.js`) and the day clock is held at golden hour while any menu screen is up. The play-time clock (`playPhase`) resumes when the player starts. Job markers are hidden on menu screens.
- **Layout.** 💰 money and ⚓ harbor-number chips (top left), 🏆 leaderboard and ⚙️ settings icons (top right), the logo, and a single PLAY button with a shine sweep and glow. Entrance animation: the logo drops in, the chips slide down and PLAY pops in (`.title-screen.enter`).
- **PLAY → mode sheet** (`UI.buildModes`). The sheet slides up from the bottom:
  - **Harbor Restoration** card: shows harbor #, a progress bar and %, and CONTINUE/START. The ↺ New game button asks for confirmation inside the sheet.
  - Three **COMING SOON** cards (Boat Workshop, Daily Challenge, Free Paint): desaturated art, a lock and a brass diagonal ribbon. Tapping one wiggles the card and shows a toast.
  - Card art comes from the assets `mode_harbor`, `mode_workshop`, `mode_daily` and `mode_free`. In landscape the sheet becomes two columns.
- **Settings from the menu.** ⚙️ reuses the pause card in `settings-mode`, which shows only the sound, markers, graphics and language buttons and a Back button. The pause menu gains 🏠 Main Menu, which saves, fades and returns to the live menu.
- New strings (`ui.settings`, `ui.home`, `mode.*`) are in all 13 languages.

## Feature pages (menu redesign, stage 3)

- **Settings sheet** (`UI.buildSettings`). It has four tabs and every change applies at once and is saved under `prefs` in the save data:
  - **Audio:** separate music and sound-effect sliders (replaces the old mute toggle).
  - **Graphics:** Low/Mid/High cards, each with a one-line description and a ✓ on the active one.
  - **Language:** a grid of 13 languages.
  - **Controls:** a job-markers switch, a look-speed slider (×0.5–×2.0, multiplies `player.lookSensitivity`) and a vibration switch. Every haptic goes through `haptic.*` in `game.js` and respects that switch.
  - Opened from the main menu the screen is `settings` (over the live menu). Opened from pause it is `psettings`, which sits over the frozen game, and Back returns to pause.
- **Leaderboard sheet:** Global and Friends tabs; Friends is marked COMING SOON and shows a toast when tapped. Below the tabs:
  - a podium (1st in the centre, with gold, silver and bronze blocks)
  - ranks 4–10 in a scrolling list
  - the player's own card pinned at the bottom with rank, money and Share
- **Pause menu** cut from 9 buttons to 4: Resume, Tasks, Settings, Main Menu. Restart now lives on the mode sheet as "↺ New game".
- **Tasks page:** a harbor-number and total-% header, then one card per zone. Each card has an icon, a done/total count (✓ when finished), a progress bar and the remaining jobs per tool.

## Visual polish (menu redesign, stage 4)

- **One look everywhere:** navy glass panels with brass borders, plus cream cards and wood planks. Colour tokens live on `:root` (`--navy`, `--brass`, `--cream`…). Where it shows:
  - **HUD:**
    - the progress pill has a brass ⚓ badge and an animated striped fill
    - the coin pill twinkles when money arrives
    - the selected tool is brass
    - the action button has a cream ring
  - **Toasts** are wooden planks with rivets that drop in. They sit at `top: 280px`, below the coach bubble.
  - **Coach bubble:** cream with a brass border.
  - **Modal cards** all pop in with the same `cardPop` animation.
- **Win card** (`UI.setWin` + `countUp`):
  - Layout: a RESTORED! stamp slams down above the title (the card thumps as it lands) over slowly turning light rays. Below it sit a 16:9 before/after photo cropped from the cutscene frame, with the wipe line kept where it was, and BEFORE/AFTER tags.
  - Numbers: the reward counts up from $0 while the total rolls over with it.
  - Effects: confetti now includes gold coins and falls behind the card, so the buttons stay readable.
- **Transitions:** sheets slide up and cards pop. Opening Settings or the Leaderboard plays a soft whoosh.
- **Low graphics** (`.gfx-low` on the root):
  - no backdrop blur
  - no shine sweeps, light rays or striped animation
  - 24 instead of 70 confetti pieces
  - a faster count-up
- **Title font:** still the system font with CSS outline and shadow. No web font is loaded, to avoid an extra external request on the platform.

## Career progression (menu redesign, stage 5)
All rules live in `src/meta.js` (pure, unit-tested); the save gains a `meta` object and a `paint` hex.
- **Shells 🐚**: a cosmetic-only currency. Coins and the leaderboard (lifetime earnings) are untouched.
  Earned from the daily reward, each sale (30 + 2×harbor, max 60) and badges.
- **Rank** by harbors sold: Deckhand 0 → Sailor 1 → Bosun 3 → First Mate 6 → Captain 10 → Harbor Master 15 →
  Admiral 25. Shown as a plate under the logo and on the leaderboard card; a rank-up is announced on the win card.
- **Daily reward**: 20/25/30/40/50/60/100 shells over a 7-day cycle; missing a local calendar day resets the streak.
  The pop-up opens by itself once a session on the main menu, and only after the tutorial is done (new players go
  straight to play). A red dot on 📖 means today's reward is waiting.
- **Harbor Logbook (📖)**: Log tab (rank progress, streak strip, stats, the last 40 sales), Badges tab (8 badges,
  each paying shells once), Locker tab (6 extra paints and 6 name plates; gold paint and the captain/golden plates
  unlock by rank). Bought paints join the in-game palette.
- Career data survives "New game". Saves from before stage 5 get a rank from the harbors already sold and the
  badges they already earned.

## Release checklist
- `node tests/logic.test.mjs` passes (19 tests, includes the meta rules).
- Every string key exists in all 13 languages (checked with a script over `STR`).
- Headless runs in portrait 720×1280 and landscape 1280×720: fresh player, returning player with a due daily
  reward, logbook tabs, buying, rank-up win card. No console errors.
- Still to check on a real phone before publishing: slider drag, vibration, daily reward after midnight.

## Controls layout (visible stick + tool rail)
- The stick always sits bottom-left during play (navy ring, brass knob, direction arrows). A thumb that lands
  away from it on the left half pulls the stick under the thumb; on release it slides home. Hidden on
  mouse-and-keyboard devices (`lib.shouldUseTouchControls()` false), where WASD moves.
- Portrait: tools form a column on the right edge above a larger action button; the paint palette sits above
  the stick. Landscape: tools form one row at the bottom centre with the palette above it.
- The selected tool shows its name in a brass tag for about two seconds; desktop shows the 1–7 hotkeys.
