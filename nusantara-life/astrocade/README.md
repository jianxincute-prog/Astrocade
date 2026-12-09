# Nusantara Life (Astrocade multi-file build)

Indonesian-flavored life simulator, portrait 720x1280. Tap **+1 Year** to grow from baby to grandparent. Every year brings a local life event (mudik, arisan, kondangan, ronda, floods, "when are you getting married?") with 2-3 choices. The signature hook is the **Neighbor Gossip meter**: when it hits 100, the whole street gossips about you (happiness -15, reputation -5). Mini games: greasy pole climb (tap fast) and school/CPNS exams (quick math). The player spends 3 energy per year on activities, job applications and the pole contest, buys assets, marries, raises kids, and collects 15 life titles in the Album. The life score goes to the leaderboard.

## Files
| File | Role |
|---|---|
| `index.html` | Markup for every screen (loading, menu, game, sheet, modal) plus CSS. Loads only `game.js` |
| `game.js` | Entry: `run(mode)` → `boot(mode)`; ends with `window.run = run` |
| `src/app.js` | Engine and UI: save/load, life simulation (`ageUp`, `yearly`, `checkDeath`, `pickEvent`), modal queue, exam and greasy-pole mini games, death/score/album, sheets (activities, career, assets, album, help, settings), menu, input, config and parameter panel, boot |
| `src/data.js` | Content: names, cities, jobs, majors, assets, activities, album conditions, 34 life events (texts as `[en,id,ar,es,fr]`) |
| `src/i18n.js` | Language auto-detect (`navigator.languages`, `in` → `id`, fallback `en`), `t()` from `gameConfig.strings`, Rupiah formatting with Arabic LTR isolation |
| `src/audio.js` | Procedural slendro-style WebAudio (no files), unlocked on first gesture; haptics via `lib.haptics.play` presets |
| `src/scene.js` | Menu backdrop prerendered per quality tier, confetti pool, the single rAF loop (dt ≤ 0.11 s) |
| `src/util.js` | Small helpers |
| `game_config.json` | `tuning` (sliders in the parameters panel), `strings` (5 languages × 192 UI keys), leaderboard declaration (`sort_ascending: false`) |
| `asset_map.json` | Empty: no image/audio assets |

## Platform integration
- **Save:** one slot through `lib.getUserGameState` / `lib.saveUserGameState` (debounced 300 ms). It holds settings, language override, best score, album, the last 8 lives and the life in progress (log capped at 120 years) for "Continue".
- **Leaderboard:** `lib.addPlayerScoreToLeaderboard(score)` on death. Rejections are caught and logged.
- **Share:** `lib.share({title, description, text})` from the "Challenge friends" button.
- **Haptics:** `tick` on taps and positive choices, `error` on bad outcomes, `thud` on the gossip blow-up, `success` on wins. They can be switched off in settings.
- **Edit mode:** shows the themed menu as a static preview with Play/Continue disabled. No saves or scores. `lib.showGameParameters` registers 8 tuning sliders in both modes.
- **Re-run safe:** the host may call `run()` again; boot happens once, and later calls only re-read config and refresh the UI.

## Tuning (game_config.json → tuning)
`eventChance` 0.78, `energyPerYear` 3, `livingCost` 15,000,000, `salaryRaise` 0.03, `pinangSeconds` 8, `pinangSlip` 13, `examSeconds` 6, `dailyBonusPerDay` 2.
