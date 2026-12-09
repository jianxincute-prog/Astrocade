/*
 * Nusantara Life — an Indonesian-flavored life simulator (portrait 720x1280).
 * Tap +1 Year to grow from baby to grandparent. Each year brings a local life event
 * (mudik, arisan, kondangan, ronda, floods, "when are you getting married?") with 2-3 choices.
 * Hook: the Neighbor Gossip meter — at 100 the whole street gossips about you.
 * Mini games: greasy pole climb (tap fast) and school/CPNS exams (quick math).
 * Spend 3 energy per year on activities, job applications and the pole contest; buy assets;
 * marry, raise kids, and collect 15 life titles in the Album. Score goes to the leaderboard.
 *
 * Modules: src/app.js (engine + UI), src/data.js (content), src/i18n.js (5 languages),
 * src/audio.js (procedural gamelan audio + haptics), src/scene.js (menu backdrop, confetti, tiers),
 * src/util.js (helpers). Tunables and UI strings are in game_config.json.
 */
import { boot } from "./src/app.js";

function run(mode) {
  boot(mode);
}

window.run = run;
