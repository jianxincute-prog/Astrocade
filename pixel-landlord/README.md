# Pixel Landlord: Rent Day Rush

> Run a tiny pixel apartment! Match quirky tenants to the right rooms, fix leaks and noisy neighbors,
> collect rent before Rent Day and grow your building to 5 stars.

A cozy, all-ages pixel-art building manager for Astrocade, made for portrait 720x1280. It plays on
phones and on PC (mouse and keyboard) and speaks English, Bahasa Indonesia, العربية (right-to-left),
Español and Français.

## The loop

1. **Place tenants.** Tenants wait on the sidewalk with a wish (cozy, green, quiet, kitchen, music, pet,
   fun) and a budget. Drag one onto a room. The room glows green for a perfect match, yellow when they
   can afford it and red when it is too expensive.
2. **Collect rent.** A room pops its first rent coin 3 s after a tenant moves in, then one every 8 s. Tap it for
   the full value. An untouched coin collects itself for half after 8 s. Happier tenants (1-5 hearts) pay more.
3. **Furnish rooms.** Tap a room to zoom in. It has 6 furniture slots, a shop of 15 items in 7 tag tabs, and a
   favourite item for every tenant type. Rent = base + appeal, and a room's wishes come from its furniture.
4. **Keep everyone happy.** Fix leaks, lights and wifi, calm noisy neighbours, and keep rent under each
   tenant's limit. A tenant with 0 hearts moves out. Liked neighbours earn bonus hearts.
5. **Rent Day.** 50 s after the tutorial, then every 2 minutes, every tenant drops a pile of coins. You have 8 s to swipe them up. Combos,
   collecting everything and tips from 5-heart tenants raise the payout. A results card gives 1-3 stars.
6. **Grow.** The building score unlocks a 1-5 star rating. Each star brings new tenant types (12 to collect in
   the album) and lets you build another floor, up to 5.

Random events keep play varied: a cockroach, a parcel, a birthday, a power cut and a trending boom. A
missed event never makes a tenant move out.

## Coming back

- Progress is saved automatically with `lib.saveUserGameState`: every 6 s, after every important action,
  and when the tab is hidden or closed.
- **While you were away** pays rent for the time you were gone, up to 2 Rent Days.
- **Daily bonus** follows a 7-day streak (20 / 10 / 40 / 15 / 20 / 25 / 80 coins).
- A **special guest** appears once a day, wearing a crown and bringing double the budget.
- **Leaderboard.** Every Rent Day submits your building value. The trophy button on the menu shows the
  top 10.

## Presentation

- **Loading screen.** A floor plan fills in as the sprites build, with rotating tips.
- **Menu.** The live building is shown behind the logo, with buttons for Play, settings, sound, the album and
  the leaderboard.
- **First-time tutorial.** A pointing hand guides you through placing a tenant, collecting a coin, buying an
  item and fixing a leak.
- **Juice.** Coin bursts, flying coins, squashing rooms, button presses, dust puffs and gentle flashes
  (at most 3 per second, alpha ≤ 0.4).
- **Audio.** 8-bit sound effects and an original 104 BPM chiptune loop that speeds up during the Rent Day
  rush. Sound and Music are separate switches.
- **Settings.** A globe button for Language (auto-detected from the device, falls back to English, and a
  manual choice is saved), plus Sound, Music and Graphics.

## Graphics quality

The quality setting (Auto / Low / Medium / High) lives in `src/quality.js`.

- **Auto** measures the menu's frame time together with CPU and memory hints. During play it steps one level
  down if a 5 s window averages under 35 FPS.
- **Low**: 30 particles and no clouds; the canvas is drawn at 540x960.
- **Medium**: 80 particles and 2 cloud layers.
- **High**: 160 particles, 3 parallax cloud layers and twinkling stars.

Measured at 6x CPU throttling, update plus render per frame:

| Level  | Time per frame |
|--------|----------------|
| High   | 16.2 ms        |
| Medium | 12.2 ms        |
| Low    | 8.7 ms         |

## Controls

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Place tenant | drag onto a room (hold over a floor arrow to switch floor) | 1-4 on the shown floor |
| Collect coins | tap / swipe | C (Space on Rent Day) |
| Switch floor | arrows in the top bar, mouse wheel | Up / Down, PageUp / PageDown |
| Zoom a room | tap it | 1-4 (open rooms) |
| Shop in zoom | tap a slot, then a card | 1-6 pick a slot, Q / E tab, 1-3 buy, Delete sell |
| Fix complaint | tap the bubble | F |
| Album / settings / sound | buttons | A / O / M |
| Leaderboard (menu) | trophy | L |
| Build floor | Build button | B / Enter |
| Close panel | X / Continue | Esc / Enter (Esc with nothing open opens settings) |

## Files

| File | Contents |
|---|---|
| `index.html` | canvas and boot |
| `game.js` | main loop, input, rendering, screens |
| `src/logic.js` | pure game rules (tenants, rent, hearts, complaints, neighbours, events, Rent Day, stars, floors) |
| `src/config.js` | tunables (`game_config.json` → `cfg`) |
| `src/i18n.js` | 5 languages (`game_config.json` → `strings`) |
| `src/sprites.js` | all pixel art, drawn in code into a 180x320 world buffer scaled x4 |
| `src/progress.js` | save format, away rent, streak, special guest, building value |
| `src/quality.js` | quality tiers, FPS probe, flash limiter |
| `src/music.js` | chiptune loop |
| `game_config.json` | `cfg`, `strings` and `persistent_storage_config` (leaderboard sorted high to low) |

## Tests

```sh
node --test tests/*.test.mjs
```

- 50 unit tests cover rules, saving, quality and music data, and complete strings in every language.
- Browser checks (Playwright) cover the tutorial, Rent Day, the shop, events, saving and the away card,
  PC controls and the quality tiers.
- A text-fit audit renders about 30 screens in all 5 languages at 720x1280. It checks that no string leaves
  the canvas, is smaller than 18 px or overlaps another string.

## Publishing

Drafts are saved without publishing. Gallery title: **Pixel Landlord: Rent Day Rush**. The description is the
quote at the top of this file. The thumbnail is 2:3: a bright pixel apartment cross-section with happy tenants
and a big coin.
