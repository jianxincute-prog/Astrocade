// Gameplay: day (work + build), night (spirits vs turrets), dawn, game over.
import { S, hap } from './state.js';
import { CFG } from './config.js';
import { t } from './i18n.js';
import { SFX, playMusic } from './audio.js';
import { makeRng } from './logic/rng.js';
import {
  SPIRITS, DEFENSES, TURRET_UNLOCK, SUPPORT_UNLOCK, TURRET_MAX, SUPPORT_MAX, DEFENSE_MAX, ITEM_PRICE, ITEM_MAX,
  levelCost, defenseMaxHp, turretStats, supportEffect, hpMult, buildNightQueue, spawnInterval,
  pickTarget, workGrade, workPay, runScore, isNewBest, repairCost,
  TURRET_RUN_UNLOCK, turretTypeUnlocked, turretsNewlyUnlocked,
  INTERN_MAX, INTERN_HIRE, internRate, internUpgradeCost, internSlotsOpen, INTERN_UNLOCK_RUNS, BOSS, bossHp,
  isBossKind, bossKindFor, SOCK_GROUP, BLOT_SPLIT, ELITE, BRIDE,
  nightBosses, rollDayEvent, DAY_EVENT, pizzaCoins, ITEM_TYPES,
  itemUnlocked, itemsNewlyUnlocked, INSTANT_ITEMS, ITEM_FX, confettiDamage, ITEM_RUN_UNLOCK,
  NIGHT_EVENT, rollNightEvent, ambushCount,
} from './logic/rules.js';
import { DEF_GEOM, ROOM_R, HALL_L, TURRET_POS, SUPPORT_POS, INTERN_POS, DESK_SPOT, BED_SPOT, IDLE_SPOT, SPAWN_Y } from './scene.js';
import { persist } from './persist.js';
import { addKill, noteLevel, spiritBonus, buildBonus, CARD_BY_ID } from './logic/cards.js';

export const RING_MAX = 70, RING_TARGET = 22;
let rng = makeRng(Date.now() & 0xffffffff);

/* ---------------- run lifecycle ---------------- */
function blankRun() {
  const defs = {};
  for (const k of DEFENSES) defs[k] = { lvl: 1, hp: defenseMaxHp(k, 1) };
  return { day: 1, coins: CFG.startCoins, banished: 0, courage: CFG.courageMax, retryUsed: false,
    turrets: [null, null, null], supports: [null, null, null], interns: [null, null], defs, items: [], bestHit: false };
}

function fromSnap(snap) {
  const r = JSON.parse(JSON.stringify(snap));
  const run = {
    day: r.day, coins: r.coins, banished: r.banished, courage: Math.min(CFG.courageMax, r.courage), retryUsed: r.retryUsed,
    turrets: r.turrets.map((x) => (x ? { ...x, cd: 0, kick: 0, beam: [] } : null)),
    supports: r.supports.map((x) => (x ? { ...x } : null)),
    interns: [0, 1].map((i) => (r.interns && r.interns[i] ? { lvl: r.interns[i].lvl, spent: r.interns[i].spent, acc: 0 } : null)),
    defs: {}, items: r.items.slice(), bestHit: !!r.bestHit,
    phase: 'day', dayT: 0, working: false, ringP: 0, combo: 0, workHits: 0,
    kid: { x: IDLE_SPOT[0], y: IDLE_SPOT[1], tx: IDLE_SPOT[0], ty: IDLE_SPOT[1], pose: 'idle', face: 0 },
    spirits: [], queue: [], spawnT: 0, battery: 100, flashCd: 0, projectiles: [], pulses: [], zaps: [], pillows: [], salt: [],
    nightK: 0, sunriseT: 0, earned: 0, banishedNight: 0, flashed: 0, panel: null, selItem: null,
    ftue: !S.save.ftueDone && S.save.settings.tips, freeBuild: false, dawnSnap: null, gradeFx: null,
  };
  for (const k of DEFENSES) run.defs[k] = { lvl: r.defs[k].lvl, hp: r.defs[k].hp, broken: r.defs[k].hp <= 0, flash: 0, shield: 0, repairCd: 0, hitT: 0 };
  // guided tutorial on the very first day: spotlight work, then the turret, then night actions
  run.tut = run.ftue && run.day === 1 && !run.turrets.some(Boolean);
  run.tutN = null; run.tutT = 0;
  return run;
}

export function snapshot(run) {
  const defs = {};
  for (const k of DEFENSES) defs[k] = { lvl: run.defs[k].lvl, hp: Math.round(run.defs[k].hp) };
  return {
    day: run.day, coins: Math.floor(run.coins), banished: run.banished, courage: Math.round(run.courage), retryUsed: run.retryUsed,
    turrets: run.turrets.map((x) => (x ? { type: x.type, lvl: x.lvl, spent: x.spent } : null)),
    supports: run.supports.map((x) => (x ? { type: x.type, lvl: x.lvl, spent: x.spent } : null)),
    interns: run.interns.map((x) => (x ? { lvl: x.lvl, spent: x.spent } : null)),
    defs, items: run.items.slice(), bestHit: !!run.bestHit,
  };
}

export function newRun() { startRunFrom(blankRun()); }
export function continueRun() { if (S.save.run) startRunFrom(S.save.run); else newRun(); }

function startRunFrom(snap) {
  S.run = fromSnap(snap);
  S.run.newCards = [];
  // older saves: count buildings the run already has toward the album (marked NEW, no toast)
  for (const b of [...S.run.turrets, ...S.run.supports]) if (b) noteLevel(S.save.col, b.type, b.lvl);
  S.screen = 'game'; S.overlay = null;
  S.particles.length = 0; S.floaters.length = 0; S.toasts.length = 0;
  startDay();
}

function startDay() {
  const r = S.run;
  r.phase = 'day';
  r.dayT = r.ftue && r.day === 1 ? CFG.ftueDayLength : CFG.dayLength;
  r.working = false; r.ringP = 0; r.combo = 0;
  r.kid.tx = IDLE_SPOT[0]; r.kid.ty = IDLE_SPOT[1]; r.kid.pose = 'idle';
  r.courage = CFG.courageMax;
  r.battery = 100; r.selItem = null; r.panel = null; r.flashFx = null;
  r.spirits.length = 0; r.projectiles.length = 0; r.pulses.length = 0; r.zaps.length = 0; r.pillows.length = 0; r.salt.length = 0;
  for (const k of DEFENSES) { const d = r.defs[k]; d.flash = 0; d.shield = 0; }
  // random day event: rolled now, it shows up a little into the day
  r.ev = null; r.omen = false; r.evClock = 0; r.unlucky = false;
  r.evPlan = r.tut ? null : rollDayEvent(r.day, CFG, rng, r.ftue);
  r.dawnSnap = snapshot(r);
  S.save.run = r.dawnSnap;
  persist();
  playMusic('day');
  toast(t('day', { n: r.day }), '#ffd43b');
}

export function startNight(early) {
  const r = S.run;
  if (r.phase !== 'day') return;
  if (r.tut && !r.turrets.some(Boolean)) return; // build the first turret before the first night
  if (early && r.dayT > 0) {
    const bonus = Math.floor(r.dayT * CFG.earlyBonusPerSec);
    if (bonus > 0) { r.coins += bonus; floater(360, 1000, '+' + bonus, '#ffd43b'); }
  }
  r.phase = 'night'; r.panel = null; r.working = false;
  r.kid.tx = IDLE_SPOT[0]; r.kid.ty = IDLE_SPOT[1];
  r.ev = null; r.evPlan = null;
  // one boss on a boss night; both only on a (0.001%) Unlucky Night
  const runs = S.save.runs;
  const bosses = nightBosses(r.day, CFG, rng, runs);
  r.unlucky = bosses.length > 1;
  r.queue = buildNightQueue(r.day, CFG, rng, r.ftue, { bosses, runs, extra: r.omen ? DAY_EVENT.omenSpirits : 0 });
  r.qTotal = r.queue.length;
  // a nasty surprise partway through some nights
  r.nevPlan = r.tut ? null : rollNightEvent(r.day, CFG, rng, r.ftue, bosses.length > 0);
  r.nev = null; r.superT = 0;
  r.spawnT = 1.2; r.earned = 0; r.banishedNight = 0;
  if (r.tut) r.tutN = 'wait';
  playMusic('night'); SFX.night();
  toast(t('night', { n: r.day }), '#b197fc');
  if (r.unlucky) { toast(t('unlucky'), '#ff6b6b', 3.2); SFX.bride(); S.shake = 0.6; hap('error'); }
  hap('warning');
}

function endNight() {
  const r = S.run;
  r.phase = 'dawn';
  for (const k of DEFENSES) { const d = r.defs[k]; if (d.broken || d.hp <= 0) { d.broken = false; d.hp = Math.ceil(defenseMaxHp(k, d.lvl) * 0.3); } }
  if (r.ftue && r.day === 1) { S.save.ftueDone = true; }
  S.save.bestNights = Math.max(S.save.bestNights, r.day);
  // every sunrise records the run so far: a new personal best goes to the leaderboard right away
  const score = runScore(r.day, r.banished);
  const submit = isNewBest(score, S.save.best);
  if (submit) { S.save.best = score; r.bestHit = true; }
  S.save.run = { ...snapshot(r), day: r.day + 1, courage: CFG.courageMax };
  persist();
  const bossKind = r.unlucky ? 'both' : bossKindFor(r.day, CFG, S.save.runs);
  S.overlay = { type: 'dawn', night: r.day, banished: r.banishedNight, coins: r.earned, cards: r.newCards.splice(0), boss: !!bossKind, bossKind, unlucky: !!r.unlucky,
    score, lb: submit ? 'saving' : 'kept', rank: null };
  SFX.dawn(); hap('success');
  if (submit) submitScore(score, S.overlay);
}

// sends a score; the overlay shows the saved state and the player's rank when it returns
function submitScore(score, ov) {
  const done = (res) => { if (ov) { ov.lb = 'ok'; ov.rank = res && res.userRank ? res.userRank : null; } S.lb = null; };
  const fail = () => { if (ov) ov.lb = 'fail'; };
  try { Promise.resolve(lib.addPlayerScoreToLeaderboard(score, 10)).then(done).catch(fail); } catch (e) { fail(); /* not saved / not signed in */ }
}

// shows the player's current rank without sending a lower score
function fetchRank(ov) {
  try { Promise.resolve(lib.getTopNEntriesFromLeaderboard(10)).then((res) => { if (ov && res && res.userRank) ov.rank = res.userRank; }).catch(() => {}); } catch (e) { /* offline */ }
}

export function continueAfterDawn() {
  const r = S.run;
  if (!r || r.phase !== 'dawn') return;
  S.overlay = null;
  r.day += 1;
  startDay();
}

function gameOver() {
  const r = S.run;
  r.phase = 'over';
  r.working = false;
  const nights = r.day - 1;
  const score = runScore(nights, r.banished);
  const submit = isNewBest(score, S.save.best);
  const newBest = submit || !!r.bestHit;
  S.save.best = Math.max(S.save.best, score);
  S.save.bestNights = Math.max(S.save.bestNights, nights);
  S.save.run = null;
  const before = internSlotsOpen(S.save.runs);
  S.save.runs = Math.min(1e7, S.save.runs + 1);
  const internNew = internSlotsOpen(S.save.runs) > before;
  const turretNew = turretsNewlyUnlocked(S.save.runs - 1, S.save.runs);
  const itemNew = itemsNewlyUnlocked(S.save.runs - 1, S.save.runs);
  S.overlay = { type: 'over', nights, score, newBest, rank: null, canRetry: !r.retryUsed && !!r.dawnSnap, cards: r.newCards.splice(0), internNew, turretNew, itemNew };
  persist();
  SFX.over(); hap('error');
  playMusic('menu');
  if (submit) submitScore(score, S.overlay); else fetchRank(S.overlay);
}

export function retryFromDawn() {
  const r = S.run;
  if (!r || !r.dawnSnap || r.retryUsed) return;
  const snap = { ...r.dawnSnap, retryUsed: true };
  startRunFrom(snap);
}

export function abandonToMenu() {
  // the run stays saved at its last dawn; return to the menu
  S.screen = 'menu'; S.overlay = null; S.run = null;
  persist(); // keeps album progress earned mid-night
  playMusic('menu');
}

/* ---------------- helpers ---------------- */
export function toast(text, col, dur) { S.toasts.push({ text, col: col || '#fff', t: dur || 1.6, d: dur || 1.6 }); if (S.toasts.length > 3) S.toasts.shift(); }
export function floater(x, y, text, col, size) { S.floaters.push({ x, y, text, col: col || '#fff', t: 1, size: size || 30 }); if (S.floaters.length > 24) S.floaters.shift(); }
export function burst(x, y, col, n, spd) {
  const room = S.maxParticles - S.particles.length;
  n = Math.min(n, room);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (spd || 160) * (0.4 + Math.random() * 0.8);
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5 + Math.random() * 0.4, max: 0.9, col, r: 3 + Math.random() * 4 });
  }
}

export function supportLevel(type) {
  const s = S.run.supports.find((x) => x && x.type === type);
  return s ? s.lvl : 0;
}
const supportVal = (type) => { const L = supportLevel(type); return L ? supportEffect(type, L) * (1 + buildBonus(S.save.col, type)) : 0; };

export function isTurretUnlocked(i) { return S.run.day >= TURRET_UNLOCK[i]; }
export function isSupportUnlocked(i) { return S.run.day >= SUPPORT_UNLOCK[i]; }
export function isInternUnlocked(i) { return internSlotsOpen(S.save.runs) > i; }

export function turretUpgradeCost(lvl) { return levelCost(CFG.turretUpgradeBase, CFG.turretUpgradeGrowth, lvl + 1); }
export function supportUpgradeCost(lvl) { return levelCost(CFG.supportUpgradeBase, CFG.supportUpgradeGrowth, lvl + 1); }
export function defenseUpgradeCost(lvl) { return levelCost(CFG.defenseUpgradeBase, CFG.defenseUpgradeGrowth, lvl + 1); }

function pay(cost) {
  const r = S.run;
  if (r.coins < cost) { toast(t('notEnough'), '#ff8787'); SFX.error(); hap('error'); return false; }
  r.coins -= cost; return true;
}

/* ---------------- random day events ---------------- */
// spots on the room floor clear of the build slots
const EV_SPOTS = [[196, 540], [180, 690], [206, 380]];
function dayEventTick(dt) {
  const r = S.run;
  r.evClock += dt;
  if (r.evPlan && r.evClock >= r.evPlan.at && r.dayT > 4) { const k = r.evPlan.kind; r.evPlan = null; startDayEvent(k); }
  const ev = r.ev;
  if (!ev || ev.t == null) return;
  ev.t -= dt;
  if (ev.t > 0) return;
  if (ev.kind === 'pizza' || ev.kind === 'cat') { burst(ev.x, ev.y, '#e5dbff', 8, 120); toast(t('evGone'), '#e5dbff'); }
  r.ev = null;
}

export function startDayEvent(kind) {
  const r = S.run;
  if (!r || r.phase !== 'day') return;
  const spot = EV_SPOTS[Math.floor(rng() * EV_SPOTS.length)];
  if (kind === 'pizza' || kind === 'cat') {
    r.ev = { kind, t: DAY_EVENT.life, max: DAY_EVENT.life, x: spot[0], y: spot[1] };
    burst(spot[0], spot[1], '#fff3bf', 10, 160); SFX.coin();
  } else if (kind === 'rush') {
    r.ev = { kind, t: DAY_EVENT.rushTime, max: DAY_EVENT.rushTime };
    SFX.perfect();
  } else if (kind === 'handy') {
    for (const k of DEFENSES) {
      const d = r.defs[k], g = DEF_GEOM[k];
      d.hp = defenseMaxHp(k, d.lvl); d.broken = false;
      burst(HALL_L - 10, (g.y0 + g.y1) / 2, '#69db7c', 8, 160);
    }
    r.ev = { kind, t: 2.5, max: 2.5 };
    SFX.repair();
  } else if (kind === 'omen') {
    r.omen = true;
    r.ev = { kind, t: 2.5, max: 2.5 };
    SFX.night();
  } else return;
  toast(t('ev_' + kind), kind === 'omen' ? '#d0bfff' : '#8ce99a', 3);
  hap('tap');
}

/** Tap on the pizza box or the stray cat. */
export function pickEvent() {
  const r = S.run;
  const ev = r && r.ev;
  if (!ev || r.phase !== 'day' || (ev.kind !== 'pizza' && ev.kind !== 'cat')) return;
  r.ev = null;
  if (ev.kind === 'pizza') {
    const g = pizzaCoins(r.day);
    r.coins += g;
    floater(ev.x, ev.y - 60, '+' + g, '#ffd43b', 40);
    burst(ev.x, ev.y, '#ffd43b', 14, 220); SFX.coin();
  } else if (r.items.length < ITEM_MAX) {
    const pool = ITEM_TYPES.filter((k) => itemUnlocked(k, S.save.runs));
    const it = pool[Math.floor(rng() * pool.length)];
    r.items.push(it);
    toast(t('evCatGift', { item: t('i_' + it) }), '#8ce99a');
    burst(ev.x, ev.y, '#ffc078', 12, 200); SFX.coin();
  } else {
    r.coins += DAY_EVENT.catCoins;
    floater(ev.x, ev.y - 60, '+' + DAY_EVENT.catCoins, '#ffd43b', 40);
    burst(ev.x, ev.y, '#ffd43b', 12, 200); SFX.coin();
  }
  hap('success');
}

/* ---------------- random night events ---------------- */
function nightEventTick(dt) {
  const r = S.run;
  r.superT = Math.max(0, (r.superT || 0) - dt);
  if (r.globeFx) r.globeFx = Math.max(0, r.globeFx - dt);
  if (r.confettiFx) { r.confettiFx.t -= dt; if (r.confettiFx.t <= 0) r.confettiFx = null; }
  if (r.nevPlan && r.qTotal > 0 && (r.qTotal - r.queue.length) / r.qTotal >= r.nevPlan.at) {
    const k = r.nevPlan.kind; r.nevPlan = null; startNightEvent(k);
  }
  if (r.nev) { r.nev.t -= dt; if (r.nev.t <= 0) r.nev = null; }
}

export function startNightEvent(kind) {
  const r = S.run;
  if (!r || r.phase !== 'night') return;
  if (kind === 'ambush') {
    const n = ambushCount(r.day);
    for (let i = 0; i < n; i++) spawnSpirit('giggler', null, { dx: (i - (n - 1) / 2) * 50, dy: -i * 12 });
    r.nev = { kind, t: 2, max: 2 };
  } else if (kind === 'drain') {
    r.battery = Math.min(r.battery, NIGHT_EVENT.drainTo);
    r.nev = { kind, t: 2, max: 2 };
  } else {
    r.nev = { kind, t: NIGHT_EVENT.time, max: NIGHT_EVENT.time };
  }
  toast(t('nev_' + kind), '#ffa94d', 2.6);
  SFX.night(); hap('warning'); S.shake = Math.max(S.shake, 0.25);
}

/* ---------------- day actions ---------------- */
export function workTap() {
  const r = S.run;
  if (!r || r.phase !== 'day' || r.panel) return;
  if (!r.working) {
    r.working = true; r.ringP = 0; r.combo = 0;
    r.kid.tx = DESK_SPOT[0]; r.kid.ty = DESK_SPOT[1];
    SFX.tap();
    return;
  }
  if (!kidAtDesk()) return;
  const ringR = RING_MAX * (1 - r.ringP);
  const grade = workGrade(ringR, RING_TARGET);
  r.ringP = 0;
  if (grade === 'miss') { r.combo = 0; SFX.miss(); r.gradeFx = { g: 'miss', t: 0.7 }; return; }
  const gain = Math.round(workPay(grade, r.combo, CFG, supportVal('cat')) * (r.ev && r.ev.kind === 'rush' ? DAY_EVENT.rushMul : 1));
  r.combo += 1; r.workHits += 1;
  r.coins += gain;
  r.gradeFx = { g: grade, t: 0.7 };
  floater(DESK_SPOT[0] + 40, DESK_SPOT[1] - 90, '+' + gain, '#ffd43b');
  burst(360, 1085, '#ffd43b', grade === 'perfect' ? 12 : 5, 220);
  if (grade === 'perfect') { SFX.perfect(); hap({ intensity: 0.5, sharpness: 0.9 }); } else SFX.coin();
}

function kidAtDesk() { const k = S.run.kid; return Math.hypot(k.x - DESK_SPOT[0], k.y - DESK_SPOT[1]) < 4; }

export function openPanel(kind, i) {
  const r = S.run;
  if (!r || r.phase !== 'day') return;
  if (kind === 'turret' && !isTurretUnlocked(i)) { toast(t('locked', { n: TURRET_UNLOCK[i] }), '#e5dbff'); SFX.error(); return; }
  if (kind === 'support' && !isSupportUnlocked(i)) { toast(t('locked', { n: SUPPORT_UNLOCK[i] }), '#e5dbff'); SFX.error(); return; }
  if (kind === 'intern' && !isInternUnlocked(i)) { toast(t('internLocked', { n: INTERN_UNLOCK_RUNS[i], have: Math.min(S.save.runs, INTERN_UNLOCK_RUNS[i]) }), '#e5dbff'); SFX.error(); return; }
  r.panel = { kind, i };
  SFX.tap();
}
export function closePanel() { if (S.run) S.run.panel = null; }

export function buildTurret(i, type) {
  const r = S.run;
  if (r.turrets[i]) return;
  if (!turretTypeUnlocked(type, S.save.runs)) {
    toast(t('lockedRuns', { n: TURRET_RUN_UNLOCK[type], have: S.save.runs }), '#ff8787'); SFX.error(); return;
  }
  const free = r.freeBuild && i === 0;
  const cost = free ? 0 : CFG.turretBuildCost;
  if (!pay(cost)) return;
  r.freeBuild = false;
  r.turrets[i] = { type, lvl: 1, spent: CFG.turretBuildCost, cd: 0, kick: 0, beam: [] };
  r.panel = null;
  built(TURRET_POS[i]);
  cardsFor(type, 1);
}

export function upgradeTurret(i) {
  const tu = S.run.turrets[i];
  if (!tu || tu.lvl >= TURRET_MAX) return;
  const cost = turretUpgradeCost(tu.lvl);
  if (!pay(cost)) return;
  tu.lvl += 1; tu.spent += cost;
  built(TURRET_POS[i], tu.lvl === 5 || tu.lvl === 10);
  cardsFor(tu.type, tu.lvl);
}

export function sellTurret(i) {
  const tu = S.run.turrets[i];
  if (!tu) return;
  const refund = Math.floor(tu.spent * 0.5);
  S.run.coins += refund; S.run.turrets[i] = null; S.run.panel = null;
  floater(TURRET_POS[i][0], TURRET_POS[i][1] - 40, '+' + refund, '#ffd43b'); SFX.coin();
}

export function buildSupport(i, type) {
  const r = S.run;
  if (r.supports[i] || r.supports.some((x) => x && x.type === type)) return;
  if (!pay(CFG.supportBuildCost)) return;
  r.supports[i] = { type, lvl: 1, spent: CFG.supportBuildCost };
  r.panel = null;
  built(SUPPORT_POS[i]);
  cardsFor(type, 1);
}

export function upgradeSupport(i) {
  const sp = S.run.supports[i];
  if (!sp || sp.lvl >= SUPPORT_MAX) return;
  const cost = supportUpgradeCost(sp.lvl);
  if (!pay(cost)) return;
  sp.lvl += 1; sp.spent += cost;
  built(SUPPORT_POS[i], sp.lvl === SUPPORT_MAX);
  cardsFor(sp.type, sp.lvl);
}

export function sellSupport(i) {
  const sp = S.run.supports[i];
  if (!sp) return;
  const refund = Math.floor(sp.spent * 0.5);
  S.run.coins += refund; S.run.supports[i] = null; S.run.panel = null;
  floater(SUPPORT_POS[i][0], SUPPORT_POS[i][1] - 40, '+' + refund, '#ffd43b'); SFX.coin();
}

export function hireIntern(i) {
  const r = S.run;
  if (r.interns[i] || !isInternUnlocked(i)) return;
  if (!pay(INTERN_HIRE)) return;
  r.interns[i] = { lvl: 1, spent: INTERN_HIRE, acc: 0 };
  r.panel = null;
  built(INTERN_POS[i]);
}

export function upgradeIntern(i) {
  const it = S.run.interns[i];
  if (!it || it.lvl >= INTERN_MAX) return;
  const cost = internUpgradeCost(it.lvl);
  if (!pay(cost)) return;
  it.lvl += 1; it.spent += cost;
  built(INTERN_POS[i], it.lvl === INTERN_MAX);
}

export function upgradeDefense(k) {
  const d = S.run.defs[k];
  if (d.lvl >= DEFENSE_MAX) return;
  const cost = defenseUpgradeCost(d.lvl);
  if (!pay(cost)) return;
  const before = defenseMaxHp(k, d.lvl);
  d.lvl += 1;
  d.hp = Math.min(defenseMaxHp(k, d.lvl), d.hp + (defenseMaxHp(k, d.lvl) - before));
  const g = DEF_GEOM[k];
  built([HALL_L, (g.y0 + g.y1) / 2]);
}

export function repairDefenseCost(k) { const d = S.run.defs[k]; return repairCost(defenseMaxHp(k, d.lvl) - d.hp); }
export function repairAllCost() { return DEFENSES.reduce((s, k) => s + repairDefenseCost(k), 0); }

export function repairDefense(k) {
  const cost = repairDefenseCost(k);
  if (cost <= 0 || !pay(cost)) return;
  const d = S.run.defs[k]; d.hp = defenseMaxHp(k, d.lvl); d.broken = false;
  SFX.repair(); hap('tap');
  const g = DEF_GEOM[k]; burst(HALL_L, (g.y0 + g.y1) / 2, '#c8875a', 8);
}

export function repairAll() {
  const cost = repairAllCost();
  if (cost <= 0 || !pay(cost)) return;
  for (const k of DEFENSES) { const d = S.run.defs[k]; d.hp = defenseMaxHp(k, d.lvl); d.broken = false; }
  SFX.repair(); hap('tap');
}

export function buyItem(type) {
  const r = S.run;
  if (!itemUnlocked(type, S.save.runs)) { toast(t('lockedRuns', { n: ITEM_RUN_UNLOCK[type], have: S.save.runs }), '#ff8787'); SFX.error(); return; }
  if (r.items.length >= ITEM_MAX) { toast(t('bagFull'), '#ff8787'); SFX.error(); return; }
  if (!pay(ITEM_PRICE[type])) return;
  r.items.push(type); SFX.coin(); hap('tap');
}

/** Card name for toasts and the album, e.g. "Wisp · Gold". */
export function cardName(id) {
  const c = CARD_BY_ID[id];
  if (!c) return id;
  const key = (c.group === 'spirit' ? 'n_' : c.group === 'turret' ? 't_' : 's_') + c.subject;
  return t(key) + ' · ' + t('tier' + c.tier);
}

function cardsFor(type, lvl) {
  const got = noteLevel(S.save.col, type, lvl);
  if (!got.length) return;
  S.run.newCards.push(...got);
  for (const id of got) toast(t('cardNew', { name: cardName(id) }), '#ffd43b');
  SFX.coin();
  persist();
}

function built(pos, big) {
  SFX.build(); hap(big ? 'success' : 'tap');
  burst(pos[0], pos[1], '#ffd43b', big ? 22 : 12, 200);
  burst(pos[0], pos[1], '#fff', 8, 140);
}

/* ---------------- night actions ---------------- */
export function flashAt(x, y) {
  const r = S.run;
  if (!r || r.phase !== 'night') return false;
  let best = null, bd = 1e9;
  for (const s of r.spirits) {
    if (s.dead || s.glide > 0) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < s.r + 30 && d < bd) { bd = d; best = s; }
  }
  if (!best) return false;
  flashSpirit(best);
  return true;
}

export function flashNearest() {
  const r = S.run;
  if (!r || r.phase !== 'night') return;
  let best = null, bs = -1e9;
  for (const s of r.spirits) {
    if (s.dead || s.glide > 0) continue;
    const sc = (s.inside ? 10000 : 0) + (s.state === 'attack' ? 5000 : 0) + s.y - Math.abs(s.x - HALL_L) * 0.5;
    if (sc > bs) { bs = sc; best = s; }
  }
  if (best) flashSpirit(best);
}

function insideTaps(kind) {
  return kind === 'boss' ? BOSS.insideTaps : kind === 'bride' ? BRIDE.insideTaps : kind === 'rattler' ? 4 : 2;
}

function flashSpirit(s) {
  const r = S.run;
  if (s.inside) {
    s.taps += 1; s.hit = 0.15; SFX.flash(); hap('tap');
    burst(s.x, s.y, '#fff3bf', 5, 120);
    if (s.taps >= insideTaps(s.kind)) killSpirit(s);
    r.flashed += 1;
    return;
  }
  const sup = r.superT > 0;
  const cost = sup ? 0 : CFG.flash.cost;
  if (r.flashCd > 0 || r.battery < cost) { if (r.battery < cost) SFX.error(); return; }
  r.flashCd = CFG.flash.cooldown * (sup ? ITEM_FX.superlight.cdMul : 1);
  r.battery -= cost;
  r.flashed += 1;
  r.flashFx = { x: s.x, y: s.y, t: 0.18, sup };
  SFX.flash(); hap('tap');
  damage(s, CFG.flash.damage * (sup ? ITEM_FX.superlight.dmgMul : 1), 'flash');
}

export function useItem(idx, x, y) {
  const r = S.run;
  const type = r.items[idx];
  if (!type) return false;
  if (type === 'battery') { r.battery = 100; consume(idx); SFX.build(); return true; }
  if (type === 'nightlight') {
    r.courage = Math.min(CFG.courageMax, r.courage + ITEM_FX.nightlight.courage);
    for (const s of r.spirits) if (s.inside && !s.dead) s.stun = Math.max(s.stun, ITEM_FX.nightlight.stun);
    burst(BED_SPOT[0], BED_SPOT[1] - 40, '#fff3bf', 18, 200);
    floater(BED_SPOT[0] + 60, BED_SPOT[1] - 90, '+' + ITEM_FX.nightlight.courage, '#ff8fab', 36);
    consume(idx); SFX.perfect(); hap('success'); return true;
  }
  if (type === 'toolbox') {
    for (const k of DEFENSES) {
      const d = r.defs[k], g = DEF_GEOM[k];
      d.hp = defenseMaxHp(k, d.lvl); d.broken = false; d.shield = Math.max(d.shield, ITEM_FX.toolbox.shield);
      burst(HALL_L, (g.y0 + g.y1) / 2, '#69db7c', 12, 180);
    }
    consume(idx); SFX.repair(); hap('success'); return true;
  }
  if (type === 'globe') {
    for (const s of r.spirits) {
      if (s.dead || s.inside) continue;
      s.stun = Math.max(s.stun, isBossKind(s.kind) ? ITEM_FX.globe.bossFreeze : ITEM_FX.globe.freeze);
      if (s.song > 0) s.song = 0;
      s.frozen = s.stun;
    }
    r.globeFx = 0.6;
    consume(idx); SFX.chime(); hap('thud'); S.shake = 0.3; return true;
  }
  if (type === 'superlight') {
    r.superT = ITEM_FX.superlight.time; r.battery = 100;
    consume(idx); SFX.build(); hap('success'); return true;
  }
  if (type === 'confetti') {
    if (x < HALL_L - 20 || y < 110 || y > 990) return false;
    const fx = ITEM_FX.confetti, dmg = confettiDamage(r.day);
    for (const s of r.spirits.slice()) {
      if (s.dead || s.inside || s.glide > 0) continue;
      if (Math.hypot(s.x - x, s.y - y) > fx.radius + s.r) continue;
      if (s.armor) { s.armor = false; floater(s.x, s.y - s.r - 20, t('chainsBroken'), '#ffd43b', 24); }
      damage(s, dmg * (isBossKind(s.kind) ? fx.bossMul : 1));
    }
    r.confettiFx = { x, y, t: 0.5 };
    for (const col of ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2']) burst(x, y, col, 8, 260);
    consume(idx); SFX.thump(); hap('thud'); S.shake = 0.35; return true;
  }
  if (type === 'salt') {
    if (x < HALL_L || y < 110 || y > 990) return false;
    r.salt.push({ x, y, r: 95, t: 5 }); consume(idx); SFX.repair(); burst(x, y, '#fff', 14, 160); hap('thud');
    return true;
  }
  const k = DEFENSES.find((kk) => { const g = DEF_GEOM[kk]; return x >= ROOM_R - 40 && x <= HALL_L + 70 && y >= g.y0 - 24 && y <= g.y1 + 10; });
  if (!k) return false;
  const d = r.defs[k];
  if (type === 'charm') { d.shield = 5; }
  else if (type === 'plank') { d.hp = Math.min(defenseMaxHp(k, d.lvl), d.hp + 40); d.broken = false; }
  consume(idx); SFX.repair(); hap('tap');
  const g = DEF_GEOM[k]; burst(HALL_L, (g.y0 + g.y1) / 2, type === 'charm' ? '#ffe066' : '#c8875a', 12);
  return true;
}

function consume(idx) { S.run.items.splice(idx, 1); S.run.selItem = null; }

export function emergencyRepair(k) {
  const r = S.run;
  const d = r.defs[k];
  const max = defenseMaxHp(k, d.lvl);
  const tutFree = r.tut && r.tutN === 'repair';
  if (d.hp >= max || (d.repairCd > 0 && !tutFree)) return false;
  if (!tutFree && r.coins < CFG.emergencyRepair.cost) { toast(t('notEnough'), '#ff8787'); SFX.error(); return true; }
  if (!tutFree) r.coins -= CFG.emergencyRepair.cost;
  d.hp = Math.min(max, d.hp + CFG.emergencyRepair.hp); d.broken = false; d.repairCd = CFG.emergencyRepair.cooldown;
  SFX.repair(); hap('tap');
  const g = DEF_GEOM[k];
  floater(HALL_L + 50, g.y0 + 20, '+' + CFG.emergencyRepair.hp, '#69db7c', 26);
  return true;
}

/* ---------------- spirits ---------------- */
function spawnSpirit(kind, at, opt) {
  const r = S.run;
  const o = opt || {};
  const base = SPIRITS[kind];
  // Socklings arrive as a little group heading for the same spot
  if (kind === 'sock' && !o.one) {
    const target = pickTarget(rng, CFG.targetWeights);
    for (let i = 0; i < SOCK_GROUP; i++) spawnSpirit('sock', at, { one: true, target, dx: (i - 1) * 46, dy: -i * 26 });
    return;
  }
  const target = o.target || (kind === 'bat' ? 'window' : pickTarget(rng, CFG.targetWeights));
  const g = DEF_GEOM[target];
  const ty = (g.y0 + g.y1) / 2 + (rng() - 0.5) * (g.y1 - g.y0) * 0.5;
  const small = !!o.small;
  const hp = isBossKind(kind) ? bossHp(r.day, CFG, kind) : base.hp * hpMult(r.day, CFG) * (r.ftue && r.day === 1 ? 0.8 : 1) * (small ? 0.35 : 1);
  const s = {
    kind, target, ty, hp, maxHp: hp, r: small ? 18 : base.r, speed: base.speed * CFG.spiritSpeedMul * (r.ftue && r.day === 1 ? 0.75 : 1) * (small ? 1.4 : 1),
    dps: base.dps * (small ? 0.5 : 1), coins: Math.round((small ? 2 : base.coins) * (r.omen ? DAY_EVENT.omenCoins : 1)), x: 0, y: 0, state: 'approach', seed: rng(), hit: 0, slow: 0, slowNow: 0, stun: 0,
    ax: 450 + rng() * 150, reachedA: false, inside: false, taps: 0, hitSfx: 0, alpha: 0, dead: false, small,
  };
  if (at) { s.x = at[0] + (o.dx || 0) + (rng() - 0.5) * 40; s.y = at[1] + (o.dy || 0) + (rng() - 0.5) * 40; s.alpha = 1; }
  else if (kind === 'bat') { s.x = 740; s.y = 160 + rng() * 120; }
  else { s.x = Math.min(650, Math.max(420, 490 + rng() * 120 + (o.dx || 0))); s.y = SPAWN_Y + (o.dy || 0); }
  if (kind === 'boss') { s.bt = { summon: 4, ward: 5, smash: 2 }; s.ward = 0; }
  if (kind === 'boss') { toast(t('boss'), '#ff8787'); SFX.boss(); hap('thud'); S.shake = 0.5; }
  if (kind === 'bride') {
    s.bt = { glide: BRIDE.glideEvery, song: BRIDE.songFirst }; s.song = 0; s.glide = 0;
    toast(t('bride'), '#ff8787'); SFX.bride(); hap('thud'); S.shake = 0.5;
  }
  if ((kind === 'sock' || kind === 'blot') && !small && !(S.save.col.kills && S.save.col.kills[kind]) && !(r.seenNew || (r.seenNew = {}))[kind]) {
    r.seenNew[kind] = true; toast(t('newSpirit', { name: t('n_' + kind) }), '#ffd43b', 2.4);
  }
  if (kind === 'rattler') {
    s.armor = true;
    if (!r.eliteSeen) { r.eliteSeen = true; toast(t('eliteHint'), '#ffd43b'); hap('warning'); }
  }
  r.spirits.push(s);
}

function moveTo(s, x, y, v, dt) {
  const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy);
  const step = v * dt;
  if (d <= step) { s.x = x; s.y = y; return true; }
  s.x += dx / d * step; s.y += dy / d * step;
  return false;
}

function damage(s, dmg, src) {
  if (s.dead) return;
  if (s.ward > 0) {
    // the Warden's ward blocks turrets; the flashlight breaks through harder
    if (src !== 'flash') { s.wardPing = 0.2; return; }
    dmg *= BOSS.wardFlashMul;
  }
  if (src === 'flash') {
    if (s.armor) {
      // the flashlight snaps the elite's chains: turrets hit it fully from now on
      s.armor = false; SFX.chains(); hap('thud');
      burst(s.x, s.y, '#adb5bd', 12, 200); floater(s.x, s.y - s.r - 20, t('chainsBroken'), '#ffd43b', 26);
    }
    if (s.song > 0) {
      s.song = 0; s.stun = Math.max(s.stun, BRIDE.songBreakStun);
      toast(t('songBroken'), '#69db7c'); hap('success');
      burst(s.x, s.y, '#ffc9c9', 14, 200);
    }
  } else if (s.armor) dmg *= ELITE.armorCut;
  s.hp -= dmg * (1 + spiritBonus(S.save.col, s.kind)); s.hit = 0.1;
  if (s.hp <= 0) killSpirit(s);
}

function killSpirit(s) {
  if (s.dead) return;
  const r = S.run;
  s.dead = true;
  r.coins += s.coins; r.earned += s.coins; r.banished += 1; r.banishedNight += 1;
  const got = addKill(S.save.col, s.kind);
  if (got.length) r.newCards.push(...got);
  const big = isBossKind(s.kind);
  floater(s.x, s.y - s.r, '+' + s.coins, '#ffd43b', big ? 44 : 26);
  burst(s.x, s.y, s.kind === 'bride' ? '#ffc9c9' : '#e3fafc', big ? 30 : 10, 180);
  burst(s.x, s.y, '#ffd43b', 4, 120);
  SFX.poof();
  if (big) {
    hap('success'); S.shake = 0.4;
    for (let i = 0; i < 3; i++) spawnSpirit('wisp', [s.inside ? HALL_L + 60 : s.x, s.y]);
  }
  if (s.kind === 'blot' && !s.small) {
    // the blot splashes into smaller blots
    for (let i = 0; i < BLOT_SPLIT; i++) spawnSpirit('blot', [s.inside ? HALL_L + 60 : s.x, s.y], { small: true, target: s.target, dx: (i - 0.5) * 50 });
    burst(s.x, s.y, '#4263eb', 8, 160);
  }
}

function updateSpirits(dt) {
  const r = S.run;
  const fridge = supportVal('fridge');
  const drain = CFG.courageDrainPerSpirit;
  for (const s of r.spirits) {
    if (s.dead) continue;
    s.hit = Math.max(0, s.hit - dt);
    s.stun = Math.max(0, s.stun - dt);
    s.alpha = Math.min(1, s.alpha + dt * 2.5);
    // slow from salt zones
    for (const z of r.salt) if (!s.inside && Math.hypot(s.x - z.x, s.y - z.y) < z.r) s.slowNow = Math.max(s.slowNow, 0.5);
    s.slow = s.slowNow; s.slowNow = 0;
    const v = s.stun > 0 ? 0 : s.speed * (1 - s.slow) * (r.nev && r.nev.kind === 'wind' && !s.inside ? NIGHT_EVENT.windSpeed : 1);
    if (s.kind === 'boss') bossTick(s, r.defs[s.target], DEF_GEOM[s.target], fridge, dt);
    else if (s.kind === 'bride') { brideTick(s, dt); if (s.glide > 0) continue; }
    const d = r.defs[s.target];
    const g = DEF_GEOM[s.target];
    if (s.state === 'approach') {
      const bx = HALL_L + 34 + s.r * 0.6;
      if (!s.reachedA && s.kind !== 'bat' && s.y < s.ty - 70) { if (moveTo(s, s.ax, s.ty - 70, v, dt)) s.reachedA = true; }
      else if (moveTo(s, bx, s.ty, v, dt)) s.state = 'attack';
    } else if (s.state === 'attack') {
      if (d.broken) { s.state = 'enter'; continue; }
      if (s.stun > 0) continue;
      if (d.shield <= 0) {
        d.hp -= s.dps * (1 - fridge) * dt;
        s.hitSfx -= dt;
        if (s.hitSfx <= 0) { s.hitSfx = 0.7 + rng() * 0.3; d.flash = 0.4; SFX.hitDoor(); }
      }
      if (d.hp <= 0 && !d.broken) {
        d.hp = 0; d.broken = true;
        SFX.breach(); hap('thud'); S.shake = 0.35;
        toast(t('breach'), '#ff8787');
        burst(HALL_L, (g.y0 + g.y1) / 2, '#8d5a39', 16, 220);
      }
    } else if (s.state === 'enter') {
      if (moveTo(s, ROOM_R - 40, s.ty, v || 0, dt)) {
        s.state = 'inside'; s.inside = true;
        const st = supportVal('circle');
        if (st > 0) s.stun = st;
        s.bx = BED_SPOT[0] + (rng() - 0.5) * 120; s.by = BED_SPOT[1] - 60 + (rng() - 0.5) * 60;
      }
    } else if (s.state === 'inside') {
      const there = moveTo(s, s.bx, s.by, v * 0.9, dt);
      // a boss's dread starts the moment it is inside; other spirits scare once they reach the bed
      if (s.stun <= 0 && (there || isBossKind(s.kind))) r.courage -= drain * dt * (s.kind === 'boss' ? BOSS.insideDrainMul : s.kind === 'bride' ? BRIDE.insideDrainMul : 1);
    }
  }
  r.spirits = r.spirits.filter((s) => !s.dead);
}

function bossTick(s, d, g, fridge, dt) {
  const r = S.run, b = s.bt;
  s.wardPing = Math.max(0, (s.wardPing || 0) - dt);
  if (s.ward > 0) s.ward = Math.max(0, s.ward - dt);
  if (s.inside || s.state === 'enter') return;
  b.summon -= dt;
  if (b.summon <= 0) {
    b.summon = BOSS.summonEvery;
    for (let i = 0; i < BOSS.summonCount; i++) spawnSpirit('wisp', [s.x - 30 + i * 60, s.y + 30]);
    burst(s.x, s.y, '#b197fc', 10, 160); SFX.boss();
  }
  b.ward -= dt;
  if (b.ward <= 0) {
    b.ward = BOSS.wardEvery;
    s.ward = BOSS.wardTime;
    toast(t('bossWard'), '#d0bfff'); hap('warning');
  }
  if (s.state === 'attack' && s.stun <= 0 && d.shield <= 0 && !d.broken) {
    b.smash -= dt;
    if (b.smash <= 0) {
      b.smash = BOSS.smashEvery;
      d.hp -= BOSS.smash * (1 - fridge); d.flash = 0.6;
      S.shake = Math.max(S.shake, 0.3); SFX.hitDoor(); hap('thud');
      burst(HALL_L, (g.y0 + g.y1) / 2, '#8d5a39', 10, 200);
    }
  }
}

function brideTick(s, dt) {
  const b = s.bt;
  if (s.inside || s.state === 'enter') { s.song = 0; s.glide = 0; s.alpha = 1; return; }
  if (s.glide > 0) {
    // fades out, reappears in front of another defense, fades back in
    s.glide -= dt;
    const k = Math.max(0, s.glide) / BRIDE.glideTime;
    s.alpha = Math.abs(k * 2 - 1);
    if (!s.glided && k < 0.5) {
      s.glided = true;
      const opts = DEFENSES.filter((x) => x !== s.target && !S.run.defs[x].broken);
      const nt = opts.length ? opts[Math.floor(rng() * opts.length)] : s.target;
      const g = DEF_GEOM[nt];
      s.target = nt; s.ty = (g.y0 + g.y1) / 2; s.y = s.ty; s.x = HALL_L + 34 + s.r * 0.6 + 40;
      s.state = 'approach'; s.reachedA = true;
      burst(s.x, s.y, '#ffc9c9', 10, 140);
    }
    if (s.glide <= 0) { s.glide = 0; s.alpha = 1; }
    return;
  }
  if (s.song > 0) s.song = Math.max(0, s.song - dt);
  if (s.stun > 0) return;
  b.song -= dt;
  if (b.song <= 0 && s.song <= 0) {
    b.song = BRIDE.songEvery; s.song = BRIDE.songTime;
    toast(t('brideSong'), '#ffc9c9'); SFX.song(); hap('warning');
  }
  if (s.reachedA && s.song <= 0) {
    b.glide -= dt;
    if (b.glide <= 0) { b.glide = BRIDE.glideEvery; s.glide = BRIDE.glideTime; s.glided = false; SFX.glide(); }
  }
}

/* ---------------- turrets ---------------- */
function spiritsInRange(x, y, range) {
  const out = [];
  for (const s of S.run.spirits) if (!s.dead && !s.inside && s.state !== 'enter' && !(s.glide > 0) && Math.hypot(s.x - x, s.y - y) <= range + s.r * 0.5) out.push(s);
  return out;
}
function priority(s) { return (s.state === 'attack' ? 2000 : 0) + s.y; }

function updateTurrets(dt) {
  const r = S.run;
  const singing = r.spirits.some((s) => !s.dead && s.song > 0);
  const dark = r.nev && r.nev.kind === 'blackout';
  const fireMul = (1 + supportVal('radio')) * (singing ? BRIDE.songSlow : 1) * (dark ? NIGHT_EVENT.blackoutFire : 1);
  r.turrets.forEach((tu, i) => {
    if (!tu) return;
    const [x, y] = TURRET_POS[i];
    tu.kick = Math.max(0, tu.kick - dt * 4);
    const st = turretStats(tu.type, tu.lvl, CFG, fireMul);
    const bm = 1 + buildBonus(S.save.col, tu.type);
    if (st.damage) st.damage *= bm;
    if (st.dps) st.dps *= bm;
    if (tu.type === 'torch') {
      const list = spiritsInRange(x, y - 28, st.range).sort((a, b) => priority(b) - priority(a)).slice(0, st.beams);
      tu.beam = list;
      for (const s of list) { s.slowNow = Math.max(s.slowNow, st.slow); damage(s, st.dps * dt); }
      return;
    }
    tu.cd -= dt;
    if (tu.cd > 0) return;
    const list = spiritsInRange(x, y, st.range);
    if (!list.length) { tu.cd = 0.1; return; }
    tu.cd = st.period; tu.kick = 1;
    if (tu.type === 'fairy') {
      // chain lightning: strongest-priority target first, then hop to the nearest unhit spirit
      list.sort((a, b) => priority(b) - priority(a));
      let cur = list[0], dmg = st.damage, px = x, py = y - 40;
      const pts = [[px, py]], hitSet = [];
      for (let k = 0; k <= st.chains && cur; k++) {
        damage(cur, dmg); hitSet.push(cur); pts.push([cur.x, cur.y]);
        burst(cur.x, cur.y, '#ffd8a8', 2, 90);
        dmg *= st.falloff;
        let best = null, bd = st.hop;
        for (const s of r.spirits) {
          if (s.dead || s.inside || s.state === 'enter' || s.glide > 0 || hitSet.includes(s)) continue;
          const dd = Math.hypot(s.x - cur.x, s.y - cur.y);
          if (dd < bd) { bd = dd; best = s; }
        }
        cur = best;
      }
      r.zaps.push({ pts, t: 0.22, seed: Math.random() * 100 });
      SFX.zap();
    } else if (tu.type === 'pillow') {
      // aim where the target will be when the pillow lands
      list.sort((a, b) => priority(b) - priority(a));
      const tg = list[0];
      const tx = tg.x, ty = tg.y + (tg.state === 'approach' && tg.stun <= 0 ? tg.speed * 0.25 : 0);
      r.pillows.push({ sx: x, sy: y - 40, tx, ty, x, y: y - 40, t: 0, dur: 0.75, dmg: st.damage, splash: st.splash, stun: st.stun });
      SFX.lob();
    } else if (tu.type === 'lantern') {
      list.sort((a, b) => priority(b) - priority(a));
      r.projectiles.push({ x, y: y - 30, tgt: list[0], dmg: st.damage, pierce: st.pierce, hitSet: [] });
      SFX.shoot();
    } else {
      r.pulses.push({ x, y, r: 0, max: st.range, t: 0.45 });
      SFX.chime();
      for (const s of list) {
        damage(s, st.damage);
        if (st.stun) s.stun = Math.max(s.stun, st.stun);
        if (s.state === 'attack') { s.x = Math.min(680, s.x + st.knock); s.state = 'approach'; }
        else s.y = Math.max(SPAWN_Y, s.y - st.knock);
      }
    }
  });
  // projectiles
  for (const p of r.projectiles) {
    if (!p.tgt || p.tgt.dead) {
      const near = spiritsInRange(p.x, p.y, 220).filter((s) => !p.hitSet.includes(s));
      p.tgt = near[0] || null;
      if (!p.tgt) { p.done = true; continue; }
    }
    const dx = p.tgt.x - p.x, dy = p.tgt.y - p.y, d = Math.hypot(dx, dy), step = 640 * dt;
    if (d <= step + p.tgt.r * 0.5) {
      damage(p.tgt, p.dmg); p.hitSet.push(p.tgt); burst(p.tgt.x, p.tgt.y, '#fff9db', 3, 100);
      p.pierce -= 1;
      if (p.pierce <= 0) p.done = true; else { p.x = p.tgt.x; p.y = p.tgt.y; p.tgt = null; }
    } else { p.x += dx / d * step; p.y += dy / d * step; }
  }
  r.projectiles = r.projectiles.filter((p) => !p.done);
  // pillows: arc to a fixed point, then splash
  for (const pl of r.pillows) {
    pl.t += dt;
    const k = Math.min(1, pl.t / pl.dur);
    pl.x = pl.sx + (pl.tx - pl.sx) * k;
    pl.y = pl.sy + (pl.ty - pl.sy) * k - Math.sin(k * Math.PI) * 140;
    if (pl.land != null) { pl.land -= dt; if (pl.land <= 0) pl.done = true; continue; }
    if (k >= 1) {
      pl.land = 0.35;
      for (const s of r.spirits) {
        if (s.dead || s.inside || s.state === 'enter' || s.glide > 0) continue;
        if (Math.hypot(s.x - pl.tx, s.y - pl.ty) <= pl.splash + s.r * 0.5) {
          damage(s, pl.dmg);
          if (!isBossKind(s.kind)) s.stun = Math.max(s.stun, pl.stun);
        }
      }
      burst(pl.tx, pl.ty, '#fff', 8, 160);
      SFX.thump(); hap('thud');
    }
  }
  r.pillows = r.pillows.filter((p) => !p.done);
  for (const z of r.zaps) z.t -= dt;
  r.zaps = r.zaps.filter((z) => z.t > 0);
  for (const pu of r.pulses) { pu.t -= dt; pu.r = pu.max * (1 - pu.t / 0.45); }
  r.pulses = r.pulses.filter((p) => p.t > 0);
}

/* ---------------- main update ---------------- */
/** Current tutorial step, or null. Day steps follow the run state, night steps are scripted. */
export function tutStep() {
  const r = S.run;
  if (!r || !r.tut) return null;
  if (r.phase === 'day') {
    if (r.turrets.some(Boolean)) return 'night';
    if (r.coins < CFG.turretBuildCost) return r.working ? 'ring' : 'work';
    if (r.panel && r.panel.kind === 'turret' && r.panel.i === 0) return 'build';
    return 'turret';
  }
  if (r.phase === 'night') return r.tutN;
  return null;
}

/** The spirit the tutorial points at: the most urgent one that is fully visible. */
export function tutSpirit() {
  const r = S.run;
  let best = null;
  for (const s of r.spirits) if (!s.dead && !s.inside && s.alpha > 0.8 && (!best || priority(s) > priority(best))) best = s;
  return best;
}

export function skipTutorial() { if (S.run) { S.run.tut = false; S.run.tutN = null; } }

function tutTick(dt) {
  const r = S.run;
  if (r.phase === 'day') {
    if (r.panel && r.coins < CFG.turretBuildCost) r.panel = null;
    return 1;
  }
  if (r.phase !== 'night') return 1;
  if (r.tutN === 'wait') {
    if (tutSpirit() && tutSpirit().y > 230) r.tutN = 'flash';
  } else if (r.tutN === 'flash') {
    if (r.flashed >= 2 || (!r.queue.length && !r.spirits.length)) { r.tutN = 'crack'; r.tutT = 0.8; }
    return 0.3;
  } else if (r.tutN === 'crack') {
    r.tutT -= dt;
    if (r.tutT <= 0) {
      const d = r.defs.window, g = DEF_GEOM.window;
      d.hp = Math.min(d.hp, defenseMaxHp('window', d.lvl) * 0.5); d.flash = 0.6;
      S.shake = 0.35; SFX.hitDoor(); hap('thud');
      burst(HALL_L, (g.y0 + g.y1) / 2, '#8d5a39', 14, 200);
      r.tutN = 'repair';
    }
  } else if (r.tutN === 'repair') {
    const d = r.defs.window;
    if (d.hp >= defenseMaxHp('window', d.lvl) * 0.8) {
      r.tut = false; r.tutN = null;
      toast(t('tutGo'), '#ffd43b'); hap('success');
      return 1;
    }
    return 0.3;
  }
  return 1;
}

export function updateRun(dt) {
  const r = S.run;
  if (!r) return;
  if (r.tut) dt *= tutTick(dt);
  // kid movement
  const k = r.kid;
  const moving = !moveToKid(k, dt);
  if (r.phase === 'over') k.pose = 'hide';
  else if (r.phase === 'night' && r.spirits.some((s) => s.inside)) { k.pose = 'scared'; k.tx = BED_SPOT[0] + 60; k.ty = BED_SPOT[1] - 110; }
  else if (moving) k.pose = 'walk';
  else if (r.working && kidAtDesk()) k.pose = 'work';
  else k.pose = r.phase === 'night' ? 'scared' : 'idle';

  // day/night blend
  const wantNight = r.phase === 'night' ? 1 : r.phase === 'sunrise' ? 0 : r.phase === 'day' ? 0 : r.nightK;
  r.nightK += Math.sign(wantNight - r.nightK) * Math.min(Math.abs(wantNight - r.nightK), dt * (r.phase === 'sunrise' ? 0.6 : 1.5));
  if (r.gradeFx) { r.gradeFx.t -= dt; if (r.gradeFx.t <= 0) r.gradeFx = null; }

  if (r.phase === 'day') {
    if (!r.panel) {
      if (!r.tut) r.dayT -= dt; // the clock waits while the tutorial is guiding
      r.interns.forEach((it, i) => {
        if (!it) return;
        it.acc += internRate(it.lvl) * dt;
        if (it.acc >= 3) {
          const g = Math.floor(it.acc); it.acc -= g; r.coins += g;
          floater(INTERN_POS[i][0], INTERN_POS[i][1] - 74, '+' + g, '#ffd43b', 24);
        }
      });
      if (!r.tut) dayEventTick(dt);
      if (r.working && kidAtDesk()) {
        r.ringP += dt / CFG.workBeat;
        if (r.ringP >= 1) { r.ringP = 0; r.combo = 0; }
      }
      if (r.dayT <= 0) { r.dayT = 0; startNight(false); }
    }
  } else if (r.phase === 'night') {
    r.spawnT -= dt;
    if (r.spawnT <= 0 && r.queue.length) { spawnSpirit(r.queue.shift()); r.spawnT = spawnInterval(r.day); }
    nightEventTick(dt);
    r.flashCd = Math.max(0, r.flashCd - dt);
    r.battery = Math.min(100, r.battery + CFG.flash.recharge * dt);
    if (r.flashFx) { r.flashFx.t -= dt; if (r.flashFx.t <= 0) r.flashFx = null; }
    updateSpirits(dt);
    updateTurrets(dt);
    for (const z of r.salt) z.t -= dt;
    r.salt = r.salt.filter((z) => z.t > 0);
    const lamp = supportVal('lamp');
    for (const kk of DEFENSES) {
      const d = r.defs[kk];
      d.flash = Math.max(0, d.flash - dt); d.shield = Math.max(0, d.shield - dt); d.repairCd = Math.max(0, d.repairCd - dt);
      if (lamp && !d.broken) d.hp = Math.min(defenseMaxHp(kk, d.lvl), d.hp + lamp * dt);
    }
    if (r.courage <= 0) { r.courage = 0; gameOver(); return; }
    if (!r.queue.length && !r.spirits.length && !r.tut) { r.flashFx = null; r.nev = null; r.nevPlan = null; r.superT = 0; r.phase = 'sunrise'; r.sunriseT = 2; r.projectiles.length = 0; r.pulses.length = 0; r.zaps.length = 0; r.pillows.length = 0; }
  } else if (r.phase === 'sunrise') {
    r.sunriseT -= dt;
    if (r.sunriseT <= 0) endNight();
  }
}

function moveToKid(k, dt) {
  const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy);
  if (Math.abs(dx) > 1) k.face = Math.sign(dx);
  if (d < 1) { k.x = k.tx; k.y = k.ty; return true; }
  const step = 430 * dt;
  if (d <= step) { k.x = k.tx; k.y = k.ty; return true; }
  k.x += dx / d * step; k.y += dy / d * step;
  return false;
}

export function remainingSpirits() { const r = S.run; return r ? r.queue.length + r.spirits.length : 0; }
