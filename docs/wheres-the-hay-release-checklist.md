# Where's the Hay? Needle Sorting Puzzle: release checklist

Game id `01M6K5ST2DEYME30HBFAMY6RKK`. Status when this was written: private draft, 0 plays, never published.

## 1. Already done (verified in this repo's session)
- 11 node tests pass (map, ftue, quality, i18n, cart, grabber, silo, pile layout, gameplay, economy, retention).
- Browser smoke test (software GPU): fresh and returning players at LOW / MID / HIGH, no console errors.
- Tutorial bot: first hay in about 27.8 s of play, 25 coins; Arabic menu and RTL checked on screenshots.
- Title: "Where's the Hay? Needle Sorting Puzzle". Description is the store text saved on the draft.
- Platform rules: loading screen, themed menu, 3 languages (default English), quality presets, original loop, all ages.

## 2. Before publishing (creator)
1. Pick a thumbnail (two candidates were generated, nothing applied yet) and apply it with set_thumbnail.
2. Publish settings: the game was never published, so there are no saves or leaderboard to keep.
   The leaderboard now ranks the fastest pile (`sort_ascending: true`, score = centiseconds per needle, lower is better).
3. Open the draft link while signed in and play one full pile.

## 3. Real-device test (5 to 10 people, first-time players, no instructions)
Phone portrait, one low-end Android and one recent phone at least. Record per player:
| Measure | Target |
|---|---|
| Seconds to the first needle picked up | under 25 |
| Seconds to the first hay stored | under 60 (bot: about 28 plus reading time) |
| Finds the first hay | at least 6 of 10 |
| Understands the 4 tutorial steps without help | at least 8 of 10 |
| Plays 3 minutes or more | at least 6 of 10 |
| Frame rate on the low-end phone | steady 30 or better, no stutter at pile 4+ (70 needles) |
Watch for: joystick not appearing, GRAB button missed, text cut off in Arabic, thumb covering the button, sound on at first tap.
If a phone stutters, note the model and switch Settings > Graphics to LOW and compare.

## 4. After publishing: watch plays for 3 days
The game has no analytics of its own, so use what the platform shows:
- Day 0 (1 hour after publish): play count moves, review status leaves `pending_review`. If rejected, read the reason before changing anything.
- Day 1, 2, 3: plays per day, leaderboard entries (a rising entry count means players reach pile 2+ with 30 or more needles), comments.
- Decision rules: plays but no leaderboard entries means players leave in the tutorial or first piles, so shorten pile 2 (30 needles) first.
  Many entries but few returning players means retention is weak, so surface the daily tasks (a HUD button) before adding content.
- The platform's own play-count rules were not available in this session, so thresholds for "dead game" and ranking boosts are not applied here.

## 5. Known limits
- Never tested on a real device or real GPU; draw calls and frame rate were measured with a software renderer only.
- Thumbnail art shows a bearded adult farmer and a close-up pile; the in-game character is a blocky 3D figure. Fine as key art, but expect the first screenshot to look different.
- Economy and timer numbers come from a simulation with assumed behaviour, not player data.
