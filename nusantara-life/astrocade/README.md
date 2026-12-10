# Nusantara Life (Astrocade multi-file build)

Indonesian-flavored life simulator, portrait 720x1280. Tap **+1 Year** to grow from baby to grandparent. Every year brings a local life event (mudik, arisan, kondangan, ronda, floods, "when are you getting married?") with 2-3 choices. The signature hook is the **Neighbor Gossip meter**: when it hits 100, the whole street gossips about you (happiness -15, reputation -5). Three mini games: greasy pole climb (tap fast, crowd and grease drips), cracker-eating race (time jumps under a swinging kerupuk; 5 bites to win) and school/CPNS exams (3 quick math questions, star rating). The player spends 3 energy per year on activities, job applications and the pole contest, buys assets, marries, raises kids, and collects 16 life titles in the Album. The life score goes to the leaderboard.

## Files
| File | Role |
|---|---|
| `index.html` | Markup for every screen (loading, menu, game, sheet, modal) plus CSS. Loads only `game.js` |
| `game.js` | Entry: `run(mode)` → `boot(mode)`; ends with `window.run = run` |
| `src/app.js` | Engine and UI: save/load, life simulation (`ageUp`, `yearly`, `checkDeath`, `pickEvent`), modal queue, mini-game wiring and rewards, death/score/album, sheets (activities, career, assets, album, help, settings), menu, input, config and parameter panel, boot |
| `src/minigames.js` | The three mini games (`examGame`, `pinangGame`, `kerupukGame`) and their shared polish: transform-only DOM particle pool, WAAPI pops, floating words, hurry timer, star result card |
| `src/art.js` | Hand-drawn inline SVG art for the mini games (no emoji, no image files): full-body characters whose look comes from the life (gender, age stage, skin, clothes, peci for older men), poses (stand, cheer, clap, two climbing frames, hands-behind-back, jump, slump) and face states, plus clouds, prizes, trophy, exam papers, kerupuk, stars |
| `src/icons.js` | Hand-drawn 48x48 SVG icon set (~95 icons) used for every UI element, stat, job, asset, activity, event and album title — the game contains no emoji at all |
| `src/data.js` | Content: names, cities, 13 jobs (incl. chef, athlete with a health floor and age cap, engineer), majors, assets, activities, album conditions, 51 life events (texts as `[en,id,ar,es,fr]`) |
| `src/i18n.js` | Language auto-detect (`navigator.languages`, `in` → `id`, fallback `en`), `t()` from `gameConfig.strings`, Rupiah formatting with Arabic LTR isolation |
| `src/audio.js` | Procedural slendro-style WebAudio (no files), unlocked on first gesture; haptics via `lib.haptics.play` presets |
| `src/scene.js` | Menu backdrop prerendered per quality tier, confetti pool, the single rAF loop (dt ≤ 0.11 s) |
| `src/util.js` | Small helpers |
| `game_config.json` | `tuning` (sliders in the parameters panel), `strings` (5 languages × 208 UI keys), leaderboard declaration (`sort_ascending: false`) |
| `asset_map.json` | Empty: no image/audio assets |

## Platform integration
- **Save:** one slot through `lib.getUserGameState` / `lib.saveUserGameState` (debounced 300 ms). It holds settings, language override, best score, album, the last 8 lives and the life in progress (log capped at 120 years) for "Continue".
- **Leaderboard:** `lib.addPlayerScoreToLeaderboard(score)` on death. Rejections are caught and logged.
- **Share:** `lib.share({title, description, text})` from the "Challenge friends" button.
- **Haptics:** `tick` on taps and positive choices, `error` on bad outcomes, `thud` on the gossip blow-up, `success` on wins. They can be switched off in settings.
- **Edit mode:** shows the themed menu as a static preview with Play/Continue disabled. No saves or scores. `lib.showGameParameters` registers 10 tuning sliders in both modes.
- **Re-run safe:** the host may call `run()` again; boot happens once, and later calls only re-read config and refresh the UI.

## Tuning (game_config.json → tuning)
`eventChance` 0.78, `energyPerYear` 3, `livingCost` 15,000,000, `salaryRaise` 0.03, `pinangSeconds` 8, `pinangSlip` 13, `examSeconds` 6, `kerupukSeconds` 12, `kerupukBites` 5, `dailyBonusPerDay` 2.
