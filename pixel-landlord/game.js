// Pixel Landlord: Rent Day Rush. One floor seen from above (2x2 rooms, corridor, entrance),
// tenants waiting outside, drag them into rooms, collect rent coins, unlock rooms.
// Stage 2: tap a room to zoom in and furnish it (4 slots, furniture shop, sell back).
// Stage 3: tenants complain (repairs, rent too high, missing wish); ignored complaints cost hearts,
// at 0 hearts the tenant moves out. Hearts scale rent coins.
// Stage 4: Rent Day. A week clock in the HUD; on Rent Day every tenant drops full rent as a pile of coins,
// swipe/tap them in an 8 s rush (combo, tips from 5-heart tenants), then a results card.
// Stage 5: neighbours (liked neighbours give a heart on Rent Day, disliked ones make noise), rooms with
// 6 slots drawn back to front, 15 furniture items of different sizes, a favourite item per tenant type,
// and a shop sorted into tag tabs.
import { PARAMS, readConfig } from "./src/config.js";
import { DEFAULT_STRINGS, LANGS, LANG_NAMES, deviceLanguage, makeT } from "./src/i18n.js";
import {
  startingRooms, makeRng, roomRent, roomUnlockCost, matchRoom, makeTenant, firstTenant, arrivalStep,
  roomCoinStep, collectCoin, moveIn, unlockRoom, roomTags, budgetBonus, placeFurniture, sellFurniture,
  furnitureById, FURNITURE, SLOTS, moodStep, fixComplaint, rentLimit, REPAIRS,
  rentDayStep, rentDayCoins, comboAfter, rushResult,
  WISHES, itemsWithTag, favoriteOf, tenantType, neighbourRooms, neighbourMood, neighbourHearts, relation,
  TENANT_TYPES, buildingScore, starsFor, starProgress, floorCost, buildFloor, floorsOf, MAX_FLOORS,
  eventStep, pickEvent, eventDuration, eventHeartLoss, parcelCoins, birthdayGift
} from "./src/logic.js";
import { QUALITY, probeQuality, adaptQuality, nextQualitySetting, validSetting, pushCapped, canFlash, medianFrame } from "./src/quality.js";
import { makeMusic } from "./src/music.js";
import { serializeGame, restoreGame, awayCoins, streakAfter, streakReward, specialGuest, buildingValue, dayKey, STREAK_REWARDS } from "./src/progress.js";
import {
  PALETTE as C, ROOM_W, ROOM_H, BACK_WALL, TENANT_W, TENANT_H, FURN_SIZE, FURN_MAX_W, FURN_MAX_H, makeCanvas, buildSprites,
  drawDigits, digitsWidth, drawLogoText, logoWidth
} from "./src/sprites.js";

// World buffer 180x320 pixels, scaled x4 onto the 720x1280 canvas.
const W = 180;
const H = 320;
const SCALE = 4;
const CW = 720;
const CH = 1280;

// Layout (buffer pixels).
const ROOMS_PER_FLOOR = 4;
const SLOT_X = [3, 101];
const SLOT_Y = [28, 111];
const CORRIDOR = { x: 81, y: 28, w: 18, h: 163 };
const BUILDING_BOTTOM = 195;
const QUEUE_FEET_Y = 236;
const QUEUE_X = [40, 90, 140];
const PANEL_TOP = 1012; // canvas pixels: bottom UI panel

// Zoomed room view (canvas pixels).
const ZOOM_S = 9;
const ZX = (CW - ROOM_W * ZOOM_S) / 2;
const ZY = 172;
const ZOOM_BOTTOM = ZY + ROOM_H * ZOOM_S;
const INFO = { x: 12, y: 904, w: CW - 24, h: 100 };

// Furniture slots inside a room (room-local pixels): the bottom centre where an item stands.
// Three against the back wall, three along the front; tenants walk in the aisle between (y 42-56).
const FSLOTS = [
  { x: 13, y: 37 }, { x: 38, y: 37 }, { x: 63, y: 37 },
  { x: 13, y: 77 }, { x: 38, y: 77 }, { x: 63, y: 77 }
];
const ITEM_KEYS = {
  plant: "itPlant", bed: "itBed", bookshelf: "itBookshelf", tv: "itTv", pethouse: "itPet", kitchen: "itKitchen",
  piano: "itPiano", lamp: "itLamp", armchair: "itArmchair", monstera: "itMonstera", desk: "itDesk",
  fridge: "itFridge", guitar: "itGuitar", aquarium: "itAquarium", arcade: "itArcade", easel: "itEasel"
};
// Shop in the bottom panel (canvas pixels): a row of tag tabs, then up to 3 item cards of that tag.
const SHOP_TABS = WISHES;
const TAB_W = 88;
const TAB_H = 60;
function shopTabRect(k) {
  return { x: 28 + k * (TAB_W + 8), y: PANEL_TOP + 20, w: TAB_W, h: TAB_H };
}
const CARD_W = 216;
const CARD_H = 162;
function cardRect(k) {
  return { x: 24 + k * (CARD_W + 12), y: PANEL_TOP + 92, w: CARD_W, h: CARD_H };
}
// Tap area of a furniture slot in the zoom view: the largest item's box around its anchor.
function slotRect(s) {
  const f = FSLOTS[s];
  return { x: ZX + (f.x - FURN_MAX_W / 2) * ZOOM_S, y: ZY + (f.y - FURN_MAX_H) * ZOOM_S, w: FURN_MAX_W * ZOOM_S, h: FURN_MAX_H * ZOOM_S };
}

let instance = null;

function run(mode) {
  if (instance) instance.destroy();
  instance = createGame(mode === "edit" ? "edit" : "play");
}

function createGame(mode) {
  const isEdit = mode === "edit";
  const lib = window.lib || {};
  const cleanup = [];
  let destroyed = false;
  let frameId = 0;

  const canvas = document.getElementById("c");
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const world = makeCanvas(W, H);
  const wctx = world.ctx;

  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    cleanup.push(() => target.removeEventListener(type, fn, opts));
  };

  // ---- config, language ----
  if (!window.gameConfig || typeof window.gameConfig !== "object") window.gameConfig = {};
  let cfg = readConfig(window.gameConfig);
  let configTimer = 0;
  let lang = deviceLanguage();
  const strings = () => {
    const custom = window.gameConfig.strings || {};
    const merged = {};
    for (const code of LANGS) merged[code] = { ...DEFAULT_STRINGS[code], ...(custom[code] || {}) };
    return merged;
  };
  let t = makeT(strings(), lang);

  showParameters();

  // ---- state ----
  const rng = makeRng((Date.now() & 0xffff) + 7);
  const state = {
    screen: isEdit ? "play" : "loading",
    loadProgress: 0,
    coins: 0,
    rooms: startingRooms(),
    floor: 0,
    zoom: -1,
    zoomedOnce: false,
    slot: -1, // selected furniture slot in the zoom view
    shopTag: "cozy", // shop tab shown in the zoom view
    neighbourTip: false,
    shopShake: null,
    slotFx: null,
    heartFlash: [],
    week: { timer: 0, warned: false },
    rentDays: 0,
    bestRentDay: 0,
    rush: null, // { time, banner, coins: [{ room, sx, sy, x, y, t, value, tip }], total, collected, combo, bestCombo, lastCollect }
    results: null,
    swipe: null,
    leavers: [],
    ftueTimer: 0,
    queue: [],
    arrival: { waiting: 0, timer: 0 },
    nextId: 1,
    time: 0,
    drag: null,
    hoverRoom: -1,
    floats: [],
    puffs: [],
    toast: null,
    ftue: "drag", // drag -> coin -> shop (zoom, pick a slot, buy) -> fixwait -> fix (tap a complaint) -> done
    coinShake: 0,
    stars: 1, // best building rating reached (1-5)
    score: 0,
    starUp: null, // { stars, age, types } while the rating-up card is shown
    album: {}, // tenant types that have moved in at least once
    albumOpen: false,
    albumNew: false,
    floorSwitchAt: -9,
    event: null, // { kind, room, floor, time, total, x, y, tx, ty, dir } for the running random event
    eventClock: { timer: 0, next: 0 },
    boom: 0, // seconds left of a "trending" boom
    settings: null, // null | "main" | "lang": the settings panel
    muted: false,
    tipIndex: 0,
    bestValue: 0, // best building value sent to the leaderboard
    returning: false, // a saved building was restored at boot
    cards: [], // reward cards shown one by one: { kind: "away" | "daily", coins, secs, count, age }
    dailyPending: false, // new players get the daily card once the tutorial is over
    guestDone: true, // today's special guest has been sent (or already moved in)
    guestTimer: 0,
    lb: null, // { value, rank } from the last Rent Day
    board: null, // leaderboard panel: { status: "loading" | "ok" | "off", entries, rank, age }
    musicOn: true,
    flyers: [], // coins flying to the HUD counter: { sx, sy, t, dur, frame }
    squash: null, // { i, t, k }: a tapped room squashes and springs back
    press: null, // last pointer press { x, y, t } (canvas pixels): pressed buttons shrink briefly
    flash: null // { color, a, life, max }: screen-safe flash (limited to 3 per second)
  };
  // ---- graphics quality (stage 9) ----
  let qualitySetting = "auto"; // auto | low | mid | high, saved with the progress
  let qualityLevel = "mid"; // level in use
  const Q = () => QUALITY[qualityLevel];
  const probe = { samples: [], done: false };
  const perfWindow = { frames: 0, time: 0 };
  let lastFlashAt = -9;
  function applyQuality() {
    const scale = Q().scale;
    const w = Math.round(CW * scale);
    const h = Math.round(CH * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    while (state.puffs.length > Q().particles) state.puffs.shift();
  }
  function setQualityLevel(level) {
    if (!QUALITY[level] || level === qualityLevel) return;
    qualityLevel = level;
    applyQuality();
  }
  // Frame-time probe on the menu (Auto only), then a 5 s FPS window during play that can step down.
  function sampleFrame(ms) {
    if (qualitySetting !== "auto" || state.screen === "loading" || document.hidden) return;
    if (!probe.done) {
      probe.samples.push(ms);
      if (probe.samples.length >= 45) {
        probe.done = true;
        const nav = window.navigator || {};
        setQualityLevel(probeQuality(medianFrame(probe.samples), { cores: nav.hardwareConcurrency, memory: nav.deviceMemory }));
      }
      return;
    }
    if (state.screen !== "play" || ms > 500) return;
    perfWindow.frames += 1;
    perfWindow.time += ms / 1000;
    if (perfWindow.time >= 5) {
      setQualityLevel(adaptQuality(qualityLevel, perfWindow.frames / perfWindow.time));
      perfWindow.frames = 0;
      perfWindow.time = 0;
    }
  }
  function cycleQuality() {
    qualitySetting = nextQualitySetting(qualitySetting);
    if (qualitySetting === "auto") {
      probe.samples = [];
      probe.done = false;
    } else {
      probe.done = true;
      setQualityLevel(qualitySetting);
    }
    persist({ quality: qualitySetting });
    sfx.pick();
    haptic("tap");
  }
  // Settings and progress saved with lib.saveUserGameState (merged, so stage 8 can add more keys).
  let saved = {};
  function persist(patch) {
    Object.assign(saved, patch);
    try {
      if (typeof lib.saveUserGameState === "function") {
        const result = lib.saveUserGameState({ ...saved });
        if (result && typeof result.catch === "function") result.catch(() => {});
      }
    } catch (error) { /* saving is best effort */ }
  }
  let restored = null; // snapshot restored at boot (null for a new player)
  let saveTimer = 0;
  let hiddenAt = 0;
  const today = () => dayKey(new Date());
  const floorCount = () => floorsOf(state.rooms);
  // Floors the player can look at: every built floor, plus the next one as a building site.
  const viewFloors = () => Math.min(MAX_FLOORS, floorCount() + (state.ftue === "done" ? 1 : 0));
  const roomCanvases = [];
  const roomCanvas = (i) => roomCanvases[i] || (roomCanvases[i] = makeCanvas(ROOM_W, ROOM_H));
  let silhouettes = {};
  let backdrop = null; // cached static building / street layer
  let miniCoin = null; // 6x6 coin for small price plates
  let sprites = null;
  let logo = null;

  // ---- helpers ----
  function haptic(effect) {
    try {
      if (lib.haptics && typeof lib.haptics.play === "function") lib.haptics.play(effect);
    } catch (error) { /* optional */ }
  }

  let audio = null;
  let music = null;
  // The audio context starts on the first tap or key (browsers block sound before a user gesture).
  function ensureAudio() {
    try {
      if (!audio) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audio = new Ctx();
        music = makeMusic(audio, audio.destination);
      }
      if (audio.state === "suspended" && !document.hidden) audio.resume().catch(() => {});
    } catch (error) { return null; }
    return audio;
  }
  const wantMusic = () => !isEdit && !state.muted && state.musicOn && state.screen !== "loading" && !document.hidden;
  function updateMusic() {
    if (!music) return;
    try {
      music.play(wantMusic());
      music.setFast(!!state.rush);
      music.tick();
    } catch (error) { /* music is optional */ }
  }
  function toggleMusic() {
    state.musicOn = !state.musicOn;
    persist({ music: state.musicOn });
    ensureAudio();
    sfx.pick();
    haptic("tap");
  }
  function blip(freq, dur = 0.08, type = "square", vol = 0.05) {
    if (state.muted) return;
    try {
      if (!ensureAudio()) return;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audio.currentTime);
      gain.gain.setValueAtTime(vol, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + dur + 0.02);
    } catch (error) { /* audio is optional */ }
  }
  const later = (ms, fn) => setTimeout(() => { if (!destroyed) fn(); }, ms);
  const sfx = {
    pick: () => blip(520, 0.06),
    drop: () => { blip(660, 0.07); later(70, () => blip(880, 0.09)); },
    perfect: () => { blip(660, 0.06); later(60, () => blip(880, 0.06)); later(120, () => blip(1175, 0.12)); },
    no: () => blip(160, 0.16, "sawtooth", 0.04),
    coin: () => { blip(988, 0.05, "square", 0.04); later(50, () => blip(1319, 0.09, "square", 0.04)); },
    pop: () => blip(740, 0.04, "triangle", 0.05),
    tick: () => blip(1568, 0.03, "square", 0.02),
    swoosh: () => blip(420, 0.08, "triangle", 0.05),
    unlock: () => { blip(523, 0.08); later(80, () => blip(659, 0.08)); later(160, () => blip(784, 0.14)); },
    complain: () => { blip(330, 0.08, "triangle", 0.05); later(90, () => blip(262, 0.12, "triangle", 0.05)); },
    fix: () => { blip(1047, 0.04); later(70, () => blip(1047, 0.04)); later(140, () => blip(1397, 0.1)); },
    heartLost: () => { blip(392, 0.1, "triangle", 0.05); later(100, () => blip(311, 0.16, "triangle", 0.05)); },
    leave: () => { blip(392, 0.12, "triangle", 0.05); later(130, () => blip(330, 0.12, "triangle", 0.05)); later(260, () => blip(262, 0.22, "triangle", 0.05)); },
    heartUp: () => { blip(784, 0.06, "triangle", 0.05); later(60, () => blip(988, 0.1, "triangle", 0.05)); },
    warn: () => { blip(880, 0.08, "square", 0.04); later(160, () => blip(880, 0.08, "square", 0.04)); },
    rentDay: () => { [523, 659, 784, 1047, 1319].forEach((f, k) => later(k * 90, () => blip(f, 0.12, "square", 0.05))); },
    rushCoin: (combo) => blip(880 + Math.min(combo, 24) * 28, 0.05, "square", 0.04),
    results: () => { [784, 988, 1175, 1568].forEach((f, k) => later(k * 110, () => blip(f, 0.14, "triangle", 0.06))); },
    squash: () => { blip(200, 0.05, "sawtooth", 0.05); later(40, () => blip(1200, 0.06, "square", 0.04)); },
    alarm: () => { blip(660, 0.09, "square", 0.04); later(120, () => blip(523, 0.09, "square", 0.04)); later(240, () => blip(660, 0.09, "square", 0.04)); },
    gift: () => { [659, 784, 988, 1319].forEach((f, k) => later(k * 70, () => blip(f, 0.08, "triangle", 0.05))); },
    fanfare: () => {
      [[523, 0], [523, 120], [523, 240], [659, 380], [784, 560], [659, 760], [784, 880], [1047, 1040]].forEach(([f, ms]) =>
        later(ms, () => { blip(f, 0.16, "square", 0.05); blip(f / 2, 0.16, "triangle", 0.04); }));
    }
  };

  function toast(text, color = C.ink) {
    state.toast = { text, color, life: 2 };
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1 });
  }

  function addParticle(p) {
    pushCapped(state.puffs, p, Q().particles);
  }

  function addPuff(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addParticle({ x, y, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 10, life: 0.5, color });
    }
  }

  // Dust kicked up at a tenant's feet when they move in: soft squares that drift up and shrink.
  function addDust(x, y) {
    for (let i = 0; i < 7; i++) {
      const side = i - 3;
      addParticle({ x: x + side * 3, y: y - 1, vx: side * 9 + (rng() - 0.5) * 6, vy: -8 - rng() * 10, life: 0.55 + rng() * 0.2, max: 0.75,
        color: i % 2 ? C.creamDark : C.stone, size: 3, g: 4, shrink: true });
    }
  }

  // Coin burst: small gold sparks flung out, plus a coin that flies to the HUD counter.
  function coinBurst(x, y, flyer = true) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
      addParticle({ x, y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42 - 18, life: 0.4, color: i % 2 ? C.yellow : C.gold, size: 1, g: 120 });
    }
    if (flyer) pushCapped(state.flyers, { sx: x, sy: y, t: 0, dur: 0.45 + rng() * 0.15, frame: Math.floor(rng() * 4) }, Q().flyers);
  }

  function flash(color, alpha = 0.3) {
    if (!canFlash(state.time, lastFlashAt)) return;
    lastFlashAt = state.time;
    state.flash = { color, a: Math.min(0.4, alpha), life: 0.22, max: 0.22 };
  }

  function squashRoom(i, k = 0.07) {
    if (floorOf(i) === state.floor) state.squash = { i, t: 0, k };
  }

  const floorOf = (i) => Math.floor(i / ROOMS_PER_FLOOR);

  // Room rectangle in world-buffer pixels (only meaningful for rooms on the shown floor).
  function roomRect(i) {
    const slot = i % ROOMS_PER_FLOOR;
    return { x: SLOT_X[slot % 2], y: SLOT_Y[slot >> 1], w: ROOM_W, h: ROOM_H };
  }

  function inRect(px, py, r, pad = 0) {
    return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
  }

  // Coin position inside a room (room-local pixels).
  function coinLocal(i) {
    return { x: 38, y: BACK_WALL + 12 + Math.round(Math.sin(state.time * 4 + i) * 1.5) };
  }

  function coinWorld(i) {
    const r = roomRect(i);
    const c = coinLocal(i);
    return { x: r.x + c.x, y: r.y + c.y };
  }

  // Complaint bubble centre above the tenant's head (room-local pixels).
  function bubbleLocal(i) {
    const tenant = state.rooms[i].tenant;
    const x = Math.max(8, Math.min(ROOM_W - 8, Math.round(tenant.rx)));
    const y = Math.max(8, Math.round(tenant.ry) - TENANT_H - 9);
    return { x, y };
  }

  function addTenantToQueue(tenant, startX = W + 10) {
    tenant.slot = state.queue.length;
    tenant.x = startX; // walks in from the right
    tenant.walk = 0;
    state.queue.push(tenant);
    state.arrival.waiting = state.queue.length;
    sfx.pop();
  }

  function relayoutQueue() {
    state.queue.forEach((tenant, i) => { tenant.slot = i; });
    state.arrival.waiting = state.queue.length;
  }

  const isReady = (tenant) => Math.abs(tenant.x - QUEUE_X[tenant.slot]) <= 0.5;

  // ---- actions ----
  function tryMoveIn(tenant, roomIndex) {
    const room = state.rooms[roomIndex];
    const result = moveIn(tenant, room, cfg);
    if (result === "green" || result === "yellow") {
      Object.assign(room.tenant, { rx: 42, ry: 72, tx: 38, ty: 50, dir: -1, walkT: 0, pause: 0.6, happy: 1.2 });
      state.queue = state.queue.filter((q) => q !== tenant);
      relayoutQueue();
      state.coins += cfg.welcomeCoins;
      const r = roomRect(roomIndex);
      addPuff(r.x + 38, r.y + 50, result === "green" ? C.green : C.yellow);
      addDust(r.x + 42, r.y + 72);
      squashRoom(roomIndex, 0.05);
      if (cfg.welcomeCoins > 0) addFloat(r.x + 38, r.y + 30, "+" + cfg.welcomeCoins, C.gold);
      toast(result === "green" ? t("perfect") : t("movedIn"), result === "green" ? C.green : C.ink);
      const near = neighbourMood(state.rooms, roomIndex, tenant.type);
      if (!state.neighbourTip && (near.likes || near.dislikes)) {
        state.neighbourTip = true;
        later(900, () => { toast(t("tipNeighbour"), C.ink); state.toast.life = 4.5; });
      }
      (result === "green" ? sfx.perfect : sfx.drop)();
      haptic("success");
      if (!state.album[tenant.type]) {
        state.album[tenant.type] = true;
        if (state.ftue === "done") {
          state.albumNew = true;
          later(1300, () => toast(t("albumNew", { name: t("ty_" + tenant.type) }), C.plum));
        }
      }
      if (state.ftue === "drag") state.ftue = "coin";
      if (tenant.special) persist({ guestDay: today() });
      saveGame();
      return true;
    }
    if (result === "red") {
      toast(t("tooExpensive"), C.red);
      sfx.no();
      haptic("warning");
    }
    return false;
  }

  function tryCollect(roomIndex) {
    const room = state.rooms[roomIndex];
    if (!room.coin) return false;
    const value = collectCoin(room);
    state.coins += value;
    state.coinShake = 0.25;
    if (floorOf(roomIndex) === state.floor && state.zoom < 0) {
      const pos = coinWorld(roomIndex);
      addFloat(pos.x, pos.y - 4, "+" + value, C.gold);
      coinBurst(pos.x, pos.y);
      squashRoom(roomIndex, 0.04);
    } else {
      addFloat(30, 26, "+" + value, C.gold);
    }
    sfx.coin();
    haptic("tap");
    if (state.ftue === "coin") state.ftue = "shop";
    return true;
  }

  function tryUnlock(roomIndex) {
    const room = state.rooms[roomIndex];
    if (room.open) return false;
    const cost = roomUnlockCost(room, cfg);
    const result = unlockRoom(room, state.coins, cost);
    if (result.ok) {
      state.coins = result.coins;
      const r = roomRect(roomIndex);
      addPuff(r.x + 38, r.y + 40, C.cream);
      addPuff(r.x + 20, r.y + 60, C.wood);
      squashRoom(roomIndex, 0.1);
      flash(C.white, 0.2);
      toast(t("unlocked"), C.green);
      sfx.unlock();
      haptic("success");
      saveGame();
    } else {
      toast(t("needCoins", { n: cost }), C.red);
      sfx.no();
      haptic("warning");
    }
    return true;
  }

  function setFloor(floor) {
    if (floor < 0 || floor >= viewFloors() || floor === state.floor) return;
    state.floor = floor;
    state.floorSwitchAt = state.time;
    state.hoverRoom = -1;
    sfx.swoosh();
    haptic("tap");
  }

  // ---- random events ----
  const FUSE = { x: CORRIDOR.x + CORRIDOR.w / 2, y: 101 }; // fuse box on the corridor wall (world pixels)
  const PARCEL = { x: CORRIDOR.x + CORRIDOR.w / 2, y: BUILDING_BOTTOM - 7 }; // parcel just inside the entrance
  const CAKE = { x: 38, y: 58 }; // birthday cake on the room's rug (room pixels)
  const eventOn = (kind) => state.event && state.event.kind === kind;
  const isDark = (i) => eventOn("outage") && floorOf(i) === state.event.floor;

  function startEvent() {
    const ev = pickEvent(state.rooms, state.floor, rng, state.boom > 0 ? ["boom"] : []);
    if (!ev) return;
    if (ev.kind === "boom") {
      state.boom = cfg.boomTime;
      toast(t("evBoom", { n: Math.round(cfg.boomTime) }), C.red);
      sfx.gift();
      haptic("success");
      return;
    }
    const total = eventDuration(ev.kind, cfg);
    state.event = { ...ev, time: total, total, x: 10, y: 50, tx: 40, ty: 50, dir: 1 };
    if (ev.kind === "roach") {
      Object.assign(state.event, { x: rng() < 0.5 ? 6 : ROOM_W - 6, y: 44 + rng() * 26 });
      pickRoachTarget(state.event);
      toast(t("evRoach"), C.red);
      sfx.alarm();
    } else if (ev.kind === "outage") {
      toast(t("evOutage"), C.red);
      sfx.alarm();
    } else if (ev.kind === "parcel") {
      toast(t("evParcel"), C.ink);
      sfx.pop();
    } else if (ev.kind === "birthday") {
      toast(t("evBirthday"), C.ink);
      sfx.gift();
    }
    state.toast.life = 3;
    haptic("warning");
  }

  function pickRoachTarget(ev) {
    ev.tx = 6 + rng() * (ROOM_W - 12);
    ev.ty = BACK_WALL + 26 + rng() * (ROOM_H - BACK_WALL - 30);
  }

  function endEvent(success) {
    const ev = state.event;
    if (!ev) return;
    state.event = null;
    const flash = (hit) => hit.forEach((i) => {
      state.heartFlash[i] = { life: 1, up: false };
      if (floorOf(i) === state.floor) { const r = roomRect(i); addFloat(r.x + ROOM_W - 18, r.y + 12, "-1", C.red); }
    });
    if (ev.kind === "roach") {
      if (success) {
        state.coins += cfg.roachCoins;
        const r = roomRect(ev.room);
        addPuff(r.x + ev.x, r.y + ev.y, C.woodDark);
        flash(C.white, 0.15);
        addFloat(r.x + ev.x, r.y + ev.y - 6, "+" + cfg.roachCoins, C.gold);
        if (state.rooms[ev.room].tenant) state.rooms[ev.room].tenant.happy = 1;
        toast(t("evRoachHit", { n: cfg.roachCoins }), C.green);
        sfx.squash();
        haptic("success");
      } else {
        flash(eventHeartLoss(state.rooms, [ev.room]));
        toast(t("evRoachGone"), C.red);
        sfx.heartLost();
      }
    } else if (ev.kind === "outage") {
      const rooms = [0, 1, 2, 3].map((k) => ev.floor * ROOMS_PER_FLOOR + k);
      if (success) {
        addPuff(FUSE.x, FUSE.y, C.yellow);
        toast(t("evOutageFix"), C.green);
        sfx.fix();
        haptic("success");
      } else {
        flash(eventHeartLoss(state.rooms, rooms));
        toast(t("evOutageFail"), C.red);
        sfx.heartLost();
      }
    } else if (ev.kind === "parcel" && success) {
      const value = parcelCoins(state.rooms, cfg);
      state.coins += value;
      state.coinShake = 0.25;
      addPuff(PARCEL.x, PARCEL.y - 4, C.wood);
      coinBurst(PARCEL.x, PARCEL.y - 6);
      addFloat(PARCEL.x, PARCEL.y - 12, "+" + value, C.gold);
      toast(t("evParcelGot", { n: value }), C.green);
      sfx.coin();
      haptic("success");
    } else if (ev.kind === "birthday" && success) {
      const room = state.rooms[ev.room];
      const tip = birthdayGift(room, cfg);
      state.coins += tip;
      state.heartFlash[ev.room] = { life: 1, up: true };
      if (room.tenant) room.tenant.happy = 1.5;
      const r = roomRect(ev.room);
      addPuff(r.x + CAKE.x, r.y + CAKE.y - 6, C.yellow);
      addPuff(r.x + CAKE.x, r.y + CAKE.y - 6, C.red);
      addFloat(r.x + CAKE.x, r.y + CAKE.y - 14, "+" + tip, C.gold);
      toast(t("evBirthdayGot", { n: tip }), C.green);
      sfx.gift();
      haptic("success");
    }
  }

  function updateEvents(dt) {
    if (state.boom > 0) state.boom = Math.max(0, state.boom - dt);
    const ev = state.event;
    if (!ev) {
      if (eventStep(state.eventClock, dt, cfg, rng)) startEvent();
      return;
    }
    if ((ev.kind === "roach" || ev.kind === "birthday") && !state.rooms[ev.room].tenant) { state.event = null; return; }
    ev.time -= dt;
    if (ev.kind === "roach") {
      const dx = ev.tx - ev.x;
      const dy = ev.ty - ev.y;
      const dist = Math.hypot(dx, dy);
      const step = 34 * dt;
      if (dist <= step) pickRoachTarget(ev);
      else { ev.x += (dx / dist) * step; ev.y += (dy / dist) * step; ev.dir = dx < 0 ? -1 : 1; }
    }
    if (ev.time <= 0) endEvent(false);
  }

  // Tap on the running event (world pixels). True when it was hit.
  function tapEvent(bx, by) {
    const ev = state.event;
    if (!ev) return false;
    if (ev.kind === "parcel") return Math.abs(bx - PARCEL.x) <= 11 && Math.abs(by - (PARCEL.y - 5)) <= 11 && (endEvent(true), true);
    if (ev.floor !== state.floor) return false;
    if (ev.kind === "outage") return Math.abs(bx - FUSE.x) <= 12 && Math.abs(by - FUSE.y) <= 12 && (endEvent(true), true);
    const r = roomRect(ev.room);
    if (ev.kind === "roach") return Math.abs(bx - (r.x + ev.x)) <= 11 && Math.abs(by - (r.y + ev.y)) <= 11 && (endEvent(true), true);
    if (ev.kind === "birthday") return Math.abs(bx - (r.x + CAKE.x)) <= 11 && Math.abs(by - (r.y + CAKE.y - 5)) <= 12 && (endEvent(true), true);
    return false;
  }

  // ---- building rating, floors, album ----
  function tryBuildFloor() {
    const result = buildFloor(state.rooms, state.coins, state.stars, cfg);
    if (result.ok) {
      state.coins = result.coins;
      state.floor = result.floor;
      for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
        const r = { x: SLOT_X[slot % 2], y: SLOT_Y[slot >> 1] };
        addPuff(r.x + 38, r.y + 40, C.cream);
        addPuff(r.x + 38, r.y + 40, C.wood);
      }
      toast(t("built", { n: result.floor + 1 }), C.green);
      flash(C.white, 0.3);
      saveGame();
      sfx.unlock();
      later(260, () => sfx.heartUp());
      haptic("success");
      return true;
    }
    if (result.reason === "coins") toast(t("needCoins", { n: floorCost(floorCount(), cfg) }), C.red);
    else if (result.reason === "stars") toast(t("needStars", { n: floorCount() + 1 }), C.red);
    sfx.no();
    haptic("warning");
    return false;
  }

  function checkStars() {
    state.score = buildingScore(state.rooms);
    const stars = starsFor(state.score, cfg);
    if (stars <= state.stars) return;
    state.stars = stars;
    if (state.zoom >= 0) closeZoom();
    state.drag = null;
    state.hoverRoom = -1;
    flash(C.white, 0.4);
    state.starUp = { stars, age: 0, types: TENANT_TYPES.filter((type) => type.star === stars).map((type) => type.id) };
    sfx.fanfare();
    haptic("success");
  }

  function closeStarUp() {
    state.starUp = null;
    sfx.swoosh();
  }

  function occupiedCount() {
    return state.rooms.filter((room) => room.tenant).length;
  }

  // Share card: 720x1080, logo, stars and the current floor; the preview's PLAY button covers y 940-1041.
  function shareImage() {
    const card = makeCanvas(720, 1080);
    const g = card.ctx;
    g.imageSmoothingEnabled = false;
    g.fillStyle = C.plum; g.fillRect(0, 0, 720, 1080);
    g.fillStyle = C.ink; g.fillRect(0, 0, 720, 12); g.fillRect(0, 1068, 720, 12);
    if (logo) {
      const k = 6;
      g.drawImage(logo.big, (720 - logo.big.width * k) / 2, 40, logo.big.width * k, logo.big.height * k);
    }
    for (let n = 0; n < 5; n++) drawPixelStar(360 + (n - 2) * 104, 210, 80, n < state.stars, g);
    const floor = Math.min(state.floor, floorCount() - 1);
    const keep = state.floor;
    state.floor = floor;
    drawWorld();
    state.floor = keep;
    g.fillStyle = C.ink; g.fillRect(84, 294, 552, 534);
    g.drawImage(world.canvas, 0, 22, 180, 173, 90, 300, 540, 519);
    g.fillStyle = C.yellow; g.font = uiFont(40, "900"); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(t("floorN", { n: floor + 1 }), 360, 880);
    return card.canvas;
  }

  function shareRating() {
    if (!lib.share) { toast("—", C.ink); return; }
    try {
      const n = state.stars;
      const p = lib.share({
        image: shareImage(),
        title: t("shareTitle", { n }).slice(0, 48),
        description: t("shareDesc").slice(0, 120),
        text: t("shareText", { n, m: occupiedCount() }).slice(0, 140)
      });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (error) { /* sharing is optional */ }
    sfx.pick();
    haptic("tap");
  }

  function openSettings() {
    state.settings = "main";
    if (state.zoom >= 0) closeZoom();
    sfx.swoosh();
    haptic("tap");
  }

  function setLanguage(code) {
    if (!LANGS.includes(code)) return;
    lang = code;
    t = makeT(strings(), lang);
    persist({ language: code });
    state.settings = "main";
    sfx.pick();
    haptic("tap");
  }

  function toggleSound() {
    state.muted = !state.muted;
    persist({ muted: state.muted });
    sfx.pick();
    haptic("tap");
  }

  // Settings panel taps (canvas pixels): language rows, sound toggle, close; a tap outside goes back.
  function settingsTap(p) {
    if (state.settings === "lang") {
      const k = LANGS.findIndex((code, n) => inRect(p.x, p.y, langRow(n), 4));
      if (k >= 0) setLanguage(LANGS[k]);
      else if (!inRect(p.x, p.y, LANG_PANEL)) { state.settings = "main"; sfx.swoosh(); }
      return;
    }
    if (inRect(p.x, p.y, SET_LANG, 4)) { state.settings = "lang"; sfx.pick(); haptic("tap"); }
    else if (inRect(p.x, p.y, SET_SOUND, 4)) toggleSound();
    else if (inRect(p.x, p.y, SET_MUSIC, 4)) toggleMusic();
    else if (inRect(p.x, p.y, SET_QUALITY, 4)) cycleQuality();
    else if (inRect(p.x, p.y, SET_CLOSE, 6) || !inRect(p.x, p.y, SET_PANEL)) { state.settings = null; sfx.swoosh(); }
  }

  function openAlbum() {
    state.albumOpen = true;
    state.albumNew = false;
    sfx.swoosh();
    haptic("tap");
  }

  function closeAlbum() {
    state.albumOpen = false;
    sfx.swoosh();
  }

  function openZoom(roomIndex) {
    state.zoom = roomIndex;
    state.zoomedOnce = true;
    state.slot = -1;
    sfx.swoosh();
    haptic("tap");
  }

  function closeZoom() {
    if (state.zoom < 0) return;
    state.zoom = -1;
    state.slot = -1;
    sfx.swoosh();
  }

  function selectSlot(s) {
    if (state.zoom < 0 || s === state.slot) return;
    state.slot = s;
    if (s >= 0) {
      const room = state.rooms[state.zoom];
      if (!room.furniture[s]) state.shopTag = suggestedTag(room);
      sfx.pick();
      haptic("tap");
    }
  }

  // The shop opens on the tab that helps most: the tutorial's plant, the tenant's missing wish,
  // then the tag of the tenant's favourite item.
  function suggestedTag(room) {
    if (state.ftue === "shop") return "green";
    const tenant = room.tenant;
    if (!tenant) return state.shopTag;
    if (!roomTags(room).includes(tenant.wish)) return tenant.wish;
    const fav = furnitureById(favoriteOf(tenant));
    return fav ? fav.tag : state.shopTag;
  }

  function setShopTag(tag) {
    if (tag === state.shopTag) return;
    state.shopTag = tag;
    sfx.pick();
    haptic("tap");
  }

  const itemName = (id) => t(ITEM_KEYS[id] || id);

  function tryBuy(itemId) {
    if (state.zoom < 0 || state.slot < 0) return false;
    const room = state.rooms[state.zoom];
    const item = furnitureById(itemId);
    const before = roomRent(room, cfg);
    const result = placeFurniture(room, state.slot, itemId, state.coins, cfg);
    if (!result.ok) {
      if (result.reason === "coins") {
        state.shopShake = { id: itemId, life: 0.35 };
        toast(t("needCoins", { n: item.price }), C.red);
        sfx.no();
        haptic("warning");
      }
      return false;
    }
    state.coins = result.coins;
    state.slotFx = { slot: state.slot, life: 0.6 };
    if (result.loved) state.heartFlash[state.zoom] = { life: 0.8, up: true };
    if (result.wishMet) {
      toast(t("wishGranted"), C.green);
      if (room.tenant) room.tenant.happy = 1.2;
      sfx.perfect();
    } else if (result.loved) {
      toast(t("lovesIt"), C.green);
      room.tenant.happy = 1.2;
      sfx.heartUp();
    } else {
      toast(itemName(itemId) + " · " + t("rentUp", { a: before, b: roomRent(room, cfg) }), C.green);
      sfx.drop();
    }
    haptic("success");
    state.slot = -1;
    if (state.ftue === "shop") { state.ftue = "fixwait"; state.ftueTimer = 0; }
    saveGame();
    return true;
  }

  // Tap on a complaint bubble: repairs are fixed (fixCost coins, free during the tutorial);
  // rent and wish complaints open the room with a hint, since only changing the room solves them.
  function tapComplaint(i) {
    const room = state.rooms[i];
    const complaint = room.tenant && room.tenant.complaint;
    if (!complaint) return false;
    const cost = state.ftue === "fix" ? 0 : cfg.fixCost;
    const result = fixComplaint(room, state.coins, cost);
    if (result.ok) {
      state.coins = result.coins;
      if (cost > 0 && !result.calmed) addFloat(30, 26, "-" + cost, C.red);
      const b = bubbleLocal(i);
      if (state.zoom < 0 && floorOf(i) === state.floor) {
        const r = roomRect(i);
        addPuff(r.x + b.x, r.y + b.y, C.white);
        addPuff(r.x + b.x, r.y + b.y, C.red);
      }
      room.tenant.happy = 1;
      toast(result.calmed ? t("calmed") : t("fixed"), C.green);
      sfx.fix();
      haptic("success");
      if (state.ftue === "fix") state.ftue = "done";
      return true;
    }
    if (result.reason === "coins") {
      toast(t("needCoins", { n: cost }), C.red);
      sfx.no();
      haptic("warning");
    } else if (result.reason === "needs") {
      toast(complaint.type === "rent" ? t("tipRent") : t("tipWish"), C.red);
      if (state.zoom !== i) openZoom(i);
      haptic("tap");
    }
    return true;
  }

  function onMoodEvent(i, event) {
    const shown = floorOf(i) === state.floor && state.zoom < 0;
    const r = roomRect(i);
    if (event.kind === "complain") {
      const tenant = state.rooms[i].tenant;
      tenant.pause = 0;
      tenant.tx = tenant.rx;
      tenant.ty = tenant.ry;
      sfx.complain();
    } else if (event.kind === "solved" || event.kind === "moodUp") {
      state.heartFlash[i] = { life: 0.8, up: true };
      if (shown) addFloat(r.x + ROOM_W - 18, r.y + 12, "+1", C.red);
      if (event.kind === "solved") toast(t("fixed"), C.green);
      sfx.heartUp();
    } else if (event.kind === "moodDown") {
      state.heartFlash[i] = { life: 1, up: false };
      if (shown) addFloat(r.x + ROOM_W - 18, r.y + 12, "-1", C.red);
      sfx.heartLost();
    } else if (event.kind === "leave") {
      const tenant = event.tenant;
      const door = (i % 2) === 0 ? 86 : 94;
      const top = SLOT_Y[(i % ROOMS_PER_FLOOR) >> 1];
      state.leavers.push({
        tenant, floor: floorOf(i), x: r.x + tenant.rx, y: r.y + tenant.ry, walk: 0,
        path: [{ x: door, y: top + 62 }, { x: 90, y: BUILDING_BOTTOM + 6 }, { x: 90, y: 258 }, { x: -20, y: 262 }]
      });
      toast(t("movedOut"), C.red);
      sfx.leave();
      haptic("warning");
      if (state.zoom === i) state.slot = -1;
    }
  }

  // ---- Rent Day ----
  function rushCoinPos(c) {
    const e = Math.max(0, c.t);
    return { x: c.sx + (c.x - c.sx) * e, y: c.sy + (c.y - c.sy) * e - Math.sin(Math.PI * e) * 14 };
  }

  function startRentDay() {
    if (state.zoom >= 0) closeZoom();
    state.event = null;
    state.drag = null;
    state.hoverRoom = -1;
    const lifted = neighbourHearts(state.rooms);
    for (const i of lifted) {
      state.heartFlash[i] = { life: 1.2, up: true };
      if (floorOf(i) === state.floor) {
        const r = roomRect(i);
        addFloat(r.x + ROOM_W - 18, r.y + 12, "+1", C.red);
      }
    }
    if (lifted.length) later(300, () => toast(t("neighbourHearts", { n: lifted.length }), C.red));
    const coins = [];
    state.rooms.forEach((room, i) => {
      if (!room.tenant) return;
      if (room.coin) { state.coins += room.coin.value; room.coin = null; }
      room.coinTimer = 0;
      rentDayCoins(room, cfg).forEach((coin, k) => {
        const angle = rng() * Math.PI * 2;
        const dist = 10 + rng() * 18;
        coins.push({
          room: i, sx: room.tenant.rx, sy: room.tenant.ry - 14,
          x: Math.max(8, Math.min(ROOM_W - 8, 38 + Math.cos(angle) * dist * 1.1)),
          y: Math.max(30, Math.min(ROOM_H - 6, 56 + Math.sin(angle) * dist * 0.8)),
          t: -k * 0.07, value: coin.value, tip: coin.tip
        });
      });
    });
    state.rentDays += 1;
    submitValue();
    flash(C.yellow, 0.35);
    sfx.rentDay();
    haptic("success");
    if (!coins.length) { toast(t("rentDay"), C.gold); return; }
    state.rush = {
      time: cfg.rushTime, banner: 1.6, coins, total: coins.reduce((sum, c) => sum + c.value, 0),
      collected: 0, combo: 0, bestCombo: 0, lastCollect: -9
    };
  }

  function collectRushCoin(coin) {
    const rush = state.rush;
    rush.coins = rush.coins.filter((c) => c !== coin);
    rush.collected += coin.value;
    state.coins += coin.value;
    state.coinShake = 0.2;
    rush.combo = comboAfter(rush.combo, state.time - rush.lastCollect, cfg);
    rush.bestCombo = Math.max(rush.bestCombo, rush.combo);
    rush.lastCollect = state.time;
    if (floorOf(coin.room) === state.floor) {
      const r = roomRect(coin.room);
      const pos = rushCoinPos(coin);
      addFloat(r.x + pos.x, r.y + pos.y - 4, "+" + coin.value, coin.tip ? C.yellow : C.gold);
      coinBurst(r.x + pos.x, r.y + pos.y);
    }
    sfx.rushCoin(rush.combo);
    if (rush.combo % 3 === 1) haptic("tap");
    if (!rush.coins.length) endRush();
  }

  // Collect every landed coin near a world-buffer point on the shown floor.
  function rushCollectAt(bx, by) {
    if (!state.rush || state.rush.banner > 0.4) return;
    for (const coin of state.rush.coins.slice()) {
      if (floorOf(coin.room) !== state.floor || coin.t < 0.6) continue;
      const r = roomRect(coin.room);
      const pos = rushCoinPos(coin);
      if (Math.abs(bx - (r.x + pos.x)) <= 9 && Math.abs(by - (r.y + pos.y)) <= 9) collectRushCoin(coin);
      if (!state.rush) return;
    }
  }

  function endRush() {
    const rush = state.rush;
    if (!rush) return;
    const left = rush.coins.reduce((sum, c) => sum + c.value, 0);
    const result = rushResult(rush.collected, rush.total, left, rush.bestCombo, cfg);
    state.coins += result.payout - result.collected;
    const isBest = result.payout > state.bestRentDay;
    state.bestRentDay = Math.max(state.bestRentDay, result.payout);
    state.results = { ...result, total: rush.total, day: state.rentDays, bestCombo: rush.bestCombo, best: state.bestRentDay, isBest, age: 0 };
    state.rush = null;
    state.swipe = null;
    saveGame();
    sfx.results();
    haptic("success");
  }

  function closeResults() {
    state.results = null;
    sfx.swoosh();
  }

  function trySell() {
    if (state.zoom < 0 || state.slot < 0) return false;
    const room = state.rooms[state.zoom];
    const before = roomRent(room, cfg);
    const result = sellFurniture(room, state.slot, cfg);
    if (!result.ok) return false;
    state.coins += result.refund;
    state.coinShake = 0.25;
    toast(t("rentUp", { a: before, b: roomRent(room, cfg) }), C.woodDark);
    sfx.coin();
    haptic("tap");
    return true;
  }

  // ---- progress: save / restore, cards, daily guest, leaderboard ----
  function snapshot() {
    return serializeGame({
      rooms: state.rooms, coins: state.coins, stars: state.stars, album: state.album, rentDays: state.rentDays,
      bestRentDay: state.bestRentDay, bestValue: state.bestValue, week: state.week, nextId: state.nextId
    });
  }

  // Saves the whole building (plus the settings already in `saved`). Only real play after the tutorial.
  function saveGame() {
    if (isEdit || state.screen !== "play" || state.ftue !== "done") return;
    saveTimer = 0;
    persist({ game: snapshot() });
  }

  function applyRestore(data) {
    state.rooms = data.rooms;
    state.coins = data.coins;
    state.stars = data.stars;
    state.album = data.album;
    state.rentDays = data.rentDays;
    state.bestRentDay = data.bestRentDay;
    state.bestValue = data.bestValue;
    state.week.timer = Math.min(data.week, Math.max(0, cfg.rentDayEvery - 12));
    state.nextId = data.nextId;
    state.rooms.forEach((room) => {
      if (room.tenant) Object.assign(room.tenant, { rx: 22 + rng() * 32, ry: 50, tx: 38, ty: 50, dir: 1, walkT: 0, pause: rng() * 2, happy: 0 });
    });
    state.score = buildingScore(state.rooms);
    state.ftue = "done";
    state.zoomedOnce = true;
    state.neighbourTip = true;
    state.returning = true;
  }

  // Daily login streak: one card per new calendar day; the streak is stored when the card is collected.
  function queueDaily() {
    const next = streakAfter(saved.streak, today());
    if (!next.isNew) return;
    state.cards.push({ kind: "daily", count: next.count, day: next.day, coins: streakReward(next.count), age: 0 });
  }

  function queueAway(seconds) {
    const coins = awayCoins(state.rooms, seconds, cfg);
    if (coins > 0) state.cards.push({ kind: "away", coins, secs: seconds, age: 0 });
  }

  function collectCard() {
    const card = state.cards[0];
    if (!card || card.age < 0.45) return;
    state.cards.shift();
    state.coins += card.coins;
    state.coinShake = 0.35;
    if (card.kind === "daily") persist({ streak: { day: card.day, count: card.count } });
    addFloat(W / 2, 150, "+" + card.coins, C.gold);
    for (let k = 0; k < 5; k++) coinBurst(W / 2 - 40 + k * 20, 150 - (k % 2) * 8);
    flash(C.yellow, 0.25);
    sfx.coin();
    later(120, () => sfx.heartUp());
    haptic("success");
    saveGame();
  }

  // Today's special guest walks up once the player has settled in.
  function updateGuest(dt) {
    if (state.guestDone) return;
    state.guestTimer += dt;
    if (state.guestTimer < cfg.guestDelay || state.queue.length >= QUEUE_X.length) return;
    state.guestDone = true;
    const guest = specialGuest(today(), state.stars, state.nextId++);
    addTenantToQueue(guest);
    toast(t("guestToast", { name: t("ty_" + guest.type) }), C.purple);
    state.toast.life = 4;
    sfx.gift();
    haptic("success");
  }

  // Building value goes to the leaderboard on every Rent Day (best effort, never blocks play).
  function submitValue() {
    const value = buildingValue(state.rooms, cfg);
    state.bestValue = Math.max(state.bestValue, value);
    const lb = { value, rank: 0 };
    state.lb = lb;
    if (value <= 0 || typeof lib.addPlayerScoreToLeaderboard !== "function") return;
    try {
      Promise.resolve(lib.addPlayerScoreToLeaderboard(value, 10)).then((res) => {
        if (res && res.success !== false && res.userRank) lb.rank = res.userRank;
      }).catch(() => {});
    } catch (error) { /* leaderboard is optional */ }
  }

  function openBoard() {
    state.board = { status: "loading", entries: [], rank: 0, age: 0 };
    const board = state.board;
    sfx.swoosh();
    haptic("tap");
    try {
      if (typeof lib.getTopNEntriesFromLeaderboard !== "function") throw new Error("none");
      Promise.resolve(lib.getTopNEntriesFromLeaderboard(10)).then((res) => {
        if (!res || res.success === false || !Array.isArray(res.entries)) { board.status = "off"; return; }
        board.entries = res.entries.slice(0, 10);
        board.rank = res.userRank || 0;
        board.status = "ok";
      }).catch(() => { board.status = "off"; });
    } catch (error) { board.status = "off"; }
  }

  function closeBoard() {
    state.board = null;
    sfx.swoosh();
  }

  function onHidden() {
    try {
      if (audio && document.visibilityState === "hidden") audio.suspend().catch(() => {});
      else if (audio) audio.resume().catch(() => {});
    } catch (error) { /* optional */ }
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      saveGame();
    } else if (hiddenAt && state.screen === "play" && state.ftue === "done") {
      const seconds = (Date.now() - hiddenAt) / 1000;
      hiddenAt = 0;
      if (!state.cards.some((card) => card.kind === "away")) queueAway(seconds);
      if (!state.cards.some((card) => card.kind === "daily")) queueDaily();
    }
  }
  listen(document, "visibilitychange", onHidden);
  listen(window, "pagehide", () => saveGame());

  function startGame() {
    if (state.screen !== "menu") return;
    state.screen = "play";
    state.albumOpen = false;
    state.board = null;
    state.arrival.timer = 0;
    state.guestDone = saved.guestDay === today();
    state.guestTimer = 0;
    if (state.returning) {
      // their own building: rent for the time away, then the daily bonus
      queueAway((Date.now() - (restored ? restored.time : Date.now())) / 1000);
      queueDaily();
      state.arrival.timer = cfg.arrivalEvery * 0.6;
    } else {
      state.rooms = startingRooms(); // the menu showed a demo building
      state.week = { timer: Math.max(0, cfg.rentDayEvery - cfg.firstRentDay), warned: false }; // first Rent Day comes sooner
      addTenantToQueue({ ...firstTenant() }, 120);
      state.dailyPending = true;
    }
    sfx.unlock();
    haptic("tap");
  }

  // ---- input ----
  const PLAY_BTN = { x: 180, y: 1050, w: 360, h: 120 };
  const FLOOR_DOWN = { x: 452, y: 10, w: 76, h: 68 };
  const FLOOR_UP = { x: 632, y: 10, w: 76, h: 68 };
  const BUILD_BTN = { x: 190, y: 470, w: 340, h: 110 };
  const ALBUM_BTN = { x: CW - 164, y: PANEL_TOP + 26, w: 128, h: 104 };
  const SETTINGS_BTN = { x: CW - 288, y: PANEL_TOP + 26, w: 108, h: 104 };
  const MENU_SETTINGS = { x: 92, y: 896, w: 104, h: 104 };
  const MENU_SOUND = { x: 236, y: 896, w: 104, h: 104 };
  const MENU_ALBUM = { x: 380, y: 896, w: 104, h: 104 };
  const MENU_BOARD = { x: 524, y: 896, w: 104, h: 104 };
  const CARD_PANEL = { x: 70, y: 340, w: 580, h: 600 };
  const CARD_BTN = { x: 160, y: 810, w: 400, h: 104 };
  const SET_PANEL = { x: 80, y: 250, w: 560, h: 790 };
  const SET_LANG = { x: 130, y: 350, w: 460, h: 106 };
  const SET_SOUND = { x: 130, y: 476, w: 460, h: 106 };
  const SET_MUSIC = { x: 130, y: 602, w: 460, h: 106 };
  const SET_QUALITY = { x: 130, y: 728, w: 460, h: 106 };
  const SET_CLOSE = { x: 230, y: 880, w: 260, h: 96 };
  const LANG_PANEL = { x: 80, y: 270, w: 560, h: 680 };
  const langRow = (k) => ({ x: 130, y: 380 + k * 104, w: 460, h: 88 });
  const STAR_SHARE = { x: 96, y: 0, w: 248, h: 100 };
  const STAR_CONT = { x: 376, y: 0, w: 248, h: 100 };
  const CLOSE_BTN = { x: 600, y: 92, w: 108, h: 72 };
  const SELL_BTN = { x: 420, y: PANEL_TOP + 60, w: 264, h: 130 };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CW,
      y: ((event.clientY - rect.top) / rect.height) * CH
    };
  }

  function queueTenantAt(bx, by) {
    for (let i = state.queue.length - 1; i >= 0; i--) {
      const tenant = state.queue[i];
      if (!isReady(tenant)) continue;
      if (bx >= tenant.x - 12 && bx <= tenant.x + 12 && by >= QUEUE_FEET_Y - 30 && by <= QUEUE_FEET_Y + 5) return tenant;
    }
    return null;
  }

  // Room index under a world point on the shown floor, or -1.
  function roomAt(bx, by, pad = 0) {
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      if (i >= state.rooms.length) break;
      if (inRect(bx, by, roomRect(i), pad)) return i;
    }
    return -1;
  }

  // Floor arrows in the top bar: the floor they lead to, or -1.
  function tabAt(p) {
    if (inRect(p.x, p.y, FLOOR_DOWN, 6) && state.floor > 0) return state.floor - 1;
    if (inRect(p.x, p.y, FLOOR_UP, 6) && state.floor + 1 < viewFloors()) return state.floor + 1;
    return -1;
  }

  const onSite = () => state.floor >= floorCount(); // looking at the next floor's building site

  // Rating-up card layout (canvas pixels), shared by drawing and input.
  function starUpLayout() {
    const rows = state.starUp && state.starUp.types.length ? 1 : 0;
    const h = 500 + rows * 190;
    const y = Math.round((CH - h) / 2);
    return { x: 60, y, w: CW - 120, h, share: { ...STAR_SHARE, y: y + h - 140 }, cont: { ...STAR_CONT, y: y + h - 140 } };
  }

  function onPointerDown(event) {
    if (isEdit) return;
    event.preventDefault();
    const p = toCanvas(event);
    state.press = { x: p.x, y: p.y, t: state.time };
    ensureAudio();
    if (state.settings) { settingsTap(p); return; }
    if (state.screen === "menu") {
      if (state.albumOpen) closeAlbum();
      else if (state.board) { if (state.board.age > 0.3) closeBoard(); }
      else if (inRect(p.x, p.y, PLAY_BTN, 20)) startGame();
      else if (inRect(p.x, p.y, MENU_BOARD, 6)) openBoard();
      else if (inRect(p.x, p.y, MENU_SETTINGS, 6)) openSettings();
      else if (inRect(p.x, p.y, MENU_SOUND, 6)) toggleSound();
      else if (inRect(p.x, p.y, MENU_ALBUM, 6)) openAlbum();
      return;
    }
    if (state.screen !== "play" || state.drag) return;
    if (state.cards.length) { collectCard(); return; }
    if (state.results) {
      if (state.results.age > 0.6) closeResults();
      return;
    }
    if (state.starUp) {
      if (state.starUp.age < 1.2) return;
      const L = starUpLayout();
      if (lib.share && inRect(p.x, p.y, L.share, 6)) { shareRating(); return; }
      if (inRect(p.x, p.y, L.cont, 6) || !lib.share) closeStarUp();
      return;
    }
    if (state.albumOpen) { closeAlbum(); return; }
    if (state.rush) {
      const tab = tabAt(p);
      if (tab >= 0) { setFloor(tab); return; }
      state.swipe = { pointerId: event.pointerId, x: p.x / SCALE, y: p.y / SCALE };
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ok */ }
      rushCollectAt(p.x / SCALE, p.y / SCALE);
      return;
    }
    if (state.zoom >= 0) {
      const room = state.rooms[state.zoom];
      if (room.coin) {
        const c = coinLocal(state.zoom);
        const cx = ZX + c.x * ZOOM_S;
        const cy = ZY + c.y * ZOOM_S;
        if (Math.abs(p.x - cx) <= 60 && Math.abs(p.y - cy) <= 60) { tryCollect(state.zoom); return; }
      }
      if (inRect(p.x, p.y, CLOSE_BTN, 10)) { closeZoom(); return; }
      if (room.tenant && room.tenant.complaint) {
        const bl = bubbleLocal(state.zoom);
        if (Math.abs(p.x - (ZX + bl.x * ZOOM_S)) <= 70 && Math.abs(p.y - (ZY + bl.y * ZOOM_S)) <= 70) { tapComplaint(state.zoom); return; }
      }
      if (p.y >= PANEL_TOP) {
        if (state.slot < 0) return;
        if (room.furniture[state.slot]) {
          if (inRect(p.x, p.y, SELL_BTN, 10)) trySell();
        } else {
          const tab = SHOP_TABS.findIndex((tag, n) => inRect(p.x, p.y, shopTabRect(n), 3));
          if (tab >= 0) { setShopTag(SHOP_TABS[tab]); return; }
          const items = itemsWithTag(state.shopTag);
          const k = items.findIndex((item, n) => inRect(p.x, p.y, cardRect(n), 3));
          if (k >= 0) tryBuy(items[k].id);
        }
        return;
      }
      for (let s = 0; s < SLOTS; s++) {
        if (inRect(p.x, p.y, slotRect(s), 6)) { selectSlot(s === state.slot ? -1 : s); return; }
      }
      if (p.y >= ZY - 8) { selectSlot(-1); return; } // empty floor or the info strip
      closeZoom();
      return;
    }
    const tab = tabAt(p);
    if (tab >= 0) { setFloor(tab); return; }
    if (state.ftue === "done" && p.y >= PANEL_TOP && inRect(p.x, p.y, ALBUM_BTN, 8)) { openAlbum(); return; }
    if (state.ftue === "done" && p.y >= PANEL_TOP && inRect(p.x, p.y, SETTINGS_BTN, 8)) { openSettings(); return; }
    const bx = p.x / SCALE;
    const by = p.y / SCALE;
    if (tapEvent(bx, by)) return;
    if (onSite()) {
      if (inRect(p.x, p.y, BUILD_BTN, 10) && state.stars >= floorCount() + 1) tryBuildFloor();
      return;
    }
    // coins first: they are small and time-limited
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      if (i >= state.rooms.length || !state.rooms[i].coin) continue;
      const pos = coinWorld(i);
      if (Math.abs(bx - pos.x) <= 9 && Math.abs(by - pos.y) <= 9) { tryCollect(i); return; }
    }
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      const room = state.rooms[i];
      if (!room || !room.tenant || !room.tenant.complaint) continue;
      const r = roomRect(i);
      const b = bubbleLocal(i);
      if (Math.abs(bx - (r.x + b.x)) <= 10 && Math.abs(by - (r.y + b.y)) <= 10) { tapComplaint(i); return; }
    }
    const tenant = queueTenantAt(bx, by);
    if (tenant) {
      const lift = event.pointerType === "touch" ? 12 : 4;
      state.drag = { tenant, x: bx, y: by, lift, pointerId: event.pointerId };
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ok */ }
      sfx.pick();
      haptic("tap");
      return;
    }
    const roomIndex = roomAt(bx, by);
    if (roomIndex < 0) return;
    if (!state.rooms[roomIndex].open) tryUnlock(roomIndex);
    else openZoom(roomIndex);
  }

  // Mouse cursor hints on PC: grab over a waiting tenant, pointer over anything tappable.
  let cursor = "";
  function cursorFor(p) {
    if (state.drag) return "grabbing";
    if (state.screen === "menu") {
      if (state.albumOpen || state.board || state.settings) return "pointer";
      return [PLAY_BTN, MENU_SETTINGS, MENU_SOUND, MENU_ALBUM, MENU_BOARD].some((b) => inRect(p.x, p.y, b, 6)) ? "pointer" : "default";
    }
    if (state.screen !== "play") return "default";
    if (state.settings || state.cards.length || state.results || state.starUp || state.albumOpen) return "pointer";
    if (state.rush) return "crosshair";
    if (state.zoom >= 0) return "pointer";
    const bx = p.x / SCALE;
    const by = p.y / SCALE;
    if (queueTenantAt(bx, by)) return "grab";
    if (roomAt(bx, by) >= 0 || tabAt(p) >= 0 || (onSite() && inRect(p.x, p.y, BUILD_BTN, 10))) return "pointer";
    if (p.y >= PANEL_TOP && (inRect(p.x, p.y, ALBUM_BTN, 8) || inRect(p.x, p.y, SETTINGS_BTN, 8))) return "pointer";
    return "default";
  }
  function updateCursor(event) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    const next = cursorFor(toCanvas(event));
    if (next !== cursor) { cursor = next; canvas.style.cursor = next; }
  }

  function onPointerMove(event) {
    updateCursor(event);
    if (state.swipe && event.pointerId === state.swipe.pointerId) {
      const p = toCanvas(event);
      const bx = p.x / SCALE;
      const by = p.y / SCALE;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - state.swipe.x, by - state.swipe.y) / 3));
      for (let k = 1; k <= steps && state.swipe; k++) {
        rushCollectAt(state.swipe.x + ((bx - state.swipe.x) * k) / steps, state.swipe.y + ((by - state.swipe.y) * k) / steps);
      }
      if (state.swipe) { state.swipe.x = bx; state.swipe.y = by; }
      return;
    }
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const p = toCanvas(event);
    state.drag.x = p.x / SCALE;
    state.drag.y = p.y / SCALE;
    // hold a tenant over a floor arrow to move them up or down a floor
    const tab = tabAt({ x: p.x, y: p.y - state.drag.lift * SCALE });
    if (tab >= 0 && tab < floorCount() && state.time - state.floorSwitchAt > 0.7) setFloor(tab);
    state.hoverRoom = roomAt(state.drag.x, state.drag.y - state.drag.lift, 3);
  }

  function endDrag(event, cancelled) {
    if (state.swipe && (!event || event.pointerId === state.swipe.pointerId)) state.swipe = null;
    if (!state.drag || (event && event.pointerId !== state.drag.pointerId)) return;
    const drag = state.drag;
    state.drag = null;
    const roomIndex = cancelled ? -1 : roomAt(drag.x, drag.y - drag.lift, 3);
    state.hoverRoom = -1;
    if (roomIndex < 0) return;
    const room = state.rooms[roomIndex];
    if (!room.open) {
      toast(t("needCoins", { n: roomUnlockCost(room, cfg) }), C.red);
      sfx.no();
    } else {
      tryMoveIn(drag.tenant, roomIndex);
    }
  }

  function onKeyDown(event) {
    if (isEdit || event.ctrlKey || event.metaKey || event.altKey) return;
    ensureAudio();
    if (state.settings) {
      if (event.key === "Escape") { state.settings = state.settings === "lang" ? "main" : null; sfx.swoosh(); }
      const d = state.settings === "lang" ? "12345".indexOf(event.key) : -1;
      if (d >= 0 && event.key.length === 1) setLanguage(LANGS[d]);
      return;
    }
    if (state.screen === "menu" && state.board) {
      if (state.board.age > 0.3 && ["Enter", " ", "Escape", "l", "L"].includes(event.key)) { event.preventDefault(); closeBoard(); }
      return;
    }
    if (state.screen === "menu" && (event.key === "l" || event.key === "L")) { openBoard(); return; }
    if (state.screen === "play" && state.cards.length) {
      if (event.key === "Enter" || event.key === " " || event.key === "Escape") { event.preventDefault(); collectCard(); }
      return;
    }
    if (state.screen === "menu" && state.albumOpen) {
      if (event.key === "Enter" || event.key === " " || event.key === "Escape" || event.key === "a" || event.key === "A") { event.preventDefault(); closeAlbum(); }
      return;
    }
    if (state.screen === "menu" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.screen === "menu" && (event.key === "a" || event.key === "A")) { openAlbum(); return; }
    if ((state.screen === "menu" || state.screen === "play") && (event.key === "o" || event.key === "O")) { openSettings(); return; }
    if ((state.screen === "menu" || state.screen === "play") && (event.key === "m" || event.key === "M")) { toggleSound(); return; }
    if (state.screen !== "play") return;
    if (state.results) {
      if (state.results.age > 0.6 && (event.key === "Enter" || event.key === " " || event.key === "Escape")) { event.preventDefault(); closeResults(); }
      return;
    }
    if (state.starUp) {
      if (state.starUp.age < 1.2) return;
      if (event.key === "Enter" || event.key === " " || event.key === "Escape") { event.preventDefault(); closeStarUp(); }
      else if ((event.key === "s" || event.key === "S") && lib.share) shareRating();
      return;
    }
    if (state.albumOpen) {
      if (event.key === "Enter" || event.key === " " || event.key === "Escape" || event.key === "a" || event.key === "A") { event.preventDefault(); closeAlbum(); }
      return;
    }
    if (state.rush) {
      // keyboard rush: each press of Space / C picks up one coin on the shown floor
      if (event.key === " " || event.key === "c" || event.key === "C") {
        event.preventDefault();
        const coin = state.rush.banner <= 0.4 && state.rush.coins.find((c) => floorOf(c.room) === state.floor && c.t >= 0.6);
        if (coin) collectRushCoin(coin);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") { event.preventDefault(); setFloor(state.floor + 1); }
      else if (event.key === "ArrowDown" || event.key === "PageDown") { event.preventDefault(); setFloor(state.floor - 1); }
      return;
    }
    if (event.key === "c" || event.key === "C") {
      for (let i = 0; i < state.rooms.length; i++) tryCollect(i);
      return;
    }
    if (event.key === "f" || event.key === "F") {
      const order = state.zoom >= 0 ? [state.zoom] : state.rooms.map((room, i) => i).filter((i) => floorOf(i) === state.floor);
      const i = order.find((k) => state.rooms[k].tenant && state.rooms[k].tenant.complaint);
      if (i !== undefined) tapComplaint(i);
      return;
    }
    if (state.zoom >= 0) {
      const room = state.rooms[state.zoom];
      if (event.key === "Escape") {
        if (state.slot >= 0) selectSlot(-1);
        else closeZoom();
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete" || event.key === "s" || event.key === "S") {
        event.preventDefault();
        if (state.slot >= 0 && room.furniture[state.slot]) trySell();
        return;
      }
      const shopOpen = state.slot >= 0 && !room.furniture[state.slot];
      if (shopOpen && (event.key === "Tab" || event.key === "q" || event.key === "Q" || event.key === "e" || event.key === "E")) {
        event.preventDefault();
        const step = event.key === "q" || event.key === "Q" || (event.key === "Tab" && event.shiftKey) ? -1 : 1;
        const k = SHOP_TABS.indexOf(state.shopTag);
        setShopTag(SHOP_TABS[(k + step + SHOP_TABS.length) % SHOP_TABS.length]);
        return;
      }
      const d = event.key.length === 1 ? "123456".indexOf(event.key) : -1;
      if (d < 0) return;
      if (shopOpen) {
        const items = itemsWithTag(state.shopTag);
        if (items[d]) tryBuy(items[d].id);
      } else if (d < SLOTS) selectSlot(d);
      return;
    }
    if (event.key === "Escape") { openSettings(); return; } // Esc with nothing open: settings (pauses)
    if (event.key === "ArrowUp" || event.key === "PageUp") { event.preventDefault(); setFloor(state.floor + 1); return; }
    if (event.key === "ArrowDown" || event.key === "PageDown") { event.preventDefault(); setFloor(state.floor - 1); return; }
    if ((event.key === "a" || event.key === "A") && state.ftue === "done") { openAlbum(); return; }
    if ((event.key === "b" || event.key === "B" || event.key === "Enter") && onSite()) { tryBuildFloor(); return; }
    const n = ["1", "2", "3", "4"].indexOf(event.key);
    if (n < 0) return;
    const i = state.floor * ROOMS_PER_FLOOR + n;
    if (i >= state.rooms.length) return;
    const room = state.rooms[i];
    if (!room.open) { tryUnlock(i); return; }
    const ready = state.queue.find(isReady);
    if (ready && !room.tenant) tryMoveIn(ready, i);
    else openZoom(i);
  }

  if (!isEdit) {
    listen(canvas, "pointerdown", onPointerDown);
    listen(window, "pointermove", onPointerMove);
    listen(window, "pointerup", (e) => endDrag(e, false));
    listen(window, "pointercancel", (e) => endDrag(e, true));
    listen(window, "keydown", onKeyDown);
    listen(window, "blur", () => endDrag(null, true));
    listen(canvas, "wheel", (event) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || event.altKey) return; // pinch-zoom / browser shortcuts
      if (state.screen !== "play" || state.zoom >= 0 || state.results || state.starUp || state.albumOpen || state.settings || state.cards.length || state.board) return;
      if (Math.abs(event.deltaY) < 4 || state.time - state.floorSwitchAt < 0.3) return;
      setFloor(state.floor + (event.deltaY < 0 ? 1 : -1));
    }, { passive: false });
  }
  listen(window, "resize", fit);
  fit();

  function fit() {
    const box = canvas.parentElement || document.body;
    const bw = box.clientWidth || window.innerWidth;
    const bh = box.clientHeight || window.innerHeight;
    const s = Math.min(bw / CW, bh / CH);
    canvas.style.width = Math.floor(CW * s) + "px";
    canvas.style.height = Math.floor(CH * s) + "px";
  }

  // ---- update ----
  function pickTarget(tenant) {
    // the aisle between the back-wall row and the front row of furniture
    tenant.tx = 14 + rng() * 48;
    tenant.ty = 43 + rng() * 13;
  }

  function update(dt) {
    state.time += dt;
    configTimer += dt;
    if (configTimer > 1) {
      configTimer = 0;
      cfg = readConfig(window.gameConfig);
      t = makeT(strings(), lang);
    }
    if (state.toast) {
      state.toast.life -= dt;
      if (state.toast.life <= 0) state.toast = null;
    }
    state.floats = state.floats.filter((f) => (f.life -= dt) > 0);
    for (const f of state.floats) f.y -= dt * 14;
    state.puffs = state.puffs.filter((p) => (p.life -= dt) > 0);
    for (const p of state.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g === undefined ? 60 : p.g) * dt; if (p.g !== undefined && p.g < 10) p.vx *= 1 - 3 * dt; }
    for (const f of state.flyers) f.t += dt / f.dur;
    if (state.flyers.length && state.flyers[0].t >= 1) {
      state.flyers = state.flyers.filter((f) => f.t < 1);
      state.coinShake = Math.max(state.coinShake, 0.15);
      sfx.tick();
    }
    if (state.squash && (state.squash.t += dt) > 0.22) state.squash = null;
    if (state.flash && (state.flash.life -= dt) <= 0) state.flash = null;
    updateMusic();
    state.coinShake = Math.max(0, state.coinShake - dt);
    if (state.shopShake && (state.shopShake.life -= dt) <= 0) state.shopShake = null;
    if (state.slotFx && (state.slotFx.life -= dt) <= 0) state.slotFx = null;
    state.heartFlash = state.heartFlash.map((f) => (f && (f.life -= dt) > 0 ? f : null));
    for (const leaver of state.leavers) {
      const target = leaver.path[0];
      const dx = target.x - leaver.x;
      const dy = target.y - leaver.y;
      const dist = Math.hypot(dx, dy);
      const step = 34 * dt;
      leaver.walk += dt;
      if (dist <= step) { leaver.x = target.x; leaver.y = target.y; leaver.path.shift(); } else { leaver.x += (dx / dist) * step; leaver.y += (dy / dist) * step; }
      leaver.dir = dx < 0 ? -1 : 1;
    }
    state.leavers = state.leavers.filter((leaver) => leaver.path.length > 0);

    if (state.screen === "loading") state.tipIndex += dt / 2.2;
    if (state.board) state.board.age += dt;
    if (state.cards.length) state.cards[0].age += dt;
    if (state.screen === "menu") for (const room of state.rooms) if (room.tenant) walkTenant(room.tenant, dt);
    if (state.screen !== "play" || isEdit) return;

    if (state.results) state.results.age += dt;
    if (state.starUp) state.starUp.age += dt;
    if (state.rush) {
      const rush = state.rush;
      rush.banner = Math.max(0, rush.banner - dt);
      for (const coin of rush.coins) coin.t = Math.min(1, coin.t + dt * 2.2);
      if (rush.banner <= 0.4) {
        rush.time -= dt;
        if (rush.time <= 0) endRush();
      }
    }
    const paused = !!(state.rush || state.results || state.starUp || state.albumOpen || state.settings || state.cards.length || state.board);
    if (state.ftue === "done") {
      saveTimer += dt;
      if (saveTimer >= 6) saveGame();
      if (state.dailyPending) { state.dailyPending = false; queueDaily(); }
      if (!paused) updateGuest(dt);
    }
    if (!paused && state.ftue === "done") checkStars();
    if (!paused && state.ftue === "done") {
      const week = rentDayStep(state.week, dt, cfg);
      if (week === "warn") sfx.warn();
      else if (week === "start") startRentDay();
    }

    if (!paused && state.ftue === "done" && state.zoom < 0) updateEvents(dt);
    if (!paused && arrivalStep(state.arrival, state.boom > 0 ? dt * 2 : dt, cfg)) {
      const tenant = makeTenant(rng, state.nextId++, budgetBonus(state.rooms, cfg), state.stars);
      if (state.boom > 0) tenant.budget = Math.round(tenant.budget * (1 + cfg.boomBudget));
      addTenantToQueue(tenant);
    }

    for (const tenant of state.queue) {
      if (state.drag && state.drag.tenant === tenant) continue;
      const diff = QUEUE_X[tenant.slot] - tenant.x;
      if (Math.abs(diff) > 0.5) {
        tenant.x += Math.sign(diff) * Math.min(Math.abs(diff), 60 * dt);
        tenant.walk += dt;
      } else {
        tenant.x = QUEUE_X[tenant.slot];
      }
    }

    if (state.ftue === "fixwait" && state.zoom < 0) {
      state.ftueTimer += dt;
      const room = state.rooms[0];
      if (!room.tenant) state.ftue = "done";
      else if (state.ftueTimer > 1.2) {
        room.tenant.complaint = { type: "leak", age: 0 };
        onMoodEvent(0, { kind: "complain", type: "leak" });
        state.ftue = "fix";
      }
    }

    state.rooms.forEach((room, i) => {
      if (state.ftue === "done" && !paused) {
        const env = room.tenant ? { dislikes: neighbourMood(state.rooms, i, room.tenant.type).dislikes } : {};
        const mood = moodStep(room, dt, cfg, rng, env);
        if (mood) onMoodEvent(i, mood);
      }
      const event = paused || isDark(i) ? null : roomCoinStep(room, dt, cfg);
      const shown = floorOf(i) === state.floor && state.zoom < 0;
      if (event && event.kind === "pop") {
        if (shown) addPuff(coinWorld(i).x, coinWorld(i).y, C.gold);
        sfx.pop();
      } else if (event && event.kind === "auto") {
        state.coins += event.value;
        if (event.value > 0 && shown) addFloat(coinWorld(i).x, coinWorld(i).y, "+" + event.value, C.creamDark);
      }
      if (room.tenant && floorOf(i) === state.floor) walkTenant(room.tenant, dt); // off-screen tenants stand still
    });
  }

  function walkTenant(tenant, dt) {
    tenant.happy = Math.max(0, tenant.happy - dt);
    if (tenant.complaint) return; // stands still with the bubble until it is sorted
    if (tenant.pause > 0) {
      tenant.pause -= dt;
      return;
    }
    const dx = tenant.tx - tenant.rx;
    const dy = tenant.ty - tenant.ry;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      tenant.pause = 1 + rng() * 2.5;
      pickTarget(tenant);
      return;
    }
    const step = Math.min(dist, 14 * dt);
    tenant.rx += (dx / dist) * step;
    tenant.ry += (dy / dist) * step;
    if (Math.abs(dx) > 0.5) tenant.dir = Math.sign(dx);
    tenant.walkT += dt;
  }

  // ---- draw: one room into its own small canvas (used by the floor view and the zoom view) ----
  function drawTenantSprite(g, tenant, feetX, feetY, frame, dir = 1) {
    const img = sprites.tenants[tenant.type][tenant.look][frame];
    g.fillStyle = "rgba(43,29,46,0.3)";
    g.fillRect(Math.round(feetX) - 6, Math.round(feetY) - 1, 12, 2);
    const x = Math.round(feetX - TENANT_W / 2);
    const y = Math.round(feetY) - TENANT_H;
    if (dir < 0) {
      g.save(); g.translate(x + TENANT_W, y); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
    } else {
      g.drawImage(img, x, y);
    }
    if (tenant.special) drawCrown(g, Math.round(feetX), y);
  }

  // Special guest: a little gold crown on the head and a twinkle that circles it.
  function drawCrown(g, cx, top) {
    const rows = [".k.k.k.", "kykykyk", "kyyryyk", "kkkkkkk"];
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const col = { k: C.ink, y: C.yellow, r: C.red }[row[c]];
        if (col) { g.fillStyle = col; g.fillRect(cx - 3 + c, top - 3 + r, 1, 1); }
      }
    });
    if (!Q().sparkles) return;
    const a = state.time * 3;
    g.fillStyle = Math.floor(state.time * 6) % 2 ? C.white : C.yellow;
    g.fillRect(Math.round(cx + Math.cos(a) * 9), Math.round(top + 6 + Math.sin(a) * 5), 1, 1);
  }

  function drawHearts(g, x, y, mood, flash) {
    const blink = flash && Math.floor(state.time * 12) % 2 === 0;
    for (let h = 0; h < 5; h++) {
      const lit = h < mood;
      const changed = flash && (flash.up ? h === mood - 1 : h === mood);
      g.fillStyle = changed && blink ? C.white : lit ? C.red : C.plum;
      const hx = x + h * 6;
      g.fillRect(hx, y, 2, 1); g.fillRect(hx + 3, y, 2, 1); g.fillRect(hx, y + 1, 5, 2); g.fillRect(hx + 1, y + 3, 3, 1); g.fillRect(hx + 2, y + 4, 1, 1);
    }
  }

  function plate(g, x, y, icon, text, textColor = C.woodDark) {
    const iw = icon ? icon.width : 0;
    const w = (icon ? iw + 4 : 2) + digitsWidth(text) + 2;
    g.fillStyle = C.ink; g.fillRect(x, y, w + 2, 10);
    g.fillStyle = C.cream; g.fillRect(x + 1, y + 1, w, 8);
    if (icon) g.drawImage(icon, x + 2, y + Math.max(1, Math.floor((10 - icon.height + 1) / 2)));
    drawDigits(g, text, x + (icon ? iw + 5 : 3), y + 3, textColor);
    return w + 2;
  }

  // Small 5x5 coin for price plates, so the icon sits inside the plate with a clear gap before the digits.
  function buildMiniCoin() {
    const { canvas: c, ctx: g } = makeCanvas(5, 5);
    const rows = [".kkk.", "kwyok", "kyyok", "kyook", ".kkk."];
    const col = { k: C.ink, y: C.yellow, w: C.white, o: C.gold };
    rows.forEach((row, r) => { for (let x = 0; x < 5; x++) if (col[row[x]]) { g.fillStyle = col[row[x]]; g.fillRect(x, r, 1, 1); } });
    return c;
  }

  // Room sign: the wish icons its furniture covers, then the rent (coin icon when there is no tag).
  function tagPlate(g, x, y, tags, text) {
    const icons = tags.length ? tags.slice(0, 3).map((tag) => sprites.wishes[tag]) : [sprites.coins[0]];
    const w = 2 + icons.length * 8 + digitsWidth(text) + 2;
    g.fillStyle = C.ink; g.fillRect(x, y, w + 2, 10);
    g.fillStyle = C.cream; g.fillRect(x + 1, y + 1, w, 8);
    icons.forEach((icon, k) => g.drawImage(icon, x + 2 + k * 8, y + 1, 7, 7));
    drawDigits(g, text, x + 2 + icons.length * 8 + 1, y + 3, C.woodDark);
  }

  // An item standing on its slot anchor (bottom centre), with a soft contact shadow.
  function drawFurnitureAt(g, id, ax, ay) {
    const [w, h] = FURN_SIZE[id];
    const x = Math.round(ax - w / 2);
    g.fillStyle = "rgba(43,29,46,0.28)";
    g.fillRect(x + 1, ay - 2, w - 2, 3);
    g.drawImage(sprites.furniture[id], x, ay - h);
  }

  function renderRoom(i) {
    const room = state.rooms[i];
    const g = roomCanvas(i).ctx;
    g.clearRect(0, 0, ROOM_W, ROOM_H);
    if (!room.open) {
      g.drawImage(sprites.rooms.locked, 0, 0);
      const cx = 38;
      const cy = 40;
      g.fillStyle = C.ink; g.fillRect(cx - 7, cy - 1, 14, 12); g.fillRect(cx - 5, cy - 7, 10, 2); g.fillRect(cx - 5, cy - 7, 2, 7); g.fillRect(cx + 3, cy - 7, 2, 7);
      g.fillStyle = C.yellow; g.fillRect(cx - 6, cy, 12, 10);
      g.fillStyle = C.ink; g.fillRect(cx - 1, cy + 3, 2, 4);
      const label = String(roomUnlockCost(room, cfg));
      if (!miniCoin) miniCoin = buildMiniCoin();
      const pw = miniCoin.width + 4 + digitsWidth(label) + 4;
      plate(g, Math.round(cx - pw / 2), cy + 14, miniCoin, label);
      return;
    }
    g.drawImage(sprites.rooms[room.theme], 0, 0);
    // furniture and the tenant, drawn back to front so nearer things overlap farther ones
    const tenant = room.tenant;
    const layers = [];
    room.furniture.forEach((id, s) => { if (id && sprites.furniture[id]) layers.push({ y: FSLOTS[s].y, s, id }); });
    if (tenant) layers.push({ y: tenant.ry, tenant: true });
    layers.sort((a, b) => a.y - b.y);
    for (const layer of layers) {
      if (!layer.tenant) { drawFurnitureAt(g, layer.id, FSLOTS[layer.s].x, FSLOTS[layer.s].y); continue; }
      const happy = tenant.happy > 0 || (state.rush && tenant.mood >= 3);
      const sad = tenant.complaint || tenant.mood <= 2;
      const still = tenant.complaint || tenant.pause > 0;
      const frame = happy ? 3 : still ? (sad ? 4 : 0) : 1 + (Math.floor(tenant.walkT * 6) % 2);
      const hop = happy ? Math.abs(Math.round(Math.sin(state.time * 12) * 2)) : 0;
      drawTenantSprite(g, tenant, tenant.rx, tenant.ry - hop, frame, tenant.complaint ? 1 : tenant.dir);
    }
    tagPlate(g, 2, 2, roomTags(room), String(roomRent(room, cfg)));
    if (tenant) {
      g.fillStyle = C.ink; g.fillRect(ROOM_W - 33, 2, 32, 7);
      drawHearts(g, ROOM_W - 32, 3, tenant.mood, state.heartFlash[i]);
    }
    if (room.coin) {
      const c = coinLocal(i);
      const fading = room.coin.age > cfg.autoCollectAfter - 3;
      if (!(fading && Math.floor(state.time * 10) % 2)) {
        g.fillStyle = "rgba(43,29,46,0.35)"; g.fillRect(c.x - 4, c.y + 6, 9, 2);
        g.drawImage(sprites.coins[Math.floor(state.time * 8) % 4], c.x - 4, c.y - 4);
      }
    }
    const ev = state.event;
    if (ev && ev.room === i && ev.kind === "birthday") drawCake(g, ev);
    if (ev && ev.room === i && ev.kind === "roach") drawRoach(g, ev);
    if (tenant && tenant.complaint) drawComplaintBubble(g, i, tenant);
    if (state.rush) drawRushCoins(g, i);
  }

  // A brown cockroach with wiggling legs and feelers, a white glint and a "!" so it stands out on any floor.
  function drawRoach(g, ev) {
    const x = Math.round(ev.x);
    const y = Math.round(ev.y);
    const d = ev.dir;
    const w = Math.floor(state.time * 16) % 2;
    g.fillStyle = "rgba(43,29,46,0.35)"; g.fillRect(x - 5, y + 3, 11, 2);
    g.fillStyle = C.ink;
    for (const lx of [-3, 0, 3]) { g.fillRect(x + lx + (w ? 1 : 0), y - 4, 1, 2); g.fillRect(x + lx + (w ? 0 : 1), y + 2, 1, 2); }
    g.fillRect(x - 5, y - 2, 11, 5);
    g.fillRect(x - 4, y - 3, 9, 7);
    g.fillStyle = "#7a4526"; g.fillRect(x - 4, y - 2, 9, 5);
    g.fillStyle = "#a8653a"; g.fillRect(x - 3, y - 2, 3, 1);
    g.fillStyle = C.white; g.fillRect(x - 2, y - 1, 1, 1);
    g.fillStyle = C.ink; g.fillRect(x, y - 2, 1, 5);
    const hx = d > 0 ? x + 6 : x - 8;
    g.fillRect(hx, y - 1, 3, 3);
    const fx = d > 0 ? x + 9 : x - 10;
    g.fillRect(fx, y - 2 - w, 1, 1); g.fillRect(fx + d, y - 3, 1, 1); g.fillRect(fx, y + 2 + w, 1, 1); g.fillRect(fx + d, y + 3, 1, 1);
    drawAlert(g, x, y - 11);
  }

  // Birthday: a two-layer cake with a candle on the rug, balloons tied to the back wall.
  function drawCake(g, ev) {
    const bob = Math.round(Math.sin(state.time * 3));
    for (const [bx, color] of [[34, C.red], [42, C.blue]]) {
      const by = 3 + bob + (bx === 42 ? 2 : 0);
      g.fillStyle = C.ink; g.fillRect(bx - 1, by, 7, 8); g.fillRect(bx, by - 1, 5, 10);
      g.fillStyle = color; g.fillRect(bx, by, 5, 8);
      g.fillStyle = C.white; g.fillRect(bx + 1, by + 1, 1, 2);
      g.fillStyle = C.ink; g.fillRect(bx + 2, by + 9, 1, 6);
    }
    const x = CAKE.x;
    const y = CAKE.y;
    const blink = ev.time < 3 && Math.floor(state.time * 6) % 2;
    g.fillStyle = "rgba(43,29,46,0.3)"; g.fillRect(x - 7, y - 1, 14, 2);
    g.fillStyle = C.ink; g.fillRect(x - 7, y - 3, 14, 3); g.fillRect(x - 6, y - 10, 12, 8); g.fillRect(x - 4, y - 14, 8, 5);
    g.fillStyle = C.white; g.fillRect(x - 6, y - 2, 12, 1);
    g.fillStyle = blink ? C.white : "#e98aa0"; g.fillRect(x - 5, y - 9, 10, 6);
    g.fillStyle = C.cream; g.fillRect(x - 5, y - 9, 10, 2); g.fillRect(x - 3, y - 13, 6, 4);
    g.fillStyle = C.red; g.fillRect(x - 4, y - 6, 1, 1); g.fillRect(x, y - 5, 1, 1); g.fillRect(x + 3, y - 6, 1, 1);
    g.fillStyle = C.blue; g.fillRect(x, y - 18, 1, 4);
    g.fillStyle = Math.floor(state.time * 8) % 2 ? C.yellow : C.gold; g.fillRect(x, y - 20, 1, 2);
    if (!blink) drawAlert(g, x + 10, y - 20);
  }

  // World-level event art: dark rooms and the sparking fuse box during a power cut, the parcel.
  function drawWorldEvents(g) {
    const ev = state.event;
    if (!ev) return;
    if (ev.kind === "outage" && ev.floor === state.floor) {
      const flicker = Math.floor(state.time * 9) % 7 === 0;
      g.fillStyle = flicker ? "rgba(15,10,35,0.4)" : "rgba(15,10,35,0.62)";
      for (let k = 0; k < ROOMS_PER_FLOOR; k++) {
        const i = ev.floor * ROOMS_PER_FLOOR + k;
        if (i >= state.rooms.length) continue;
        const r = roomRect(i);
        g.fillRect(r.x, r.y, r.w, r.h);
      }
      const x = Math.round(FUSE.x);
      const y = Math.round(FUSE.y);
      const shake = ev.time < 4 ? (Math.floor(state.time * 20) % 2 ? 1 : -1) : 0;
      g.fillStyle = C.ink; g.fillRect(x - 6 + shake, y - 7, 12, 14);
      g.fillStyle = C.stone; g.fillRect(x - 5 + shake, y - 6, 10, 12);
      g.fillStyle = C.roadLight; g.fillRect(x - 4 + shake, y - 5, 8, 2);
      g.fillStyle = C.red; g.fillRect(x - 3 + shake, y - 1, 2, 4);
      g.fillStyle = C.ink; g.fillRect(x + 1 + shake, y - 1, 2, 4);
      if (Math.floor(state.time * 10) % 2) {
        g.fillStyle = C.yellow;
        g.fillRect(x + 6, y - 9, 1, 3); g.fillRect(x + 7, y - 7, 2, 1); g.fillRect(x - 8, y + 4, 2, 1); g.fillRect(x - 9, y + 5, 1, 2);
      }
      drawAlert(g, x, y - 17);
    }
    if (ev.kind === "parcel") {
      const x = Math.round(PARCEL.x);
      const hop = Math.round(Math.abs(Math.sin(state.time * 6)) * 2);
      const y = Math.round(PARCEL.y) - hop;
      g.fillStyle = "rgba(43,29,46,0.3)"; g.fillRect(x - 6, Math.round(PARCEL.y), 12, 2);
      g.fillStyle = C.ink; g.fillRect(x - 7, y - 10, 14, 11);
      g.fillStyle = "#c99a62"; g.fillRect(x - 6, y - 9, 12, 9);
      g.fillStyle = "#e2b980"; g.fillRect(x - 6, y - 9, 12, 2);
      g.fillStyle = C.red; g.fillRect(x - 1, y - 9, 2, 9); g.fillRect(x - 6, y - 5, 12, 2);
      g.fillStyle = C.yellow; g.fillRect(x - 2, y - 12, 2, 2); g.fillRect(x + 1, y - 12, 2, 2);
      if (!(ev.time < 3 && Math.floor(state.time * 6) % 2)) drawAlert(g, x, y - 20);
    }
  }

  // Bouncing "!" bubble.
  function drawAlert(g, x, y) {
    const bob = Math.round(Math.sin(state.time * 7));
    g.fillStyle = C.ink; g.fillRect(x - 4, y - 5 + bob, 9, 10);
    g.fillStyle = C.yellow; g.fillRect(x - 3, y - 4 + bob, 7, 8);
    g.fillStyle = C.ink; g.fillRect(x, y - 3 + bob, 1, 4); g.fillRect(x, y + 2 + bob, 1, 1);
  }

  function drawRushCoins(g, i) {
    state.rush.coins.forEach((coin, k) => {
      if (coin.room !== i || coin.t < 0) return;
      const pos = rushCoinPos(coin);
      const x = Math.round(pos.x);
      const y = Math.round(pos.y);
      g.fillStyle = "rgba(43,29,46,0.35)";
      g.fillRect(Math.round(coin.sx + (coin.x - coin.sx) * coin.t) - 4, Math.round(coin.sy + (coin.y - coin.sy) * coin.t) + 4, 9, 2);
      g.drawImage(sprites.coins[Math.floor(state.time * 8 + k) % 4], x - 4, y - 4);
      if (coin.tip && Math.floor(state.time * 6 + k) % 2) {
        g.fillStyle = C.white;
        g.fillRect(x + 4, y - 6, 1, 3); g.fillRect(x + 3, y - 5, 3, 1);
        g.fillRect(x - 6, y + 1, 1, 3); g.fillRect(x - 7, y + 2, 3, 1);
      }
    });
  }

  // White bubble with the complaint icon and a bar that runs out (red and shaking near the end).
  function drawComplaintBubble(g, i, tenant) {
    const complaint = tenant.complaint;
    const b = bubbleLocal(i);
    const left = state.ftue === "fix" ? 1 : Math.max(0, 1 - complaint.age / cfg.complaintTimeout);
    const urgent = left < 0.3;
    const bob = Math.round(Math.sin(state.time * 5 + i) * 1);
    const jitter = urgent ? (Math.floor(state.time * 20) % 2 ? 1 : -1) : 0;
    const x = b.x - 7 + jitter;
    const y = b.y - 7 + bob;
    g.fillStyle = C.ink; g.fillRect(x, y + 1, 15, 12); g.fillRect(x + 1, y, 13, 14); g.fillRect(x + 6, y + 14, 3, 2);
    g.fillStyle = urgent ? "#ffe1dc" : C.white; g.fillRect(x + 1, y + 1, 13, 12); g.fillRect(x + 7, y + 13, 1, 2);
    const icon = complaint.type === "wish" ? sprites.wishes[tenant.wish] : sprites.complaints[complaint.type];
    if (icon) g.drawImage(icon, x + 4, y + 2);
    if (complaint.type === "wish") { g.fillStyle = C.red; g.fillRect(x + 12, y + 2, 1, 4); g.fillRect(x + 12, y + 7, 1, 1); }
    g.fillStyle = C.creamDark; g.fillRect(x + 2, y + 10, 11, 2);
    g.fillStyle = left > 0.6 ? C.green : left > 0.3 ? C.yellow : C.red;
    g.fillRect(x + 2, y + 10, Math.max(1, Math.round(11 * left)), 2);
  }

  function roomHighlight(g, i, r) {
    if (!state.drag || state.hoverRoom !== i) return;
    const match = matchRoom(state.drag.tenant, state.rooms[i], cfg);
    const color = match === "green" ? C.green : match === "yellow" ? C.yellow : match === "red" ? C.red : null;
    if (!color) return;
    const k = 2 + (Math.floor(state.time * 8) % 2);
    g.fillStyle = color;
    g.fillRect(r.x, r.y, r.w, k); g.fillRect(r.x, r.y + r.h - k, r.w, k);
    g.fillRect(r.x, r.y, k, r.h); g.fillRect(r.x + r.w - k, r.y, k, r.h);
  }

  // Heart / bolt on the wall between neighbours who get on / clash; while dragging, the same icons
  // over each free room show how the dragged tenant would get on there.
  function drawNeighbourLinks(g) {
    const base = state.floor * ROOMS_PER_FLOOR;
    const bob = Math.round(Math.sin(state.time * 5));
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = base + slot;
      if (i >= state.rooms.length || !state.rooms[i].tenant) continue;
      for (const k of neighbourRooms(i, state.rooms.length)) {
        if (k < i || !state.rooms[k].tenant) continue;
        const rel = relation(state.rooms[i].tenant.type, state.rooms[k].tenant.type);
        if (!rel) continue;
        const a = roomRect(i);
        const b = roomRect(k);
        const across = a.y === b.y;
        const x = across ? CORRIDOR.x + CORRIDOR.w / 2 : a.x + ROOM_W / 2;
        const y = across ? a.y + 30 : a.y + ROOM_H + 1;
        g.drawImage(sprites.relations[rel], Math.round(x - 4.5), Math.round(y - 4.5) + (rel === "like" ? bob : 0));
      }
    }
    if (!state.drag) return;
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = base + slot;
      const room = state.rooms[i];
      if (!room || !room.open || room.tenant) continue;
      const near = neighbourMood(state.rooms, i, state.drag.tenant.type);
      const icons = [];
      for (let n = 0; n < near.likes; n++) icons.push(sprites.relations.like);
      for (let n = 0; n < near.dislikes; n++) icons.push(sprites.relations.dislike);
      const r = roomRect(i);
      icons.forEach((icon, n) => g.drawImage(icon, Math.round(r.x + ROOM_W / 2 - icons.length * 5 + n * 10), r.y + 18 + bob));
    }
  }

  // ---- draw: the floor seen from above ----
  function drawBuilding(g) {
    // outer walls
    g.fillStyle = C.brickDark; g.fillRect(0, 22, W, BUILDING_BOTTOM - 22);
    g.fillStyle = C.brick; g.fillRect(0, 22, W, 3);
    g.fillStyle = C.brickLight; g.fillRect(0, 22, W, 1);
    // corridor: tiles, stairs at the top, entrance at the bottom
    const k = CORRIDOR;
    g.fillStyle = C.stone; g.fillRect(k.x, k.y, k.w, k.h + 4);
    g.fillStyle = C.creamDark;
    for (let y = k.y; y < k.y + k.h; y += 9) g.fillRect(k.x, y, k.w, 1);
    g.fillRect(k.x + 9, k.y, 1, k.h);
    for (let s = 0; s < 5; s++) {
      g.fillStyle = s % 2 ? C.woodDark : C.wood;
      g.fillRect(k.x + 1, k.y + s * 3, k.w - 2, 3);
    }
    g.fillStyle = C.ink; g.fillRect(k.x + 1, k.y + 15, k.w - 2, 1);
    // door gaps from rooms to the corridor
    for (const rowY of SLOT_Y) {
      g.fillStyle = C.woodDark;
      g.fillRect(79, rowY + 54, 2, 16);
      g.fillRect(99, rowY + 54, 2, 16);
    }
    // entrance mat and door frame
    g.fillStyle = C.ink; g.fillRect(k.x, BUILDING_BOTTOM - 4, 2, 4); g.fillRect(k.x + k.w - 2, BUILDING_BOTTOM - 4, 2, 4);
    g.fillStyle = C.red; g.fillRect(k.x + 3, BUILDING_BOTTOM - 1, k.w - 6, 5);
    g.fillStyle = C.brickLight; g.fillRect(k.x + 5, BUILDING_BOTTOM, k.w - 10, 3);
  }

  function drawConstruction(g, r) {
    g.fillStyle = C.plum; g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = C.ink;
    g.fillRect(r.x, r.y + r.h / 2 - 5, r.w, 10);
    g.fillStyle = C.yellow;
    for (let x = 0; x < r.w; x += 8) g.fillRect(r.x + x, r.y + r.h / 2 - 4, 4, 8);
    g.fillStyle = C.wood;
    g.fillRect(r.x + 6, r.y + 6, 2, r.h - 12); g.fillRect(r.x + r.w - 8, r.y + 6, 2, r.h - 12);
    g.fillRect(r.x + 6, r.y + 12, r.w - 12, 2); g.fillRect(r.x + 6, r.y + r.h - 14, r.w - 12, 2);
  }

  function drawOutside(g) {
    g.fillStyle = C.stone; g.fillRect(0, BUILDING_BOTTOM, W, 50);
    g.fillStyle = C.creamDark;
    for (let x = 0; x < W; x += 15) g.fillRect(x, BUILDING_BOTTOM + 4, 1, 46);
    for (let y = BUILDING_BOTTOM + 4; y < BUILDING_BOTTOM + 50; y += 12) g.fillRect(0, y, W, 1);
    g.fillStyle = C.ink; g.fillRect(0, 245, W, 1);
    g.fillStyle = C.grass; g.fillRect(0, 246, W, H - 246);
    g.fillStyle = C.grassDark;
    for (let x = 3; x < W; x += 9) g.fillRect(x, 249 + ((x * 5) % 4), 2, 2);
    // bushes and a mailbox by the entrance
    for (const bx of [2, 160]) {
      g.fillStyle = C.grassDark; g.fillRect(bx, BUILDING_BOTTOM + 2, 18, 12);
      g.fillStyle = C.green; g.fillRect(bx + 1, BUILDING_BOTTOM + 1, 16, 10);
      g.fillStyle = C.mint; g.fillRect(bx + 4, BUILDING_BOTTOM + 3, 3, 2); g.fillRect(bx + 11, BUILDING_BOTTOM + 5, 2, 2);
    }
    g.fillStyle = C.ink; g.fillRect(104, BUILDING_BOTTOM + 2, 9, 9);
    g.fillStyle = C.blue; g.fillRect(105, BUILDING_BOTTOM + 3, 7, 7);
    g.fillStyle = C.white; g.fillRect(106, BUILDING_BOTTOM + 5, 5, 1);
  }

  function drawBubble(g, tenant, x, headY) {
    const budget = String(tenant.budget);
    const bw = 20 + digitsWidth(budget) + 2;
    const bx = Math.round(x - bw / 2);
    const by = headY - 13;
    g.fillStyle = C.ink; g.fillRect(bx, by, bw, 11); g.fillRect(Math.round(x) - 1, by + 11, 3, 2);
    g.fillStyle = C.white; g.fillRect(bx + 1, by + 1, bw - 2, 9); g.fillRect(Math.round(x), by + 11, 1, 1);
    g.drawImage(sprites.wishes[tenant.wish], bx + 2, by + 2);
    g.drawImage(sprites.coins[0], bx + 9, by + 1);
    drawDigits(g, budget, bx + 19, by + 3, C.woodDark);
  }

  function drawQueue(g) {
    for (const tenant of state.queue) {
      if (state.drag && state.drag.tenant === tenant) continue;
      const walking = !isReady(tenant);
      const frame = walking ? 1 + (Math.floor(tenant.walk * 6) % 2) : 0;
      const bob = walking ? 0 : Math.round(Math.sin(state.time * 3 + tenant.id) * 0.6);
      drawTenantSprite(g, tenant, tenant.x, QUEUE_FEET_Y + bob, frame, walking ? -1 : 1);
      if (!walking) drawBubble(g, tenant, tenant.x, QUEUE_FEET_Y - TENANT_H + bob - (tenant.special ? 4 : 0));
    }
    if (state.drag) {
      const d = state.drag;
      const feetY = Math.round(d.y - d.lift + 8);
      drawTenantSprite(g, d.tenant, d.x, feetY, 1 + (Math.floor(state.time * 6) % 2));
      drawBubble(g, d.tenant, d.x, feetY - TENANT_H - (d.tenant.special ? 4 : 0));
    }
  }

  function drawFx(g) {
    for (const p of state.puffs) {
      g.fillStyle = p.color;
      const size = p.shrink ? Math.max(1, Math.round((p.size || 2) * p.life / p.max)) : p.size || 2;
      g.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
    }
    for (const f of state.flyers) {
      const e = f.t * f.t * (3 - 2 * f.t);
      const x = f.sx + (10 - f.sx) * e;
      const y = f.sy + (10 - f.sy) * e - Math.sin(Math.PI * f.t) * 18;
      g.drawImage(sprites.coins[(f.frame + Math.floor(f.t * 10)) % 4], Math.round(x) - 4, Math.round(y) - 4);
    }
    for (const f of state.floats) {
      const w = digitsWidth(f.text);
      drawDigits(g, f.text, Math.round(f.x - w / 2) + 1, Math.round(f.y) + 1, C.ink);
      drawDigits(g, f.text, Math.round(f.x - w / 2), Math.round(f.y), f.color);
    }
  }

  function drawFtueHand(g) {
    if (state.drag || state.zoom >= 0) return;
    if (state.rush) {
      if (state.rentDays !== 1 || state.rush.banner > 0.4 || state.rush.collected > 0) return;
      const coin = state.rush.coins.find((c) => floorOf(c.room) === state.floor);
      if (!coin) return;
      const r = roomRect(coin.room);
      const k = (state.time % 1.2) / 1.2;
      drawHand(g, Math.round(r.x + 12 + k * 52), Math.round(r.y + 58 + Math.sin(k * Math.PI) * -6), 1);
      return;
    }
    let from = null;
    let to = null;
    if (state.ftue === "drag") {
      const tenant = state.queue.find((q) => q.id === 0 && isReady(q));
      if (!tenant || state.floor !== 0) return;
      from = { x: tenant.x, y: QUEUE_FEET_Y - 8 };
      const r = roomRect(0);
      to = { x: r.x + 38, y: r.y + 50 };
    } else if (state.ftue === "coin") {
      const i = state.rooms.findIndex((room, k) => room.coin && floorOf(k) === state.floor);
      if (i < 0) return;
      const pos = coinWorld(i);
      from = { x: pos.x, y: pos.y + 10 };
      to = from;
    } else if (state.ftue === "fix") {
      const room = state.rooms[0];
      if (state.floor !== 0 || !room.tenant || !room.tenant.complaint) return;
      const r = roomRect(0);
      const b = bubbleLocal(0);
      from = { x: r.x + b.x, y: r.y + b.y + 8 };
      to = from;
    } else if (state.ftue === "shop") {
      if (state.floor !== 0 || state.rooms.some((room) => room.coin)) return;
      const r = roomRect(0);
      from = { x: r.x + 38, y: r.y + 44 };
      to = from;
    } else {
      return;
    }
    const k = (state.time % 1.6) / 1.6;
    const ease = k < 0.8 ? k / 0.8 : 1;
    const hx = Math.round(from.x + (to.x - from.x) * ease);
    const hy = Math.round(from.y + (to.y - from.y) * ease + (from === to ? Math.sin(state.time * 8) * 2 : 0));
    drawHand(g, hx, hy, 1);
  }

  // Pointing hand, tip of the finger at (hx, hy); s = pixel size (1 in the world buffer, 4 on the canvas).
  function drawHand(g, hx, hy, s) {
    const r = (x, y, w, h) => g.fillRect(hx + x * s, hy + y * s, w * s, h * s);
    g.fillStyle = C.ink; r(-1, -1, 4, 11); r(-1, 4, 10, 8);
    g.fillStyle = C.white; r(0, 0, 2, 9); r(0, 5, 8, 6);
    g.fillStyle = C.creamDark; r(3, 5, 1, 3); r(5, 5, 1, 3);
  }

  function drawHud(g) {
    g.fillStyle = C.plum; g.fillRect(0, 0, W, 22);
    g.fillStyle = C.ink; g.fillRect(2, 2, 58, 18);
    g.fillStyle = C.cream; g.fillRect(3, 3, 56, 16);
    g.fillStyle = C.creamDark; g.fillRect(3, 17, 56, 2);
    const shake = state.coinShake > 0 ? Math.round(Math.sin(state.time * 60)) : 0;
    g.drawImage(sprites.coins[Math.floor(state.time * 4) % 4], 6, 6 + shake);
    drawDigits(g, String(state.coins), 18, 6, C.woodDark, 2);
  }

  function drawWorld() {
    const g = wctx;
    if (!sprites) {
      g.fillStyle = C.grass;
      g.fillRect(0, 0, W, H);
      return;
    }
    // the walls, corridor, street and lawn never change: drawn once into a cached layer
    if (!backdrop) {
      backdrop = makeCanvas(W, H);
      backdrop.ctx.fillStyle = C.grass;
      backdrop.ctx.fillRect(0, 0, W, H);
      drawBuilding(backdrop.ctx);
      drawOutside(backdrop.ctx);
    }
    g.drawImage(backdrop.canvas, 0, 0);
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      const r = { x: SLOT_X[slot % 2], y: SLOT_Y[slot >> 1], w: ROOM_W, h: ROOM_H };
      if (i >= state.rooms.length) { drawConstruction(g, r); continue; }
      renderRoom(i);
      const sq = state.squash && state.squash.i === i ? state.squash : null;
      if (sq) {
        // squash and stretch: wider and flatter, then springs back (anchored at the floor line)
        const k = Math.sin(Math.PI * Math.min(1, sq.t / 0.22)) * sq.k;
        const w = Math.round(ROOM_W * (1 + k));
        const h = Math.round(ROOM_H * (1 - k));
        g.drawImage(roomCanvas(i).canvas, r.x - Math.round((w - ROOM_W) / 2), r.y + (ROOM_H - h), w, h);
      } else {
        g.drawImage(roomCanvas(i).canvas, r.x, r.y);
      }
      roomHighlight(g, i, r);
    }
    drawNeighbourLinks(g);
    if (state.screen === "play") { drawWorldEvents(g); drawHud(g); }
    for (const leaver of state.leavers) {
      if (leaver.floor !== state.floor && leaver.y < BUILDING_BOTTOM) continue;
      const bob = Math.round(Math.abs(Math.sin(leaver.walk * 9)));
      drawTenantSprite(g, leaver.tenant, leaver.x, leaver.y - bob, 4, leaver.dir);
    }
    if (state.screen === "play") {
      drawQueue(g);
      drawFtueHand(g);
    }
    drawFx(g);
  }

  // ---- draw: full-resolution UI ----
  function uiFont(size, weight = "800") {
    return weight + " " + size + "px system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Noto Sans Arabic', sans-serif";
  }

  function pixelPanel(x, y, w, h, fill, border = C.ink) {
    ctx.fillStyle = border; ctx.fillRect(x, y + 6, w, h - 12); ctx.fillRect(x + 6, y, w - 12, h);
    ctx.fillStyle = fill; ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  }

  function wrapText(text, maxWidth) {
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawIcon(img, x, y, size) {
    ctx.drawImage(img, Math.round(x), Math.round(y), size, size);
  }

  // Floor stepper in the top bar: down arrow, "2F" label, up arrow. Arrows show a red badge with the
  // Rent Day coins still waiting above / below; the up arrow glows when a new floor can be built.
  function drawTabs() {
    ctx.direction = "ltr";
    const count = viewFloors();
    const label = { x: FLOOR_DOWN.x + FLOOR_DOWN.w + 4, y: 10, w: FLOOR_UP.x - FLOOR_DOWN.x - FLOOR_DOWN.w - 8, h: 68 };
    pixelPanel(label.x, label.y, label.w, label.h, onSite() ? C.creamDark : C.yellow);
    ctx.fillStyle = C.ink;
    ctx.font = uiFont(34, "900");
    ctx.fillText((state.floor + 1) + "F", label.x + label.w / 2, label.y + label.h / 2 + 2);
    const canBuild = state.ftue === "done" && floorCount() < MAX_FLOORS && state.stars >= floorCount() + 1 && state.coins >= floorCost(floorCount(), cfg);
    const arrows = [[FLOOR_DOWN, -1, state.floor > 0], [FLOOR_UP, 1, state.floor + 1 < count]];
    for (const [b, dir, active] of arrows) {
      const glow = dir > 0 && canBuild && !onSite() && Math.floor(state.time * 3) % 2 === 0;
      pixelPanel(b.x, b.y, b.w, b.h, !active ? C.plum : glow ? C.green : C.cream);
      ctx.fillStyle = active ? C.ink : C.dusk;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      for (let r = 0; r < 4; r++) {
        const w = 8 + r * 8;
        ctx.fillRect(cx - w / 2, cy + (dir > 0 ? -12 + r * 7 : 12 - r * 7) - 3, w, 7);
      }
      const waiting = state.rush ? state.rush.coins.filter((c) => (dir > 0 ? floorOf(c.room) > state.floor : floorOf(c.room) < state.floor)).length : 0;
      const ev = state.event;
      const elsewhere = ev && ev.kind !== "parcel" && (dir > 0 ? ev.floor > state.floor : ev.floor < state.floor);
      if (!waiting && elsewhere && Math.floor(state.time * 3) % 2 === 0) {
        const bx = b.x + b.w - 8;
        const by = b.y + 8;
        ctx.fillStyle = C.ink; ctx.fillRect(bx - 20, by - 20, 40, 40);
        ctx.fillStyle = C.yellow; ctx.fillRect(bx - 16, by - 16, 32, 32);
        ctx.fillStyle = C.ink; ctx.font = uiFont(26, "900");
        ctx.fillText("!", bx, by + 1);
      }
      if (waiting) {
        const bx = b.x + b.w - 8;
        const by = b.y + 8;
        ctx.fillStyle = C.ink; ctx.fillRect(bx - 20, by - 20, 40, 40);
        ctx.fillStyle = C.red; ctx.fillRect(bx - 16, by - 16, 32, 32);
        ctx.fillStyle = C.white; ctx.font = uiFont(24, "900");
        ctx.fillText(String(waiting), bx, by + 1);
      }
    }
  }

  // The next floor seen as a building site: a sign with the floor cost, or the rating it needs.
  function drawSite() {
    const n = floorCount();
    const x = 90;
    const y = 270;
    const w = CW - 180;
    const h = 350;
    pixelPanel(x, y + 10, w, h, C.brickDark);
    pixelPanel(x, y, w, h, C.cream);
    pixelPanel(x + 40, y - 34, w - 80, 84, C.yellow);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    fitFont(t("floorN", { n: n + 1 }), w - 120, 46, "900");
    ctx.fillText(t("floorN", { n: n + 1 }), CW / 2, y + 8);
    for (let k = 0; k < 5; k++) drawPixelStar(CW / 2 + (k - 2) * 70, y + 112, 52, k < n + 1 ? state.stars > k : false);
    if (state.stars < n + 1) {
      ctx.fillStyle = C.woodDark;
      fitFont(t("needStars", { n: n + 1 }), w - 60, 34, "800");
      ctx.fillText(t("needStars", { n: n + 1 }), CW / 2, y + 196);
      ctx.fillStyle = C.ink; ctx.fillRect(x + 60, y + 238, w - 120, 36);
      ctx.fillStyle = C.creamDark; ctx.fillRect(x + 64, y + 242, w - 128, 28);
      const k = starProgress(state.score, state.stars, cfg);
      ctx.fillStyle = C.gold; ctx.fillRect(x + 64, y + 242, Math.round((w - 128) * k / 8) * 8, 28);
      return;
    }
    const cost = floorCost(n, cfg);
    const afford = state.coins >= cost;
    const b = BUILD_BTN;
    const pulse = afford ? 1 + Math.sin(state.time * 5) * 0.03 : 1;
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.scale(pulse, pulse);
    pixelPanel(-b.w / 2, -b.h / 2 + 8, b.w, b.h, C.brickDark);
    pixelPanel(-b.w / 2, -b.h / 2, b.w, b.h, afford ? C.green : C.creamDark);
    ctx.fillStyle = C.ink;
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    fitFont(t("buildFloor"), 170, 40, "900");
    ctx.textAlign = "right";
    ctx.fillText(t("buildFloor"), 0, 2);
    ctx.textAlign = "left";
    ctx.direction = "ltr";
    drawIcon(sprites.coins[Math.floor(state.time * 4) % 4], 18, -20, 40);
    ctx.font = uiFont(40, "900");
    ctx.fillStyle = afford ? C.ink : C.red;
    ctx.fillText(String(cost), 64, 2);
    ctx.restore();
    ctx.textAlign = "center";
  }

  // Week clock next to the coins: a calendar and the time left to Rent Day (pulses red in the last 10 s).
  function drawWeekBadge() {
    if (state.ftue !== "done" && !state.rush) return;
    const x = 252;
    const y = 10;
    const w = 188;
    const h = 68;
    const left = state.rush ? Math.max(0, state.rush.time) : Math.max(0, cfg.rentDayEvery - state.week.timer);
    const urgent = state.rush || left <= 10;
    const pulse = urgent && Math.floor(state.time * 4) % 2 === 0;
    pixelPanel(x, y, w, h, pulse ? "#ffd9d3" : C.cream);
    // calendar icon
    const ix = x + 14;
    const iy = y + 14;
    ctx.fillStyle = C.ink; ctx.fillRect(ix, iy, 40, 40);
    ctx.fillStyle = C.white; ctx.fillRect(ix + 4, iy + 14, 32, 22);
    ctx.fillStyle = C.red; ctx.fillRect(ix + 4, iy + 4, 32, 9);
    ctx.fillStyle = C.ink; ctx.fillRect(ix + 9, iy - 4, 5, 10); ctx.fillRect(ix + 26, iy - 4, 5, 10);
    ctx.fillStyle = C.gold; ctx.fillRect(ix + 14, iy + 18, 12, 14);
    ctx.fillStyle = C.yellow; ctx.fillRect(ix + 17, iy + 21, 3, 8);
    const secs = Math.ceil(left);
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.fillStyle = urgent ? C.red : C.woodDark;
    ctx.font = uiFont(34, "900");
    ctx.fillText(Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"), x + 66, y + h / 2 - 2);
    const k = state.rush ? left / cfg.rushTime : 1 - left / cfg.rentDayEvery;
    ctx.fillStyle = C.creamDark; ctx.fillRect(x + 66, y + h - 18, w - 86, 8);
    ctx.fillStyle = state.rush ? C.red : C.gold; ctx.fillRect(x + 66, y + h - 18, Math.round((w - 86) * Math.max(0, Math.min(1, k))), 8);
    ctx.textAlign = "center";
  }

  // Bottom panel during the rush: title, time bar, collected and combo.
  function drawRushPanel() {
    const rush = state.rush;
    pixelPanel(12, PANEL_TOP + 8, CW - 24, CH - PANEL_TOP - 20, C.yellow);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    if (state.rentDays === 1 && rush.collected === 0) {
      ctx.font = uiFont(36, "900");
      ctx.fillText(t("swipeCoins"), CW / 2, PANEL_TOP + 64);
    } else {
      ctx.font = uiFont(44, "900");
      ctx.fillText(t("rentDay"), CW / 2, PANEL_TOP + 64);
    }
    const bx = 60;
    const bw = CW - 120;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 4, PANEL_TOP + 100, bw + 8, 32);
    ctx.fillStyle = C.creamDark; ctx.fillRect(bx, PANEL_TOP + 104, bw, 24);
    const k = Math.max(0, Math.min(1, rush.time / cfg.rushTime));
    ctx.fillStyle = k < 0.3 ? C.red : C.green; ctx.fillRect(bx, PANEL_TOP + 104, Math.round((bw * k) / 8) * 8, 24);
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    drawIcon(sprites.coins[0], 60, PANEL_TOP + 160, 45);
    ctx.font = uiFont(44, "900");
    ctx.fillStyle = C.woodDark;
    ctx.fillText(rush.collected + " / " + rush.total, 116, PANEL_TOP + 184);
    ctx.textAlign = "right";
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    const recent = state.time - rush.lastCollect <= cfg.comboWindow;
    if (rush.combo >= 2 && recent) {
      const pop = 1 + Math.max(0, 0.25 - (state.time - rush.lastCollect)) * 1.2;
      ctx.save();
      ctx.translate(CW - 60, PANEL_TOP + 184);
      ctx.scale(pop, pop);
      ctx.fillStyle = C.red;
      ctx.font = uiFont(40, "900");
      ctx.textAlign = "right";
      ctx.fillText(t("combo", { n: rush.combo }), 0, 0);
      ctx.restore();
    }
    ctx.textAlign = "center";
  }

  // Big "RENT DAY!" band sliding in when the rush starts.
  function drawRentDayBanner() {
    const rush = state.rush;
    if (!rush || rush.banner <= 0) return;
    const k = rush.banner > 1.3 ? (1.6 - rush.banner) / 0.3 : rush.banner < 0.3 ? rush.banner / 0.3 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, k));
    ctx.fillStyle = "rgba(43,29,46,0.45)";
    ctx.fillRect(0, 88, CW, PANEL_TOP - 88);
    const y = 520;
    const offset = (1 - Math.min(1, k)) * -CW;
    ctx.fillStyle = C.ink; ctx.fillRect(offset, y - 8, CW, 176);
    ctx.fillStyle = C.yellow; ctx.fillRect(offset, y, CW, 160);
    ctx.fillStyle = C.gold;
    for (let x = -40 + ((state.time * 120) % 80); x < CW; x += 80) ctx.fillRect(offset + x, y, 40, 10);
    for (let x = -((state.time * 120) % 80); x < CW; x += 80) ctx.fillRect(offset + x, y + 150, 40, 10);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    fitFont(t("rentDay"), CW - 60, 84, "900");
    ctx.fillStyle = C.brickDark;
    ctx.fillText(t("rentDay"), CW / 2 + offset + 5, y + 86);
    ctx.fillStyle = C.ink;
    ctx.fillText(t("rentDay"), CW / 2 + offset, y + 80);
    ctx.globalAlpha = 1;
  }

  // Results card after the rush.
  function drawResults() {
    const res = state.results;
    if (!res) return;
    const k = Math.min(1, res.age / 0.25);
    ctx.globalAlpha = k;
    ctx.fillStyle = "rgba(43,29,46,0.7)";
    ctx.fillRect(0, 0, CW, CH);
    const x = 60;
    const w = CW - 120;
    const rows = 2 + (res.auto > 0 ? 1 : 0) + (res.perfect ? 1 : 0);
    const lb = state.lb && state.lb.value > 0 ? state.lb : null;
    const h = 470 + rows * 58 + (lb ? 56 : 0);
    const y = Math.round((CH - h) / 2) + (1 - k) * 80;
    pixelPanel(x, y + 10, w, h, C.brickDark);
    pixelPanel(x, y, w, h, C.cream);
    pixelPanel(x + 30, y - 30, w - 60, 90, C.yellow);
    const rtl = lang === "ar";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    ctx.font = uiFont(44, "900");
    ctx.fillText(t("rushResult", { n: res.day }), CW / 2, y + 15);
    for (let i = 0; i < 3; i++) {
      const shown = res.age > 0.35 + i * 0.25;
      const size = shown ? 96 : 0;
      if (shown) drawPixelStar(CW / 2 + (i - 1) * 130, y + 140, size, i < res.stars);
    }
    const row = (label, value, ry, color = C.woodDark, size = 34) => {
      ctx.font = uiFont(size, "900");
      const valueW = ctx.measureText(value).width;
      fitFont(label, w - 100 - valueW - 24, size, "800");
      ctx.fillStyle = C.ink;
      ctx.textAlign = rtl ? "right" : "left";
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.fillText(label, rtl ? x + w - 50 : x + 50, ry);
      ctx.textAlign = rtl ? "left" : "right";
      ctx.direction = "ltr";
      ctx.fillStyle = color;
      ctx.font = uiFont(size, "900");
      ctx.fillText(value, rtl ? x + 50 : x + w - 50, ry);
    };
    let ry = y + 250;
    row(t("collected"), res.collected + " / " + res.total, ry); ry += 58;
    if (res.auto > 0) { row(t("leftover"), "+" + res.auto, ry); ry += 58; }
    row(t("bestCombo", { n: res.bestCombo }), "+" + res.comboBonus, ry); ry += 58;
    if (res.perfect) { row(t("perfectBonus"), "+" + res.perfectBonus, ry, C.green); ry += 58; }
    ctx.fillStyle = C.creamDark; ctx.fillRect(x + 40, ry - 20, w - 80, 6);
    ry += 30;
    row(t("totalPay"), "+" + res.payout, ry, C.gold, 48);
    ry += 70;
    ctx.textAlign = "center";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.font = uiFont(32, "800");
    if (res.isBest) {
      const pulse = 1 + Math.sin(state.time * 6) * 0.05;
      ctx.save(); ctx.translate(CW / 2, ry); ctx.scale(pulse, pulse);
      ctx.fillStyle = C.red; ctx.font = uiFont(36, "900"); ctx.fillText(t("newBest"), 0, 0);
      ctx.restore();
    } else {
      ctx.fillStyle = C.woodDark; ctx.fillText(t("best", { n: res.best }), CW / 2, ry);
    }
    if (lb) {
      ry += 56;
      const text = t("valueN", { n: lb.value }) + (lb.rank ? "  ·  " + t("rankN", { n: lb.rank }) : "");
      ctx.fillStyle = C.plum;
      fitFont(text, w - 80, 30, "900");
      ctx.fillText(text, CW / 2, ry);
    }
    if (res.age > 0.6) {
      ctx.globalAlpha = k * (0.75 + Math.sin(state.time * 4) * 0.25);
      ctx.fillStyle = C.woodDark;
      ctx.font = uiFont(30, "800");
      ctx.fillText(t("tapContinue"), CW / 2, y + h - 45);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
  }

  // 8x8 pixel star scaled to size.
  function drawPixelStar(cx, cy, size, filled, g = ctx) {
    const shape = ["...##...", "...##...", "########", ".######.", "..####..", ".######.", ".##..##.", "##....##"];
    const u = size / 8;
    const x0 = Math.round(cx - size / 2);
    const y0 = Math.round(cy - size / 2);
    const o = Math.max(2, Math.round(size / 24));
    g.fillStyle = C.ink;
    shape.forEach((line, r) => { for (let c = 0; c < 8; c++) if (line[c] === "#") g.fillRect(x0 + c * u - o, y0 + r * u - o, u + o * 2, u + o * 2); });
    shape.forEach((line, r) => { for (let c = 0; c < 8; c++) if (line[c] === "#") { g.fillStyle = filled ? (r < 3 ? C.yellow : C.gold) : C.creamDark; g.fillRect(x0 + c * u, y0 + r * u, u, u); } });
  }

  // While dragging: who this tenant likes and dislikes as a neighbour, with their faces.
  function drawNeighbourInfo(tenant) {
    const type = tenantType(tenant.type);
    if (!type) return false;
    const rtl = lang === "ar";
    const rows = [[sprites.relations.like, t("likes"), type.likes], [sprites.relations.dislike, t("dislikes"), type.dislikes]];
    rows.forEach(([icon, label, other], n) => {
      const y = PANEL_TOP + 80 + n * 100;
      const half = CW / 2;
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.textAlign = rtl ? "right" : "left";
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(34, "900");
      const iconX = rtl ? CW - 120 : 70;
      drawIcon(icon, iconX, y - 27, 54);
      ctx.fillText(label, rtl ? iconX - 20 : iconX + 74, y);
      const face = sprites.tenants[other][0][0];
      const fx = rtl ? 120 : CW - 200;
      ctx.drawImage(face, fx, y - 46, TENANT_W * 3.6, TENANT_H * 3.6);
    });
    ctx.textAlign = "center";
    return true;
  }

  function drawBottomPanel() {
    pixelPanel(12, PANEL_TOP + 8, CW - 24, CH - PANEL_TOP - 20, C.cream);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    if (state.drag && state.ftue !== "drag" && drawNeighbourInfo(state.drag.tenant)) return;
    let tip = null;
    if (state.ftue === "drag") tip = t("tipDrag");
    else if (state.ftue === "coin" && state.rooms.some((room) => room.coin)) tip = t("tipCoins");
    else if (state.ftue === "shop") tip = t("tipZoom");
    else if (state.ftue === "fix") tip = t("tipFix");
    if (tip) {
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(36, "800");
      const lines = wrapText(tip, 620);
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, PANEL_TOP + 130 - (lines.length - 1) * 22 + i * 44));
      return;
    }
    const rated = state.ftue === "done";
    let top = PANEL_TOP;
    if (rated) {
      // building rating: five stars and the progress towards the next one, album button on the right
      for (let k = 0; k < 5; k++) drawPixelStar(70 + k * 58, PANEL_TOP + 62, 44, k < state.stars);
      const sx = 46;
      const sw = 284;
      ctx.fillStyle = C.ink; ctx.fillRect(sx - 4, PANEL_TOP + 96, sw + 8, 22);
      ctx.fillStyle = C.creamDark; ctx.fillRect(sx, PANEL_TOP + 100, sw, 14);
      ctx.fillStyle = state.stars >= 5 ? C.yellow : C.green;
      ctx.fillRect(sx, PANEL_TOP + 100, Math.round(sw * starProgress(state.score, state.stars, cfg) / 4) * 4, 14);
      withPress(ALBUM_BTN, drawAlbumButton);
      withPress(SETTINGS_BTN, () => drawSettingsButton(SETTINGS_BTN));
      top = PANEL_TOP + 60;
    }
    // queue status: next arrival countdown
    const full = state.queue.length >= cfg.maxWaiting;
    const left = Math.max(0, Math.ceil(cfg.arrivalEvery - state.arrival.timer));
    ctx.fillStyle = C.woodDark;
    ctx.font = uiFont(rated ? 28 : 32, "800");
    const boom = state.boom > 0;
    if (boom) { ctx.fillStyle = C.red; ctx.font = uiFont(30, "900"); }
    ctx.fillText(boom ? t("boomLeft", { n: Math.ceil(state.boom) }) : full ? "• • •" : t("nextTenant", { n: left }), CW / 2, rated ? top + 96 : top + 70);
    const bx = rated ? 46 : 90;
    const bw = rated ? CW - 92 : CW - 180;
    const by = rated ? top + 120 : top + 100;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 4, by, bw + 8, rated ? 24 : 32);
    ctx.fillStyle = C.creamDark; ctx.fillRect(bx, by + 4, bw, rated ? 16 : 24);
    const k = boom ? state.boom / cfg.boomTime : full ? 1 : Math.min(1, state.arrival.timer / cfg.arrivalEvery);
    ctx.fillStyle = boom ? C.red : full ? C.green : C.gold; ctx.fillRect(bx, by + 4, Math.round(bw * k / 8) * 8, rated ? 16 : 24);
    if (!state.zoomedOnce && state.rooms.some((room) => room.tenant)) {
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(28, "700");
      ctx.fillText(t("tipZoom"), CW / 2, rated ? PANEL_TOP + 228 : PANEL_TOP + 186);
    }
  }

  // Album button: a little book with the count of collected tenant types.
  function drawAlbumButton() {
    const b = ALBUM_BTN;
    pixelPanel(b.x, b.y + 6, b.w, b.h, C.brickDark);
    pixelPanel(b.x, b.y, b.w, b.h, C.yellow);
    const bx = b.x + b.w / 2 - 22;
    const by = b.y + 14;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 4, by - 4, 52, 54);
    ctx.fillStyle = C.blue; ctx.fillRect(bx, by, 44, 46);
    ctx.fillStyle = C.skyLight; ctx.fillRect(bx, by, 44, 6);
    ctx.fillStyle = C.white; ctx.fillRect(bx + 38, by + 4, 4, 42);
    ctx.fillStyle = C.ink; ctx.fillRect(bx + 4, by, 4, 46);
    const face = sprites.tenants.student[0][0];
    ctx.drawImage(face, 0, 0, 16, 13, bx + 13, by + 10, 24, 20);
    const have = Object.keys(state.album).length;
    ctx.direction = "ltr";
    ctx.fillStyle = C.ink;
    ctx.font = uiFont(24, "900");
    ctx.fillText(have + "/" + TENANT_TYPES.length, b.x + b.w / 2, b.y + b.h - 16);
    if (state.albumNew && Math.floor(state.time * 3) % 2 === 0) {
      ctx.fillStyle = C.ink; ctx.fillRect(b.x + b.w - 26, b.y - 14, 36, 36);
      ctx.fillStyle = C.red; ctx.fillRect(b.x + b.w - 22, b.y - 10, 28, 28);
      ctx.fillStyle = C.white; ctx.font = uiFont(22, "900"); ctx.fillText("!", b.x + b.w - 8, b.y + 5);
    }
  }

  // Rating-up card: stars pop in one by one, the new tenant types, the floor it unlocks, Share / Continue.
  function drawStarUp() {
    const up = state.starUp;
    if (!up) return;
    const k = Math.min(1, up.age / 0.25);
    ctx.globalAlpha = k;
    ctx.fillStyle = "rgba(43,29,46,0.75)";
    ctx.fillRect(0, 0, CW, CH);
    const L = starUpLayout();
    const y = L.y + (1 - k) * 80;
    // light rays behind the card
    ctx.save();
    ctx.translate(CW / 2, L.y + 150);
    ctx.rotate(state.time * 0.4);
    ctx.fillStyle = "rgba(244,200,74,0.18)";
    for (let r = 0; r < 8; r++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-30, 0, 60, 520); }
    ctx.restore();
    pixelPanel(L.x, y + 10, L.w, L.h, C.brickDark);
    pixelPanel(L.x, y, L.w, L.h, C.cream);
    pixelPanel(L.x + 30, y - 30, L.w - 60, 90, C.yellow);
    const rtl = lang === "ar";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    fitFont(t("starUp"), L.w - 100, 44, "900");
    ctx.fillText(t("starUp"), CW / 2, y + 15);
    for (let n = 0; n < 5; n++) {
      const at = 0.3 + n * 0.16;
      if (up.age < at) continue;
      const pop = n === up.stars - 1 ? 1 + Math.max(0, 0.3 - (up.age - at)) * 2 : 1;
      drawPixelStar(CW / 2 + (n - 2) * 108, y + 140, 84 * pop, n < up.stars);
    }
    let ry = y + 250;
    if (up.types.length) {
      ctx.fillStyle = C.woodDark;
      fitFont(t("newTenants"), L.w - 80, 32, "800");
      ctx.fillText(t("newTenants"), CW / 2, ry);
      up.types.forEach((id, n) => {
        const cx = CW / 2 + (n - (up.types.length - 1) / 2) * 240;
        const hop = Math.round(Math.abs(Math.sin(state.time * 5 + n)) * 6);
        ctx.drawImage(sprites.tenants[id][0][up.age > 1.2 ? 3 : 0], cx - 40, ry + 30 - hop, 80, 125);
        ctx.fillStyle = C.ink;
        fitFont(t("ty_" + id), 220, 28, "900");
        ctx.fillText(t("ty_" + id), cx, ry + 172);
      });
      ry += 190;
    }
    if (up.stars <= MAX_FLOORS && floorCount() < MAX_FLOORS) {
      ctx.fillStyle = C.green;
      fitFont(t("floorReady", { n: floorCount() + 1 }), L.w - 80, 32, "900");
      ctx.fillText(t("floorReady", { n: floorCount() + 1 }), CW / 2, ry + 30);
    }
    if (up.age > 1.2) {
      const buttons = lib.share ? [[L.share, C.blue, t("share")], [L.cont, C.yellow, t("continue")]] : [[{ ...L.cont, x: (CW - L.cont.w) / 2 }, C.yellow, t("continue")]];
      for (const [b, color, label] of buttons) {
        pixelPanel(b.x, b.y + 8, b.w, b.h, C.brickDark);
        pixelPanel(b.x, b.y, b.w, b.h, color);
        ctx.fillStyle = color === C.blue ? C.white : C.ink;
        fitFont(label, b.w - 40, 38, "900");
        ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
  }

  // Tenant album: 12 slots; collected types in colour with their name, others as silhouettes
  // (with the star rating that brings them, if not reached yet).
  function drawAlbum() {
    if (!state.albumOpen) return;
    ctx.fillStyle = "rgba(43,29,46,0.75)";
    ctx.fillRect(0, 0, CW, CH);
    const x = 36;
    const y = 130;
    const w = CW - 72;
    const h = 920;
    pixelPanel(x, y + 10, w, h, C.brickDark);
    pixelPanel(x, y, w, h, C.cream);
    pixelPanel(x + 30, y - 30, w - 60, 90, C.yellow);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    const title = t("album") + "  " + Object.keys(state.album).length + "/" + TENANT_TYPES.length;
    fitFont(title, w - 100, 40, "900");
    ctx.fillText(title, CW / 2, y + 15);
    TENANT_TYPES.forEach((type, n) => {
      const cx = x + 40 + (n % 3) * 196;
      const cy = y + 84 + Math.floor(n / 3) * 196;
      const have = state.album[type.id];
      const open = state.stars >= type.star;
      pixelPanel(cx, cy, 180, 182, have ? C.white : open ? C.creamDark : C.dusk);
      const img = have ? sprites.tenants[type.id][0][Math.floor(state.time * 2 + n) % 6 === 0 ? 3 : 0] : silhouettes[type.id];
      if (img) ctx.drawImage(img, cx + 50, cy + 14, 80, 125);
      ctx.direction = lang === "ar" ? "rtl" : "ltr";
      if (have) {
        ctx.fillStyle = C.ink;
        fitFont(t("ty_" + type.id), 164, 24, "900");
        ctx.fillText(t("ty_" + type.id), cx + 90, cy + 158);
      } else if (!open) {
        for (let s = 0; s < type.star; s++) drawPixelStar(cx + 90 + (s - (type.star - 1) / 2) * 30, cy + 158, 24, true);
      } else {
        ctx.fillStyle = C.woodDark;
        ctx.font = uiFont(30, "900");
        ctx.fillText("?", cx + 90, cy + 158);
      }
    });
    ctx.globalAlpha = 0.75 + Math.sin(state.time * 4) * 0.25;
    ctx.fillStyle = C.woodDark;
    ctx.font = uiFont(28, "800");
    ctx.fillText(t("tapContinue"), CW / 2, y + h - 34);
    ctx.globalAlpha = 1;
  }

  function fitFont(text, maxWidth, size, weight = "800") {
    let px = size;
    ctx.font = uiFont(px, weight);
    while (px > 14 && ctx.measureText(text).width > maxWidth) {
      px -= 2;
      ctx.font = uiFont(px, weight);
    }
  }

  function drawZoom() {
    const i = state.zoom;
    const room = state.rooms[i];
    ctx.fillStyle = "rgba(43,29,46,0.78)";
    ctx.fillRect(0, 88, CW, PANEL_TOP - 88);
    renderRoom(i);
    ctx.fillStyle = C.ink;
    ctx.fillRect(ZX - 8, ZY - 8, ROOM_W * ZOOM_S + 16, ROOM_H * ZOOM_S + 16);
    ctx.drawImage(roomCanvas(i).canvas, ZX, ZY, ROOM_W * ZOOM_S, ROOM_H * ZOOM_S);
    drawSlots(room);
    // close button (X)
    const b = CLOSE_BTN;
    pixelPanel(b.x, b.y, b.w, b.h, C.red);
    ctx.fillStyle = C.white;
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-20, -4, 40, 8);
    ctx.fillRect(-4, -20, 8, 40);
    ctx.restore();
    drawRoomInfo(room);
    pixelPanel(12, PANEL_TOP + 8, CW - 24, CH - PANEL_TOP - 20, C.cream);
    if (state.slot < 0) {
      ctx.direction = lang === "ar" ? "rtl" : "ltr";
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(36, "800");
      const lines = wrapText(t("tipSlot"), 620);
      lines.forEach((line, n) => ctx.fillText(line, CW / 2, PANEL_TOP + 130 - (lines.length - 1) * 22 + n * 44));
    } else if (room.furniture[state.slot]) {
      drawSellPanel(room.furniture[state.slot]);
    } else {
      SHOP_TABS.forEach((tag, k) => drawShopTab(k, tag, room));
      itemsWithTag(state.shopTag).forEach((item, k) => drawCard(k, item));
    }
    drawZoomHand(room);
    ctx.direction = "ltr";
    ctx.textAlign = "center";
  }

  // Dashed "+" frames on empty slots, a pulsing frame on the selected one, sparkles after a purchase.
  function drawSlots(room) {
    for (let s = 0; s < SLOTS; s++) {
      const full = slotRect(s);
      // frame the item's footprint (lower part of the tap area), not the whole tap area
      const r = { x: full.x + 9, y: full.y + 7 * ZOOM_S, w: full.w - 18, h: full.h - 7 * ZOOM_S };
      const selected = s === state.slot;
      if (!room.furniture[s]) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
        ctx.fillStyle = C.white;
        for (let x = r.x + 8; x < r.x + r.w - 8; x += 24) { ctx.fillRect(x, r.y + 8, 12, 5); ctx.fillRect(x, r.y + r.h - 13, 12, 5); }
        for (let y = r.y + 8; y < r.y + r.h - 8; y += 24) { ctx.fillRect(r.x + 8, y, 5, 12); ctx.fillRect(r.x + r.w - 13, y, 5, 12); }
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        ctx.fillStyle = C.ink; ctx.fillRect(cx - 32, cy - 32, 64, 64);
        ctx.fillStyle = selected ? C.yellow : C.green; ctx.fillRect(cx - 28, cy - 28, 56, 56);
        ctx.fillStyle = C.white; ctx.fillRect(cx - 18, cy - 5, 36, 10); ctx.fillRect(cx - 5, cy - 18, 10, 36);
      }
      if (selected) {
        const k = 6 + (Math.floor(state.time * 6) % 2) * 4;
        ctx.fillStyle = C.yellow;
        ctx.fillRect(r.x - k, r.y - k, r.w + 2 * k, 6); ctx.fillRect(r.x - k, r.y + r.h + k - 6, r.w + 2 * k, 6);
        ctx.fillRect(r.x - k, r.y - k, 6, r.h + 2 * k); ctx.fillRect(r.x + r.w + k - 6, r.y - k, 6, r.h + 2 * k);
      }
    }
    if (state.slotFx) {
      const r = slotRect(state.slotFx.slot);
      const k = 1 - state.slotFx.life / 0.6;
      ctx.fillStyle = C.yellow;
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * Math.PI * 2;
        const d = 60 + k * 110;
        ctx.fillRect(Math.round(r.x + r.w / 2 + Math.cos(a) * d) - 6, Math.round(r.y + r.h / 2 + Math.sin(a) * d) - 6, 12, 12);
      }
    }
  }

  // Strip under the zoomed room: rent, the wishes its furniture covers, the tenant, their wish and mood.
  function drawRoomInfo(room) {
    pixelPanel(INFO.x, INFO.y, INFO.w, INFO.h, C.cream);
    const y = INFO.y + INFO.h / 2;
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.font = uiFont(42, "900");
    ctx.fillStyle = C.woodDark;
    drawIcon(sprites.coins[0], 34, y - 24, 45);
    const rent = roomRent(room, cfg);
    ctx.fillText(String(rent), 86, y + 2);
    if (room.tenant) {
      const limit = rentLimit(room.tenant, room, cfg);
      const rentWidth = ctx.measureText(String(rent)).width;
      ctx.font = uiFont(26, "800");
      ctx.fillStyle = rent > limit ? C.red : C.creamDark;
      ctx.fillText("/" + limit, 88 + rentWidth, y + 8);
    }
    roomTags(room).slice(0, 3).forEach((tag, k) => drawIcon(sprites.wishes[tag], 204 + k * 38, y - 17, 35));
    const tenant = room.tenant;
    if (tenant) {
      ctx.drawImage(sprites.tenants[tenant.type][tenant.look][tenant.complaint || tenant.mood <= 2 ? 4 : 0], 330, y - 38, TENANT_W * 3, TENANT_H * 3);
      drawIcon(sprites.wishes[tenant.wish], 390, y - 26, 42);
      ctx.fillStyle = roomTags(room).includes(tenant.wish) ? C.green : C.red;
      ctx.fillRect(390, y + 22, 42, 7);
      for (let h = 0; h < 5; h++) {
        ctx.fillStyle = h < tenant.mood ? C.red : C.creamDark;
        const hx = 464 + h * 43;
        ctx.fillRect(hx, y - 16, 14, 6); ctx.fillRect(hx + 18, y - 16, 14, 6);
        ctx.fillRect(hx - 2, y - 10, 36, 14); ctx.fillRect(hx + 4, y + 4, 24, 6); ctx.fillRect(hx + 10, y + 10, 12, 6);
      }
    }
    ctx.textAlign = "center";
  }

  function drawShopTab(k, tag, room) {
    const r = shopTabRect(k);
    const on = tag === state.shopTag;
    const lift = on ? 6 : 0;
    if (on) pixelPanel(r.x, r.y + 2, r.w, r.h, C.gold);
    pixelPanel(r.x, r.y - lift, r.w, r.h, on ? C.white : C.creamDark);
    ctx.globalAlpha = on ? 1 : 0.75;
    drawIcon(sprites.wishes[tag], r.x + r.w / 2 - 21, r.y + r.h / 2 - 21 - lift, 42);
    ctx.globalAlpha = 1;
    // red dot: the tenant here wishes for this tag and does not have it yet
    if (room.tenant && room.tenant.wish === tag && !roomTags(room).includes(tag)) {
      ctx.fillStyle = C.ink; ctx.fillRect(r.x + r.w - 22, r.y - 6, 24, 24);
      ctx.fillStyle = C.red; ctx.fillRect(r.x + r.w - 19, r.y - 3, 18, 18);
    }
  }

  // Draws a furniture sprite scaled to fit a box, standing on the box's bottom centre.
  function drawFitted(id, x, y, w, h) {
    const [fw, fh] = FURN_SIZE[id];
    const k = Math.max(1, Math.floor(Math.min(w / fw, h / fh)));
    ctx.drawImage(sprites.furniture[id], Math.round(x + (w - fw * k) / 2), Math.round(y + h - fh * k), fw * k, fh * k);
  }

  function drawCard(k, item) {
    const r = cardRect(k);
    const afford = state.coins >= item.price;
    const shake = state.shopShake && state.shopShake.id === item.id ? Math.round(Math.sin(state.time * 70) * 6) : 0;
    const x = r.x + shake;
    const room = state.rooms[state.zoom];
    const loved = room && room.tenant && favoriteOf(room.tenant) === item.id;
    ctx.globalAlpha = afford ? 1 : 0.55;
    pixelPanel(x, r.y, r.w, r.h, afford ? (loved ? "#fff1f1" : C.white) : C.creamDark, loved ? C.red : C.ink);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.fillStyle = C.ink;
    fitFont(itemName(item.id), r.w - 24, 24, "800");
    ctx.fillText(itemName(item.id), x + r.w / 2, r.y + 26);
    ctx.direction = "ltr";
    drawFitted(item.id, x + 14, r.y + 44, 92, 108);
    ctx.textAlign = "left";
    drawIcon(sprites.coins[0], x + 114, r.y + 58, 30);
    ctx.font = uiFont(32, "900");
    ctx.fillStyle = afford ? C.woodDark : C.red;
    ctx.fillText(String(item.price), x + 150, r.y + 75);
    drawIcon(sprites.wishes[item.tag], x + 114, r.y + 102, 28);
    ctx.font = uiFont(26, "900");
    ctx.fillStyle = C.green;
    ctx.fillText("+" + Math.round(item.appeal * cfg.rentPerAppeal), x + 150, r.y + 117);
    ctx.textAlign = "center";
    // heart: this is the tenant's favourite item (+1 heart)
    if (loved) drawIcon(sprites.relations.like, x - 8, r.y - 10, 40);
    // warning: this purchase would push the rent over what the tenant accepts
    if (room && room.tenant) {
      const after = roomRent(room, cfg) + Math.round(item.appeal * cfg.rentPerAppeal);
      const wishAfter = item.tag === room.tenant.wish || roomTags(room).includes(room.tenant.wish);
      const limit = wishAfter ? Math.round(room.tenant.budget * (1 + cfg.wishPremium)) : room.tenant.budget;
      if (after > limit) {
        const wx = x + r.w - 22;
        const wy = r.y - 6;
        ctx.fillStyle = C.ink; ctx.fillRect(wx, wy, 26, 26);
        ctx.fillStyle = C.red; ctx.fillRect(wx + 3, wy + 3, 20, 20);
        ctx.fillStyle = C.white; ctx.fillRect(wx + 11, wy + 6, 4, 9); ctx.fillRect(wx + 11, wy + 17, 4, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSellPanel(id) {
    const item = furnitureById(id);
    const top = PANEL_TOP + 8;
    drawFitted(id, 40, top + 20, 150, 210);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    fitFont(itemName(id), 220, 38, "900");
    ctx.fillText(itemName(id), 296, top + 86);
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    let tx = 216;
    if (item.tag) { drawIcon(sprites.wishes[item.tag], tx, top + 132, 42); tx += 54; }
    ctx.font = uiFont(34, "900");
    ctx.fillStyle = C.green;
    ctx.fillText("+" + Math.round(item.appeal * cfg.rentPerAppeal), tx, top + 155);
    ctx.textAlign = "center";
    const b = SELL_BTN;
    pixelPanel(b.x, b.y + 8, b.w, b.h, C.brickDark);
    pixelPanel(b.x, b.y, b.w, b.h, C.yellow);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.ink;
    const label = t("sell", { n: Math.floor(item.price * cfg.sellRatio) });
    fitFont(label, b.w - 40, 40, "900");
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 2);
  }

  // First-time hint inside the zoom view: point at an empty slot, then at the cheapest card.
  function drawZoomHand(room) {
    if (state.ftue === "fix" && room.tenant && room.tenant.complaint) {
      const b = bubbleLocal(state.zoom);
      drawHand(ctx, ZX + b.x * ZOOM_S, ZY + b.y * ZOOM_S + 40 + Math.round(Math.sin(state.time * 8) * 8), 4);
      return;
    }
    if (state.ftue !== "shop") return;
    let target = null;
    if (state.slot >= 0 && !room.furniture[state.slot] && state.shopTag !== "green") {
      const r = shopTabRect(SHOP_TABS.indexOf("green"));
      target = { x: r.x + r.w / 2, y: r.y + r.h / 2 + 10 };
    } else if (state.slot >= 0 && !room.furniture[state.slot]) {
      const r = cardRect(0);
      target = { x: r.x + r.w / 2, y: r.y + r.h / 2 + 10 };
    } else {
      const s = room.furniture.findIndex((id) => !id);
      if (s < 0) return;
      const r = slotRect(s);
      target = { x: r.x + r.w / 2, y: r.y + r.h / 2 + 10 };
    }
    drawHand(ctx, Math.round(target.x), Math.round(target.y + Math.sin(state.time * 8) * 8), 4);
  }

  function drawUi() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    if (state.screen === "menu") {
      // the live demo building shows through; a dusk band behind the logo, a ground band behind the buttons
      ctx.fillStyle = "rgba(43,29,46,0.25)";
      ctx.fillRect(0, 0, CW, CH);
      drawMenuSky();
      ctx.fillStyle = "rgba(43,29,46,0.8)";
      ctx.fillRect(0, 860, CW, CH - 860);
      ctx.fillStyle = C.ink;
      ctx.fillRect(0, 236, CW, 4); ctx.fillRect(0, 856, CW, 4);
      if (logo) {
        const k = 7;
        const big = logo.big;
        const bob = Math.round(Math.sin(state.time * 2) * 3);
        ctx.drawImage(big, (CW - big.width * k) / 2, 22 + bob, big.width * k, big.height * k);
        ctx.drawImage(logo.sub, (CW - logo.sub.width * 4) / 2, 22 + big.height * k + 18 + bob, logo.sub.width * 4, logo.sub.height * 4);
      }
      withPress(MENU_SETTINGS, () => drawSettingsButton(MENU_SETTINGS));
      withPress(MENU_SOUND, () => drawSoundButton(MENU_SOUND));
      withPress(MENU_ALBUM, () => drawMenuAlbumButton(MENU_ALBUM));
      withPress(MENU_BOARD, () => drawMenuBoardButton(MENU_BOARD));
      const pulse = 1 + Math.sin(state.time * 4) * 0.03;
      const b = PLAY_BTN;
      withPress(b, () => {
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
        ctx.scale(pulse, pulse);
        pixelPanel(-b.w / 2, -b.h / 2 + 10, b.w, b.h, C.brickDark);
        pixelPanel(-b.w / 2, -b.h / 2, b.w, b.h, C.yellow);
        ctx.fillStyle = C.ink;
        ctx.font = uiFont(56, "900");
        ctx.fillText(t("play"), 0, 4);
        ctx.restore();
      });
      drawAlbum();
      drawBoard();
      drawSettings();
      return;
    }
    if (state.screen !== "play") return;
    drawTabs();
    drawWeekBadge();
    if (state.zoom >= 0) drawZoom();
    else if (state.rush) drawRushPanel();
    else drawBottomPanel();
    if (state.zoom < 0 && onSite()) drawSite();
    drawRentDayBanner();
    if (state.toast) {
      ctx.direction = lang === "ar" ? "rtl" : "ltr";
      ctx.font = uiFont(32);
      const lines = wrapText(state.toast.text, 560);
      const w = Math.min(640, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 64);
      const h = 36 + lines.length * 40;
      const y = 104;
      ctx.globalAlpha = Math.min(1, state.toast.life * 3);
      pixelPanel((CW - w) / 2, y, w, h, C.cream);
      ctx.fillStyle = state.toast.color;
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, y + 38 + i * 40));
      ctx.globalAlpha = 1;
    }
    drawResults();
    drawStarUp();
    drawAlbum();
    drawCards();
    drawSettings();
  }

  // Menu sky: dusk bands with parallax pixel clouds (2 layers on Mid, 3 on High, none on Low) and
  // twinkling stars when the quality allows.
  const CLOUDS = [
    { speed: 6, color: "rgba(143,107,193,0.45)", u: 6, list: [[40, 40, 22], [330, 70, 16], [560, 30, 20]] },
    { speed: 14, color: "rgba(247,197,159,0.45)", u: 7, list: [[120, 120, 18], [470, 150, 14]] },
    { speed: 26, color: "rgba(244,185,138,0.75)", u: 8, list: [[0, 196, 20], [400, 206, 16]] }
  ];
  function drawMenuSky() {
    const bands = [C.ink, "#3a2840", C.plum, "#5e4060"];
    bands.forEach((color, k) => { ctx.fillStyle = color; ctx.fillRect(0, k * 59, CW, 60); });
    if (Q().sparkles) {
      for (let k = 0; k < 14; k++) {
        const on = (Math.floor(state.time * 2 + k * 1.7) % 5) !== 0;
        if (!on) continue;
        ctx.fillStyle = k % 3 ? C.cream : C.yellow;
        ctx.fillRect((k * 167 + 31) % CW, (k * 53 + 11) % 150, 4, 4);
      }
    }
    for (let layer = 0; layer < Q().clouds; layer++) {
      const L = CLOUDS[layer];
      ctx.fillStyle = L.color;
      for (const [x0, y, cells] of L.list) {
        const w = cells * L.u;
        const span = CW + w + 40;
        const x = Math.round(((x0 + state.time * L.speed) % span) - w - 20);
        const u = L.u;
        ctx.fillRect(x, y, w, u * 3);
        ctx.fillRect(x + u * 2, y - u * 2, w - u * 6, u * 2);
        ctx.fillRect(x + u * 5, y - u * 3, Math.max(u * 3, w / 3), u);
      }
    }
  }

  // ---- settings, icons ----
  // Pressed buttons shrink for a moment (the last press point is inside them).
  function withPress(b, draw) {
    const p = state.press;
    const age = p ? state.time - p.t : 9;
    if (age >= 0.2 || !inRect(p.x, p.y, b, 6)) { draw(); return; }
    const k = 1 - 0.08 * Math.sin(Math.PI * age / 0.2);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  }

  function iconButton(b, fill = C.cream) {
    pixelPanel(b.x, b.y + 6, b.w, b.h, C.brickDark);
    pixelPanel(b.x, b.y, b.w, b.h, fill);
  }

  // Pixel icons drawn from 12x12 masks at a given cell size.
  function drawMask(rows, x, y, u, colors) {
    rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) { const col = colors[row[c]]; if (col) { ctx.fillStyle = col; ctx.fillRect(x + c * u, y + r * u, u, u); } } });
  }
  const GEAR = ["....kk....", "..k.kk.k..", ".kkkggkkk.", "..kggggk..", "kkgg..ggkk", "kkgg..ggkk", "..kggggk..", ".kkkggkkk.", "..k.kk.k..", "....kk...."];
  const GLOBE = ["...kkkk...", ".kkbgbbkk.", ".kggbbgbk.", "kbggbbbgbk", "kbbgbbbbbk", "kbbbbggbbk", "kbbbbgggbk", ".kbbbbggk.", ".kkbbbbkk.", "...kkkk..."];
  const NOTE = ["....kkkkk.", "....kppkk.", "....kkkpk.", "....k..kk.", "....k...k.", "....k...k.", ".kkkk.kkkk", "kppkkkpppk", "kppk.kpppk", ".kkk..kkk."];
  const SPEAKER = [".....k....", "....kk....", "...kyk....", "kkkyyk....", "kyyyyk....", "kyyyyk....", "kkkyyk....", "...kyk....", "....kk....", ".....k...."];

  function drawSettingsButton(b) {
    iconButton(b);
    drawMask(GEAR, b.x + b.w / 2 - 25, b.y + b.h / 2 - 25, 5, { k: C.ink, g: C.roadLight });
  }

  function drawSoundButton(b) {
    iconButton(b, state.muted ? C.creamDark : C.cream);
    const x = b.x + b.w / 2 - 28;
    const y = b.y + b.h / 2 - 25;
    drawMask(SPEAKER, x, y, 5, { k: C.ink, y: C.yellow });
    ctx.fillStyle = state.muted ? C.red : C.ink;
    if (state.muted) {
      for (let k = 0; k < 6; k++) { ctx.fillRect(x + 34 + k * 4, y + 14 + k * 4, 5, 5); ctx.fillRect(x + 54 - k * 4, y + 14 + k * 4, 5, 5); }
    } else {
      ctx.fillRect(x + 36, y + 18, 5, 14); ctx.fillRect(x + 46, y + 10, 5, 30); ctx.fillRect(x + 41, y + 13, 5, 5); ctx.fillRect(x + 41, y + 32, 5, 5);
    }
  }

  function drawMenuAlbumButton(b) {
    iconButton(b, C.yellow);
    const bx = b.x + b.w / 2 - 22;
    const by = b.y + 22;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 4, by - 4, 52, 62);
    ctx.fillStyle = C.blue; ctx.fillRect(bx, by, 44, 54);
    ctx.fillStyle = C.skyLight; ctx.fillRect(bx, by, 44, 6);
    ctx.fillStyle = C.white; ctx.fillRect(bx + 38, by + 4, 4, 50);
    ctx.fillStyle = C.ink; ctx.fillRect(bx + 4, by, 4, 54);
    if (sprites) ctx.drawImage(sprites.tenants.grandma[0][0], 0, 0, 16, 13, bx + 13, by + 14, 24, 20);
  }

  // ---- reward cards, leaderboard ----
  const TROPHY = ["..kkkkkkkk..", "kkkywyyyokkk", "k.kywyyyok.k", "k.kywyyyok.k", ".kkyyyyyokk.", "...kyyyok...", "....kyok....",
    ".....ko.....", "....kyok....", "...kkkkkk...", "..kooooook..", "..kkkkkkkk.."];

  function drawMenuBoardButton(b) {
    iconButton(b);
    drawMask(TROPHY, b.x + b.w / 2 - 30, b.y + b.h / 2 - 30, 5, { k: C.ink, y: C.yellow, w: C.white, o: C.gold });
  }

  function cardShell(title, age) {
    const k = Math.min(1, age / 0.25);
    ctx.fillStyle = "rgba(43,29,46," + (0.75 * k) + ")";
    ctx.fillRect(0, 0, CW, CH);
    const P = CARD_PANEL;
    const y = P.y + Math.round((1 - k) * 80);
    ctx.globalAlpha = k;
    pixelPanel(P.x, y + 10, P.w, P.h, C.brickDark);
    pixelPanel(P.x, y, P.w, P.h, C.cream);
    pixelPanel(P.x + 30, y - 30, P.w - 60, 90, C.yellow);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.fillStyle = C.ink;
    fitFont(title, P.w - 100, 44, "900");
    ctx.fillText(title, CW / 2, y + 15);
    return y - P.y; // vertical offset while sliding in
  }

  function cardButton(dy, coins, age) {
    if (age < 0.45) return;
    withPress(CARD_BTN, () => cardButtonInner(dy, coins));
  }

  function cardButtonInner(dy, coins) {
    const b = CARD_BTN;
    const pulse = 1 + Math.sin(state.time * 5) * 0.03;
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + dy + b.h / 2);
    ctx.scale(pulse, pulse);
    pixelPanel(-b.w / 2, -b.h / 2 + 8, b.w, b.h, C.brickDark);
    pixelPanel(-b.w / 2, -b.h / 2, b.w, b.h, C.green);
    ctx.fillStyle = C.white;
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    const label = t("collect");
    fitFont(label, b.w - 150, 40, "900");
    const lw = ctx.measureText(label).width;
    ctx.direction = "ltr";
    ctx.font = uiFont(40, "900");
    const nw = ctx.measureText("+" + coins).width;
    const total = lw + 24 + 40 + 8 + nw;
    const fit = Math.min(1, (b.w - 48) / total);
    ctx.scale(fit, fit);
    let x = -total / 2;
    ctx.textAlign = "left";
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    fitFont(label, b.w - 150, 40, "900");
    ctx.textAlign = lang === "ar" ? "right" : "left";
    ctx.fillText(label, lang === "ar" ? x + lw : x, 4);
    x += lw + 24;
    drawIcon(sprites.coins[Math.floor(state.time * 6) % 4], x, -20, 40);
    x += 48;
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.font = uiFont(40, "900");
    ctx.fillStyle = C.yellow;
    ctx.fillText("+" + coins, x, 4);
    ctx.restore();
    ctx.textAlign = "center";
  }

  function drawCards() {
    const card = state.cards[0];
    if (!card || !sprites) return;
    const P = CARD_PANEL;
    if (card.kind === "away") {
      const dy = cardShell(t("awayTitle"), card.age);
      // a pile of coins in front of the building
      let n = 0;
      for (let row = 0; row < 5; row++) {
        for (let c = 0; c < 5 - row; c++, n++) {
          const drop = Math.max(0, Math.min(1, (card.age - 0.1 - n * 0.025) / 0.15));
          if (drop <= 0) continue;
          const top = row === 4;
          const cx = CW / 2 + (c - (4 - row) / 2) * 50 - 28;
          const cy = P.y + dy + 300 - row * 40 - (1 - drop) * 60;
          drawIcon(sprites.coins[top ? Math.floor(state.time * 6) % 4 : 0], cx, cy, 56);
        }
      }
      if (card.age > 0.6) {
        ctx.fillStyle = C.white;
        for (let k = 0; k < 3; k++) {
          const a = state.time * 2 + k * 2.1;
          const sx = CW / 2 + Math.cos(a) * 150;
          const sy = P.y + dy + 230 + Math.sin(a * 1.3) * 70;
          const z = (Math.floor(state.time * 8) + k) % 3 === 0 ? 8 : 4;
          ctx.fillRect(sx - z / 2, sy - 2, z, 4); ctx.fillRect(sx - 2, sy - z / 2, 4, z);
        }
      }
      const secs = Math.max(0, Math.round(card.secs));
      const time = t("hoursMins", { h: Math.floor(secs / 3600), m: Math.floor((secs % 3600) / 60) });
      ctx.fillStyle = C.woodDark;
      ctx.direction = lang === "ar" ? "rtl" : "ltr";
      let size = 32;
      let lines;
      do {
        ctx.font = uiFont(size, "800");
        lines = wrapText(t("awayBody", { t: time.replace(/ /g, "\u00a0") }), P.w - 100);
      } while (lines.length > 2 && (size -= 2) >= 22);
      const ly = P.y + dy + (lines.length > 1 ? 396 : 416);
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, ly + i * (size + 8)));
      cardButton(dy, card.coins, card.age);
    } else {
      const dy = cardShell(t("dailyTitle"), card.age);
      const cur = (card.count - 1) % STREAK_REWARDS.length;
      const bw = 72;
      const gap = 6;
      const x0 = CW / 2 - (STREAK_REWARDS.length * bw + (STREAK_REWARDS.length - 1) * gap) / 2;
      const by = P.y + dy + 110;
      STREAK_REWARDS.forEach((reward, i) => {
        const bx = x0 + i * (bw + gap);
        const now = i === cur;
        const lift = now ? Math.round(Math.abs(Math.sin(state.time * 4)) * -8) : 0;
        const big = i === 0 || i === 2 || i === 6;
        pixelPanel(bx, by + lift, bw, 150, i < cur ? C.green : now ? C.yellow : big ? C.white : C.creamDark);
        ctx.direction = "ltr";
        ctx.fillStyle = i < cur ? C.white : C.ink;
        ctx.font = uiFont(26, "900");
        ctx.fillText(String(i + 1), bx + bw / 2, by + lift + 26);
        if (i < cur) {
          ctx.fillStyle = C.white;
          for (let s = 0; s < 4; s++) ctx.fillRect(bx + 18 + s * 5, by + lift + 66 + s * 5, 6, 6);
          for (let s = 0; s < 6; s++) ctx.fillRect(bx + 38 + s * 5, by + lift + 81 - s * 6, 6, 6);
        } else {
          drawIcon(sprites.coins[now ? Math.floor(state.time * 6) % 4 : 0], bx + bw / 2 - (big ? 22 : 16), by + lift + (big ? 52 : 58), big ? 44 : 32);
        }
        ctx.fillStyle = i < cur ? C.white : C.woodDark;
        ctx.font = uiFont(24, "900");
        ctx.fillText(String(reward), bx + bw / 2, by + lift + 128);
      });
      ctx.direction = lang === "ar" ? "rtl" : "ltr";
      ctx.fillStyle = C.red;
      const streak = t("streakN", { n: card.count });
      fitFont(streak, P.w - 80, 46, "900");
      ctx.fillText(streak, CW / 2, P.y + dy + 336);
      ctx.fillStyle = C.woodDark;
      const tip = t("streakTip");
      fitFont(tip, P.w - 80, 30, "800");
      ctx.fillText(tip, CW / 2, P.y + dy + 400);
      cardButton(dy, card.coins, card.age);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
  }

  function drawBoard() {
    const board = state.board;
    if (!board) return;
    ctx.fillStyle = "rgba(43,29,46,0.75)";
    ctx.fillRect(0, 0, CW, CH);
    const x = 50;
    const y = 150;
    const w = CW - 100;
    const h = 960;
    const rtl = lang === "ar";
    pixelPanel(x, y + 10, w, h, C.brickDark);
    pixelPanel(x, y, w, h, C.cream);
    pixelPanel(x + 30, y - 30, w - 60, 90, C.yellow);
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.fillStyle = C.ink;
    fitFont(t("leaderboard"), w - 160, 44, "900");
    ctx.fillText(t("leaderboard"), CW / 2, y + 15);
    drawMask(TROPHY, x + 44, y - 16, 3, { k: C.ink, y: C.yellow, w: C.white, o: C.gold });
    drawMask(TROPHY, x + w - 80, y - 16, 3, { k: C.ink, y: C.yellow, w: C.white, o: C.gold });
    const msg = board.status === "loading" ? t("loading") + ".".repeat(1 + (Math.floor(state.time * 3) % 3))
      : board.status === "off" ? t("lbOffline") : board.entries.length ? "" : t("lbEmpty");
    if (msg) {
      ctx.fillStyle = C.woodDark;
      fitFont(msg, w - 80, 34, "800");
      ctx.fillText(msg, CW / 2, y + 400);
    }
    const medal = [C.yellow, C.creamDark, C.wood];
    board.entries.forEach((entry, n) => {
      const ry = y + 80 + n * 66;
      const mine = board.rank === n + 1;
      pixelPanel(x + 24, ry, w - 48, 58, mine ? C.yellow : n % 2 ? C.cream : C.white, mine ? C.red : C.ink);
      const side = (px) => (rtl ? x + w - px : x + px); // mirror columns for Arabic
      if (n < 3) { ctx.fillStyle = medal[n]; ctx.fillRect(side(46) - 20, ry + 9, 40, 40); ctx.fillStyle = C.ink; ctx.fillRect(side(46) - 20, ry + 45, 40, 4); }
      ctx.direction = "ltr";
      ctx.textAlign = "center";
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(28, "900");
      ctx.fillText(String(n + 1), side(46), ry + 31);
      const name = String(entry && entry.username != null ? entry.username : "?").slice(0, 24);
      ctx.textAlign = rtl ? "right" : "left";
      ctx.direction = rtl ? "rtl" : "ltr";
      fitFont(name, 300, 28, "800");
      ctx.fillText(name, side(86), ry + 31);
      ctx.direction = "ltr";
      ctx.textAlign = rtl ? "left" : "right";
      ctx.font = uiFont(30, "900");
      ctx.fillStyle = C.woodDark;
      const score = String(Math.floor(Number(entry && entry.score) || 0));
      ctx.fillText(score, side(w - 88), ry + 31);
      drawIcon(sprites.coins[0], rtl ? x + 42 : x + w - 74, ry + 13, 32);
    });
    ctx.textAlign = "center";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.fillStyle = C.plum;
    if (state.bestValue > 0 || board.rank) {
      const you = t("lbYou", { n: state.bestValue }) + (board.rank ? "  ·  " + t("rankN", { n: board.rank }) : "");
      fitFont(you, w - 80, 30, "900");
      ctx.fillText(you, CW / 2, y + h - 100);
    }
    ctx.globalAlpha = 0.75 + Math.sin(state.time * 4) * 0.25;
    ctx.fillStyle = C.woodDark;
    ctx.font = uiFont(28, "800");
    ctx.fillText(t("tapContinue"), CW / 2, y + h - 40);
    ctx.globalAlpha = 1;
  }

  function drawSettings() {
    if (!state.settings) return;
    const rtl = lang === "ar";
    ctx.fillStyle = "rgba(43,29,46,0.75)";
    ctx.fillRect(0, 0, CW, CH);
    const panel = state.settings === "lang" ? LANG_PANEL : SET_PANEL;
    pixelPanel(panel.x, panel.y + 10, panel.w, panel.h, C.brickDark);
    pixelPanel(panel.x, panel.y, panel.w, panel.h, C.cream);
    pixelPanel(panel.x + 30, panel.y - 30, panel.w - 60, 90, C.yellow);
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.fillStyle = C.ink;
    const title = state.settings === "lang" ? t("language") : t("settings");
    fitFont(title, panel.w - 100, 44, "900");
    ctx.fillText(title, CW / 2, panel.y + 15);
    // a row: icon on the reading side, label, value on the other side
    const row = (b, icon, label, value, fill) => withPress(b, () => {
      iconButton(b, fill);
      const iconX = rtl ? b.x + b.w - 84 : b.x + 24;
      if (icon) icon(iconX, b.y + b.h / 2 - 30);
      ctx.fillStyle = C.ink;
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.textAlign = rtl ? "right" : "left";
      fitFont(label, value ? 150 : 190, 34, "900");
      ctx.fillText(label, rtl ? iconX - 20 : iconX + 84, b.y + b.h / 2 + 2);
      if (value) {
        ctx.textAlign = rtl ? "left" : "right";
        ctx.fillStyle = C.woodDark;
        fitFont(value, 160, 32, "800");
        ctx.fillText(value, rtl ? b.x + 24 : b.x + b.w - 24, b.y + b.h / 2 + 2);
      }
      ctx.textAlign = "center";
    });
    if (state.settings === "lang") {
      LANGS.forEach((code, k) => {
        const b = langRow(k);
        const on = code === lang;
        iconButton(b, on ? C.yellow : C.white);
        ctx.fillStyle = C.ink;
        ctx.direction = code === "ar" ? "rtl" : "ltr";
        ctx.font = uiFont(36, on ? "900" : "800");
        ctx.fillText(LANG_NAMES[code], CW / 2, b.y + b.h / 2 + 2);
        if (on) drawMask(["........k", ".......kk", "k.....kk.", "kk...kk..", ".kk.kk...", "..kkk....", "...k....."], rtl ? b.x + 30 : b.x + b.w - 66, b.y + 23, 5, { k: C.green });
      });
      ctx.direction = rtl ? "rtl" : "ltr";
      return;
    }
    row(SET_LANG, (x, y) => drawMask(GLOBE, x, y + 5, 5, { k: C.ink, b: C.blue, g: C.green }), t("language"), LANG_NAMES[lang], C.white);
    row(SET_SOUND, (x, y) => drawMask(SPEAKER, x, y + 5, 5, { k: C.ink, y: C.yellow }), t("sound"), state.muted ? t("off") : t("on"), state.muted ? C.creamDark : C.white);
    const musicOn = state.musicOn && !state.muted;
    row(SET_MUSIC, (x, y) => drawMask(NOTE, x, y + 5, 5, { k: C.ink, p: C.purple }), t("music"), musicOn ? t("on") : t("off"), musicOn ? C.white : C.creamDark);
    const levelName = t("q" + qualityLevel[0].toUpperCase() + qualityLevel.slice(1));
    const qValue = qualitySetting === "auto" ? t("qAuto") + " · " + levelName : levelName;
    row(SET_QUALITY, (x, y) => {
      // three rising bars, filled up to the level in use
      const level = ["low", "mid", "high"].indexOf(qualityLevel);
      for (let k = 0; k < 3; k++) {
        const bh = 20 + k * 14;
        ctx.fillStyle = C.ink; ctx.fillRect(x + 4 + k * 18, y + 54 - bh, 16, bh + 4);
        ctx.fillStyle = k <= level ? C.green : C.creamDark; ctx.fillRect(x + 8 + k * 18, y + 58 - bh, 8, bh - 4);
      }
    }, t("graphics"), qValue, C.white);
    withPress(SET_CLOSE, () => {
      iconButton(SET_CLOSE, C.yellow);
      ctx.fillStyle = C.ink;
      ctx.direction = rtl ? "rtl" : "ltr";
      fitFont(t("close"), SET_CLOSE.w - 40, 38, "900");
      ctx.fillText(t("close"), CW / 2, SET_CLOSE.y + SET_CLOSE.h / 2 + 2);
    });
  }

  // Loading: the logo, a floor plan filling room by room, the real sprite-cache progress and a rotating tip.
  function drawLoading() {
    ctx.fillStyle = C.plum;
    ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = C.ink;
    for (let y = 0; y < CH; y += 64) ctx.fillRect(0, y, CW, 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (logo) {
      const k = 8;
      const big = logo.big;
      ctx.drawImage(big, (CW - big.width * k) / 2, 200, big.width * k, big.height * k);
      ctx.drawImage(logo.sub, (CW - logo.sub.width * 4) / 2, 200 + big.height * k + 22, logo.sub.width * 4, logo.sub.height * 4);
    }
    const filled = Math.ceil(state.loadProgress * 4);
    const px = CW / 2 - 100;
    const py = 500;
    ctx.fillStyle = C.ink; ctx.fillRect(px - 6, py - 6, 212, 200);
    ctx.fillStyle = C.brickDark; ctx.fillRect(px, py, 200, 188);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < filled ? [C.peach, C.mint, C.skyLight, C.dusk][i] : C.plum;
      ctx.fillRect(px + 8 + (i % 2) * 102, py + 8 + (i >> 1) * 90, 82, 82);
    }
    ctx.fillStyle = C.stone; ctx.fillRect(CW / 2 - 9, py, 18, 188);
    const bw = 440;
    const x = (CW - bw) / 2;
    const y = 790;
    ctx.fillStyle = C.ink; ctx.fillRect(x - 6, y - 6, bw + 12, 48);
    ctx.fillStyle = C.woodDark; ctx.fillRect(x, y, bw, 36);
    ctx.fillStyle = C.gold; ctx.fillRect(x, y, Math.round(bw * state.loadProgress / 11) * 11, 36);
    ctx.fillStyle = C.yellow; ctx.fillRect(x, y, Math.round(bw * state.loadProgress / 11) * 11, 8);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = C.cream;
    ctx.font = uiFont(34);
    ctx.fillText(t("loading") + ".".repeat(1 + (Math.floor(state.time * 3) % 3)), CW / 2, y - 46);
    ctx.fillStyle = C.dusk;
    ctx.font = uiFont(30, "700");
    const tip = t("tip" + (1 + ((Math.floor(state.tipIndex) || 0) % 4)));
    wrapText(tip, 600).forEach((line, k) => ctx.fillText(line, CW / 2, 920 + k * 40));
  }

  function render() {
    const scale = Q().scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state.screen === "loading") {
      drawLoading();
      return;
    }
    drawWorld();
    ctx.drawImage(world.canvas, 0, 0, W * SCALE, H * SCALE);
    drawUi();
    if (state.flash) {
      ctx.globalAlpha = state.flash.a * (state.flash.life / state.flash.max);
      ctx.fillStyle = state.flash.color;
      ctx.fillRect(0, 0, CW, CH);
      ctx.globalAlpha = 1;
    }
  }

  // ---- loop ----
  let last = performance.now();
  function frame(now) {
    if (destroyed) return;
    const raw = now - last;
    const dt = Math.min(0.11, Math.max(0, raw / 1000));
    last = now;
    sampleFrame(raw);
    update(dt);
    render();
    frameId = requestAnimationFrame(frame);
  }
  frameId = requestAnimationFrame(frame);

  // ---- boot ----
  (async () => {
    logo = buildLogo();
    state.tipIndex = Math.floor(Math.random() * 4);
    saved = await loadSaved();
    lang = LANGS.includes(saved.language) ? saved.language : deviceLanguage();
    state.muted = !!saved.muted;
    state.musicOn = saved.music !== false;
    qualitySetting = validSetting(saved.quality);
    if (qualitySetting !== "auto") { probe.done = true; qualityLevel = qualitySetting; }
    applyQuality();
    t = makeT(strings(), lang);
    sprites = await buildSprites((p) => { state.loadProgress = p; });
    if (destroyed) return;
    silhouettes = buildSilhouettes();
    if (isEdit) {
      seedEditScene();
      return;
    }
    state.loadProgress = 1;
    restored = restoreGame(saved.game);
    if (restored) applyRestore(restored);
    else seedMenuScene();
    later(250, () => { state.screen = "menu"; });
  })();

  async function loadSaved() {
    try {
      if (typeof lib.getUserGameState === "function") {
        const result = await lib.getUserGameState();
        if (result && result.state && typeof result.state === "object") return { ...result.state };
      }
    } catch (error) { /* start fresh */ }
    return {};
  }

  // Menu background: the building with four happy tenants walking about (replaced when PLAY starts).
  function seedMenuScene() {
    const rooms = startingRooms();
    const cast = [["student", 0, ["bed", "desk", "lamp", "plant", null, "armchair"]], ["chef", 1, ["plant", "kitchen", "fridge", "monstera", null, null]],
      ["painter", 0, ["bookshelf", "easel", null, "plant", "lamp", null]], ["petlover", 1, ["lamp", "pethouse", "tv", null, "aquarium", null]]];
    cast.forEach(([type, look, furniture], i) => {
      rooms[i].open = true;
      rooms[i].furniture = furniture;
      rooms[i].tenant = { id: 900 + i, type, budget: 30, wish: "cozy", look, mood: 5, rx: 20 + i * 12, ry: 50, tx: 40, ty: 50, dir: 1, walkT: 0, pause: i * 0.7, happy: 0, complaint: null };
    });
    state.rooms = rooms;
  }

  function buildLogo() {
    const word1 = "PIXEL";
    const word2 = "LANDLORD";
    const sub = "RENT DAY RUSH";
    const big = makeCanvas(logoWidth(word2) + 2, 17);
    drawLogoText(big.ctx, word1, (logoWidth(word2) - logoWidth(word1)) >> 1, 0, C.yellow, C.ink);
    drawLogoText(big.ctx, word2, 0, 9, C.white, C.ink);
    const subCanvas = makeCanvas(logoWidth(sub) + 2, 9);
    drawLogoText(subCanvas.ctx, sub, 0, 0, C.cream, C.ink);
    return { big: big.canvas, sub: subCanvas.canvas };
  }

  function buildSilhouettes() {
    const out = {};
    for (const type of TENANT_TYPES) {
      const { canvas: c, ctx: g } = makeCanvas(TENANT_W, TENANT_H);
      g.drawImage(sprites.tenants[type.id][0][0], 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = C.plum;
      g.fillRect(0, 0, TENANT_W, TENANT_H);
      out[type.id] = c;
    }
    return out;
  }

  function seedEditScene() {
    state.rooms[0].tenant = { ...firstTenant(), mood: 5, rx: 38, ry: 60, tx: 38, ty: 60, dir: 1, walkT: 0, pause: 99, happy: 0, complaint: null };
    state.rooms[1].tenant = { id: 9, type: "chef", budget: 14, wish: "green", look: 1, mood: 3, rx: 38, ry: 68, tx: 38, ty: 68, dir: -1, walkT: 0, pause: 99, happy: 0, complaint: { type: "leak", age: 4 } };
    state.rooms[1].coin = { value: 3, age: 0 };
    state.rooms[0].furniture = ["bed", "tv", null, "plant", null, null];
    state.rooms[1].furniture = ["plant", "kitchen", "bookshelf", null, null, null];
    const bonus = budgetBonus(state.rooms, cfg);
    state.queue = [makeTenant(rng, 1, bonus), makeTenant(rng, 2, bonus)];
    state.queue.forEach((q, i) => { q.slot = i; q.x = QUEUE_X[i]; q.walk = 0; });
    state.coins = 12;
    state.ftue = "done";
    state.zoomedOnce = true;
  }

  function showParameters() {
    if (typeof lib.showGameParameters !== "function") return;
    const params = {};
    for (const [key, spec] of Object.entries(PARAMS)) {
      params[spec.label] = { key: "cfg." + key, type: "slider", min: spec.min, max: spec.max, step: spec.step };
    }
    if (!window.gameConfig.cfg) window.gameConfig.cfg = {};
    for (const [key, spec] of Object.entries(PARAMS)) if (window.gameConfig.cfg[key] === undefined) window.gameConfig.cfg[key] = spec.def;
    try {
      lib.showGameParameters({ name: "Pixel Landlord", params });
    } catch (error) {
      if (typeof lib.log === "function") lib.log("Pixel Landlord: parameter panel unavailable.");
    }
  }

  function destroy() {
    destroyed = true;
    cancelAnimationFrame(frameId);
    cleanup.forEach((fn) => fn());
    if (audio && audio.close) audio.close().catch(() => {});
  }

  // Test hook (read-only view plus a few drivers for automated checks).
  window.__pl = {
    state: () => state,
    cfg: () => cfg,
    lang: () => lang,
    start: startGame,
    collect: tryCollect,
    buy: tryBuy,
    fix: tapComplaint,
    rentDay: startRentDay,
    buildFloor: tryBuildFloor,
    setFloor,
    album: openAlbum,
    forceEvent: (kind, room) => {
      const ev = { kind, room, floor: state.floor };
      if (kind === "boom") { state.boom = cfg.boomTime; toast(t("evBoom", { n: cfg.boomTime }), C.red); return; }
      const total = eventDuration(kind, cfg);
      state.event = { ...ev, time: total, total, x: 30, y: 52, tx: 40, ty: 52, dir: 1 };
    },
    closeStarUp,
    endRush,
    sell: trySell,
    save: saveGame,
    quality: () => ({ setting: qualitySetting, level: qualityLevel, canvas: [canvas.width, canvas.height], probe: probe.done, particles: state.puffs.length }),
    cycleQuality,
    toggleMusic,
    music: () => (music ? { playing: music.playing, step: music.step, audio: audio.state } : null),
    flashAt: () => lastFlashAt,
    // ms per frame of update + render (the 1-pixel read forces the canvas to finish drawing)
    bench: (frames = 60) => {
      const t0 = performance.now();
      for (let k = 0; k < frames; k++) { update(1 / 60); render(); ctx.getImageData(0, 0, 1, 1); }
      return (performance.now() - t0) / frames;
    },
    flash,
    snapshot,
    saved: () => saved,
    collectCard,
    board: openBoard,
    away: queueAway,
    guestNow: () => { state.guestDone = false; state.guestTimer = cfg.guestDelay; },
    zoom: openZoom,
    slot: selectSlot,
    setLang: setLanguage,
    shop: setShopTag,
    step: (seconds) => { for (let s = 0; s < seconds; s += 0.1) update(0.1); }
  };

  return { destroy };
}

window.run = run;
