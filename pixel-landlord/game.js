// Pixel Landlord: Rent Day Rush. Stage 1: one floor seen from above (2x2 rooms, corridor, entrance),
// tenants waiting outside, drag them into rooms, collect rent coins, unlock rooms, zoom into a room.
import { PARAMS, readConfig } from "./src/config.js";
import { DEFAULT_STRINGS, LANGS, deviceLanguage, makeT } from "./src/i18n.js";
import {
  startingRooms, makeRng, roomRent, roomUnlockCost, matchRoom, makeTenant, firstTenant, arrivalStep,
  roomCoinStep, collectCoin, moveIn, unlockRoom
} from "./src/logic.js";
import {
  PALETTE as C, ROOM_W, ROOM_H, BACK_WALL, TENANT_W, TENANT_H, makeCanvas, buildSprites,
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
    queue: [],
    arrival: { waiting: 0, timer: 0 },
    nextId: 1,
    time: 0,
    drag: null,
    hoverRoom: -1,
    floats: [],
    puffs: [],
    toast: null,
    ftue: "drag", // drag -> coin -> done
    coinShake: 0
  };
  const floorCount = Math.ceil(state.rooms.length / ROOMS_PER_FLOOR);
  const roomCanvases = state.rooms.map(() => makeCanvas(ROOM_W, ROOM_H));
  let sprites = null;
  let logo = null;

  // ---- helpers ----
  function haptic(effect) {
    try {
      if (lib.haptics && typeof lib.haptics.play === "function") lib.haptics.play(effect);
    } catch (error) { /* optional */ }
  }

  let audio = null;
  function blip(freq, dur = 0.08, type = "square", vol = 0.05) {
    try {
      if (!audio) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audio = new Ctx();
      }
      if (audio.state === "suspended") audio.resume();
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
    swoosh: () => blip(420, 0.08, "triangle", 0.05),
    unlock: () => { blip(523, 0.08); later(80, () => blip(659, 0.08)); later(160, () => blip(784, 0.14)); }
  };

  function toast(text, color = C.ink) {
    state.toast = { text, color, life: 2 };
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1 });
  }

  function addPuff(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      state.puffs.push({ x, y, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 10, life: 0.5, color });
    }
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
      Object.assign(room.tenant, { rx: 46, ry: 70, tx: 38, ty: 50, dir: -1, walkT: 0, pause: 0.6, happy: 1.2 });
      state.queue = state.queue.filter((q) => q !== tenant);
      relayoutQueue();
      state.coins += cfg.welcomeCoins;
      const r = roomRect(roomIndex);
      addPuff(r.x + 38, r.y + 50, result === "green" ? C.green : C.yellow);
      if (cfg.welcomeCoins > 0) addFloat(r.x + 38, r.y + 30, "+" + cfg.welcomeCoins, C.gold);
      toast(result === "green" ? t("perfect") : t("movedIn"), result === "green" ? C.green : C.ink);
      (result === "green" ? sfx.perfect : sfx.drop)();
      haptic("success");
      if (state.ftue === "drag") state.ftue = "coin";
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
      addPuff(pos.x, pos.y, C.gold);
    } else {
      addFloat(30, 26, "+" + value, C.gold);
    }
    sfx.coin();
    haptic("tap");
    if (state.ftue === "coin") state.ftue = "done";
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
      toast(t("unlocked"), C.green);
      sfx.unlock();
      haptic("success");
    } else {
      toast(t("needCoins", { n: cost }), C.red);
      sfx.no();
      haptic("warning");
    }
    return true;
  }

  function setFloor(floor) {
    if (floor < 0 || floor >= floorCount || floor === state.floor) return;
    state.floor = floor;
    state.hoverRoom = -1;
    sfx.swoosh();
    haptic("tap");
  }

  function openZoom(roomIndex) {
    state.zoom = roomIndex;
    state.zoomedOnce = true;
    sfx.swoosh();
    haptic("tap");
  }

  function closeZoom() {
    if (state.zoom < 0) return;
    state.zoom = -1;
    sfx.swoosh();
  }

  function startGame() {
    if (state.screen !== "menu") return;
    state.screen = "play";
    state.arrival.timer = 0;
    addTenantToQueue({ ...firstTenant() }, 120);
    sfx.unlock();
    haptic("tap");
  }

  // ---- input ----
  const PLAY_BTN = { x: 180, y: 1050, w: 360, h: 120 };
  const TABS = [{ x: 452, y: 10, w: 120, h: 68 }, { x: 588, y: 10, w: 120, h: 68 }];
  const CLOSE_BTN = { x: 600, y: 92, w: 108, h: 72 };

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

  function tabAt(p) {
    return TABS.findIndex((tab, i) => i < floorCount && inRect(p.x, p.y, tab, 6));
  }

  function onPointerDown(event) {
    if (isEdit) return;
    event.preventDefault();
    const p = toCanvas(event);
    if (state.screen === "menu") {
      if (inRect(p.x, p.y, PLAY_BTN, 20)) startGame();
      return;
    }
    if (state.screen !== "play" || state.drag) return;
    if (state.zoom >= 0) {
      const room = state.rooms[state.zoom];
      if (room.coin) {
        const c = coinLocal(state.zoom);
        const cx = ZX + c.x * ZOOM_S;
        const cy = ZY + c.y * ZOOM_S;
        if (Math.abs(p.x - cx) <= 60 && Math.abs(p.y - cy) <= 60) { tryCollect(state.zoom); return; }
      }
      const inside = inRect(p.x, p.y, { x: ZX, y: ZY, w: ROOM_W * ZOOM_S, h: ROOM_H * ZOOM_S });
      if (inRect(p.x, p.y, CLOSE_BTN, 10) || (!inside && p.y < PANEL_TOP)) closeZoom();
      return;
    }
    const tab = tabAt(p);
    if (tab >= 0) { setFloor(tab); return; }
    const bx = p.x / SCALE;
    const by = p.y / SCALE;
    // coins first: they are small and time-limited
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      if (i >= state.rooms.length || !state.rooms[i].coin) continue;
      const pos = coinWorld(i);
      if (Math.abs(bx - pos.x) <= 9 && Math.abs(by - pos.y) <= 9) { tryCollect(i); return; }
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

  function onPointerMove(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const p = toCanvas(event);
    state.drag.x = p.x / SCALE;
    state.drag.y = p.y / SCALE;
    const tab = tabAt({ x: p.x, y: p.y - state.drag.lift * SCALE });
    if (tab >= 0) setFloor(tab);
    state.hoverRoom = roomAt(state.drag.x, state.drag.y - state.drag.lift, 3);
  }

  function endDrag(event, cancelled) {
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
    if (state.screen === "menu" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.screen !== "play") return;
    if (event.key === "Escape") { closeZoom(); return; }
    if (event.key === "c" || event.key === "C") {
      for (let i = 0; i < state.rooms.length; i++) tryCollect(i);
      return;
    }
    if (state.zoom >= 0) return;
    if (event.key === "ArrowUp" || event.key === "PageUp") { event.preventDefault(); setFloor(state.floor + 1); return; }
    if (event.key === "ArrowDown" || event.key === "PageDown") { event.preventDefault(); setFloor(state.floor - 1); return; }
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
    tenant.tx = 10 + rng() * (ROOM_W - 20);
    tenant.ty = BACK_WALL + 22 + rng() * (ROOM_H - BACK_WALL - 28);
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
    for (const p of state.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; }
    state.coinShake = Math.max(0, state.coinShake - dt);

    if (state.screen !== "play" || isEdit) return;

    if (arrivalStep(state.arrival, dt, cfg)) addTenantToQueue(makeTenant(rng, state.nextId++));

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

    state.rooms.forEach((room, i) => {
      const event = roomCoinStep(room, dt, cfg);
      const shown = floorOf(i) === state.floor && state.zoom < 0;
      if (event && event.kind === "pop") {
        if (shown) addPuff(coinWorld(i).x, coinWorld(i).y, C.gold);
        sfx.pop();
      } else if (event && event.kind === "auto") {
        state.coins += event.value;
        if (event.value > 0 && shown) addFloat(coinWorld(i).x, coinWorld(i).y, "+" + event.value, C.creamDark);
      }
      const tenant = room.tenant;
      if (!tenant) return;
      tenant.happy = Math.max(0, tenant.happy - dt);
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
    });
  }

  // ---- draw: one room into its own small canvas (used by the floor view and the zoom view) ----
  function drawTenantSprite(g, tenant, feetX, feetY, frame, dir = 1) {
    const img = sprites.tenants[tenant.type][tenant.look][frame];
    g.fillStyle = "rgba(43,29,46,0.3)";
    g.fillRect(Math.round(feetX) - 5, Math.round(feetY) - 1, 10, 2);
    const x = Math.round(feetX - TENANT_W / 2);
    const y = Math.round(feetY) - TENANT_H;
    if (dir < 0) {
      g.save(); g.translate(x + TENANT_W, y); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
    } else {
      g.drawImage(img, x, y);
    }
  }

  function drawHearts(g, x, y, mood) {
    for (let h = 0; h < 5; h++) {
      g.fillStyle = h < mood ? C.red : C.plum;
      const hx = x + h * 6;
      g.fillRect(hx, y, 2, 1); g.fillRect(hx + 3, y, 2, 1); g.fillRect(hx, y + 1, 5, 2); g.fillRect(hx + 1, y + 3, 3, 1); g.fillRect(hx + 2, y + 4, 1, 1);
    }
  }

  function plate(g, x, y, icon, text, textColor = C.woodDark) {
    const w = (icon ? 9 : 2) + digitsWidth(text) + 2;
    g.fillStyle = C.ink; g.fillRect(x, y, w + 2, 10);
    g.fillStyle = C.cream; g.fillRect(x + 1, y + 1, w, 8);
    if (icon) g.drawImage(icon, x + 2, y + 1);
    drawDigits(g, text, x + (icon ? 10 : 3), y + 3, textColor);
    return w + 2;
  }

  function renderRoom(i) {
    const room = state.rooms[i];
    const g = roomCanvases[i].ctx;
    g.clearRect(0, 0, ROOM_W, ROOM_H);
    if (!room.open) {
      g.drawImage(sprites.rooms.locked, 0, 0);
      const cx = 38;
      const cy = 40;
      g.fillStyle = C.ink; g.fillRect(cx - 7, cy - 1, 14, 12); g.fillRect(cx - 5, cy - 7, 10, 2); g.fillRect(cx - 5, cy - 7, 2, 7); g.fillRect(cx + 3, cy - 7, 2, 7);
      g.fillStyle = C.yellow; g.fillRect(cx - 6, cy, 12, 10);
      g.fillStyle = C.ink; g.fillRect(cx - 1, cy + 3, 2, 4);
      const label = String(roomUnlockCost(room, cfg));
      const pw = 9 + digitsWidth(label) + 4;
      plate(g, Math.round(cx - pw / 2), cy + 14, sprites.coins[0], label);
      return;
    }
    g.drawImage(sprites.rooms[room.tags[0]], 0, 0);
    plate(g, 2, 2, sprites.wishes[room.tags[0]], String(roomRent(room, cfg)));
    const tenant = room.tenant;
    if (tenant) {
      const happy = tenant.happy > 0;
      const frame = happy ? 2 : tenant.pause > 0 ? 0 : Math.floor(tenant.walkT * 6) % 2;
      const hop = happy ? Math.abs(Math.round(Math.sin(state.time * 12) * 2)) : 0;
      drawTenantSprite(g, tenant, tenant.rx, tenant.ry - hop, frame, tenant.dir);
      g.fillStyle = C.ink; g.fillRect(ROOM_W - 33, 2, 32, 7);
      drawHearts(g, ROOM_W - 32, 3, tenant.mood);
    }
    if (room.coin) {
      const c = coinLocal(i);
      const fading = room.coin.age > cfg.autoCollectAfter - 3;
      if (!(fading && Math.floor(state.time * 10) % 2)) {
        g.fillStyle = "rgba(43,29,46,0.35)"; g.fillRect(c.x - 4, c.y + 6, 9, 2);
        g.drawImage(sprites.coins[Math.floor(state.time * 8) % 4], c.x - 4, c.y - 4);
      }
    }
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
      const frame = walking ? Math.floor(tenant.walk * 6) % 2 : 0;
      const bob = walking ? 0 : Math.round(Math.sin(state.time * 3 + tenant.id) * 0.6);
      drawTenantSprite(g, tenant, tenant.x, QUEUE_FEET_Y + bob, frame, walking ? -1 : 1);
      if (!walking) drawBubble(g, tenant, tenant.x, QUEUE_FEET_Y - TENANT_H + bob);
    }
    if (state.drag) {
      const d = state.drag;
      const feetY = Math.round(d.y - d.lift + 8);
      drawTenantSprite(g, d.tenant, d.x, feetY, Math.floor(state.time * 6) % 2);
      drawBubble(g, d.tenant, d.x, feetY - TENANT_H);
    }
  }

  function drawFx(g) {
    for (const p of state.puffs) {
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
    for (const f of state.floats) {
      const w = digitsWidth(f.text);
      drawDigits(g, f.text, Math.round(f.x - w / 2) + 1, Math.round(f.y) + 1, C.ink);
      drawDigits(g, f.text, Math.round(f.x - w / 2), Math.round(f.y), f.color);
    }
  }

  function drawFtueHand(g) {
    if (state.drag || state.zoom >= 0) return;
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
    } else {
      return;
    }
    const k = (state.time % 1.6) / 1.6;
    const ease = k < 0.8 ? k / 0.8 : 1;
    const hx = Math.round(from.x + (to.x - from.x) * ease);
    const hy = Math.round(from.y + (to.y - from.y) * ease + (from === to ? Math.sin(state.time * 8) * 2 : 0));
    g.fillStyle = C.ink; g.fillRect(hx - 1, hy - 1, 4, 11); g.fillRect(hx - 1, hy + 4, 10, 8);
    g.fillStyle = C.white; g.fillRect(hx, hy, 2, 9); g.fillRect(hx, hy + 5, 8, 6);
    g.fillStyle = C.creamDark; g.fillRect(hx + 3, hy + 5, 1, 3); g.fillRect(hx + 5, hy + 5, 1, 3);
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
    g.fillStyle = C.grass;
    g.fillRect(0, 0, W, H);
    if (!sprites) return;
    drawBuilding(g);
    drawOutside(g);
    for (let slot = 0; slot < ROOMS_PER_FLOOR; slot++) {
      const i = state.floor * ROOMS_PER_FLOOR + slot;
      const r = { x: SLOT_X[slot % 2], y: SLOT_Y[slot >> 1], w: ROOM_W, h: ROOM_H };
      if (i >= state.rooms.length) { drawConstruction(g, r); continue; }
      renderRoom(i);
      g.drawImage(roomCanvases[i].canvas, r.x, r.y);
      roomHighlight(g, i, r);
    }
    drawHud(g);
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

  function drawTabs() {
    ctx.direction = "ltr";
    for (let i = 0; i < floorCount; i++) {
      const tab = TABS[i];
      pixelPanel(tab.x, tab.y, tab.w, tab.h, i === state.floor ? C.yellow : C.creamDark);
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(34, "900");
      ctx.fillText((i + 1) + "F", tab.x + tab.w / 2, tab.y + tab.h / 2 + 2);
    }
  }

  function drawBottomPanel() {
    pixelPanel(12, PANEL_TOP + 8, CW - 24, CH - PANEL_TOP - 20, C.cream);
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    let tip = null;
    if (state.ftue === "drag") tip = t("tipDrag");
    else if (state.ftue === "coin" && state.rooms.some((room) => room.coin)) tip = t("tipCoins");
    if (tip) {
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(36, "800");
      const lines = wrapText(tip, 620);
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, PANEL_TOP + 130 - (lines.length - 1) * 22 + i * 44));
      return;
    }
    // queue status: next arrival countdown
    const full = state.queue.length >= cfg.maxWaiting;
    const left = Math.max(0, Math.ceil(cfg.arrivalEvery - state.arrival.timer));
    ctx.fillStyle = C.woodDark;
    ctx.font = uiFont(32, "800");
    ctx.fillText(full ? "• • •" : t("nextTenant", { n: left }), CW / 2, PANEL_TOP + 70);
    const bx = 90;
    const bw = CW - 180;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 4, PANEL_TOP + 100, bw + 8, 32);
    ctx.fillStyle = C.creamDark; ctx.fillRect(bx, PANEL_TOP + 104, bw, 24);
    const k = full ? 1 : Math.min(1, state.arrival.timer / cfg.arrivalEvery);
    ctx.fillStyle = full ? C.green : C.gold; ctx.fillRect(bx, PANEL_TOP + 104, Math.round(bw * k / 8) * 8, 24);
    if (!state.zoomedOnce && state.rooms.some((room) => room.tenant)) {
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(28, "700");
      ctx.fillText(t("tipZoom"), CW / 2, PANEL_TOP + 186);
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
    ctx.drawImage(roomCanvases[i].canvas, ZX, ZY, ROOM_W * ZOOM_S, ROOM_H * ZOOM_S);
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
    // info strip under the room: rent and tag, the tenant, their wish and mood
    pixelPanel(12, PANEL_TOP + 8, CW - 24, CH - PANEL_TOP - 20, C.cream);
    const y = PANEL_TOP + 130;
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.font = uiFont(44, "900");
    ctx.fillStyle = C.woodDark;
    drawIcon(sprites.wishes[room.tags[0]], 48, y - 25, 49);
    drawIcon(sprites.coins[0], 112, y - 27, 54);
    ctx.fillText(String(roomRent(room, cfg)), 174, y + 2);
    const tenant = room.tenant;
    if (tenant) {
      ctx.drawImage(sprites.tenants[tenant.type][tenant.look][0], 270, y - 54, TENANT_W * 6, TENANT_H * 6);
      drawIcon(sprites.wishes[tenant.wish], 368, y - 25, 49);
      ctx.fillStyle = room.tags.includes(tenant.wish) ? C.green : C.creamDark;
      ctx.fillRect(368, y + 32, 49, 8);
      for (let h = 0; h < 5; h++) {
        ctx.fillStyle = h < tenant.mood ? C.red : C.creamDark;
        const hx = 450 + h * 44;
        ctx.fillRect(hx, y - 16, 14, 6); ctx.fillRect(hx + 18, y - 16, 14, 6);
        ctx.fillRect(hx - 2, y - 10, 36, 14); ctx.fillRect(hx + 4, y + 4, 24, 6); ctx.fillRect(hx + 10, y + 10, 12, 6);
      }
    }
    ctx.textAlign = "center";
  }

  function drawUi() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    if (state.screen === "menu") {
      ctx.fillStyle = "rgba(43,29,46,0.55)";
      ctx.fillRect(0, 0, CW, CH);
      if (logo) {
        const k = 9;
        const big = logo.big;
        ctx.drawImage(big, (CW - big.width * k) / 2, 220, big.width * k, big.height * k);
        ctx.drawImage(logo.sub, (CW - logo.sub.width * 5) / 2, 220 + big.height * k + 28, logo.sub.width * 5, logo.sub.height * 5);
      }
      const pulse = 1 + Math.sin(state.time * 4) * 0.03;
      const b = PLAY_BTN;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(pulse, pulse);
      pixelPanel(-b.w / 2, -b.h / 2 + 10, b.w, b.h, C.brickDark);
      pixelPanel(-b.w / 2, -b.h / 2, b.w, b.h, C.yellow);
      ctx.fillStyle = C.ink;
      ctx.font = uiFont(56, "900");
      ctx.fillText(t("play"), 0, 4);
      ctx.restore();
      return;
    }
    if (state.screen !== "play") return;
    drawTabs();
    if (state.zoom >= 0) drawZoom();
    else drawBottomPanel();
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
  }

  function drawLoading() {
    ctx.fillStyle = C.plum;
    ctx.fillRect(0, 0, CW, CH);
    const bw = 420;
    const x = (CW - bw) / 2;
    const y = 700;
    ctx.fillStyle = C.ink; ctx.fillRect(x - 6, y - 6, bw + 12, 48);
    ctx.fillStyle = C.woodDark; ctx.fillRect(x, y, bw, 36);
    ctx.fillStyle = C.gold; ctx.fillRect(x, y, Math.round(bw * state.loadProgress / 12) * 12, 36);
    ctx.fillStyle = C.cream;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = uiFont(34);
    ctx.fillText(t("loading") + ".".repeat(1 + (Math.floor(state.time * 3) % 3)), CW / 2, y - 50);
    // a floor plan that fills room by room while loading
    const filled = Math.ceil(state.loadProgress * 4);
    ctx.fillStyle = C.brickDark; ctx.fillRect(CW / 2 - 110, 380, 220, 200);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < filled ? [C.peach, C.mint, C.skyLight, C.dusk][i] : C.plum;
      ctx.fillRect(CW / 2 - 100 + (i % 2) * 110, 390 + (i >> 1) * 94, 90, 86);
    }
    ctx.fillStyle = C.stone; ctx.fillRect(CW / 2 - 10, 390, 20, 190);
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    if (state.screen === "loading") {
      drawLoading();
      return;
    }
    drawWorld();
    ctx.drawImage(world.canvas, 0, 0, W * SCALE, H * SCALE);
    drawUi();
  }

  // ---- loop ----
  let last = performance.now();
  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.11, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    frameId = requestAnimationFrame(frame);
  }
  frameId = requestAnimationFrame(frame);

  // ---- boot ----
  (async () => {
    lang = await loadLanguage();
    t = makeT(strings(), lang);
    sprites = await buildSprites((p) => { state.loadProgress = p; });
    if (destroyed) return;
    logo = buildLogo();
    if (isEdit) {
      seedEditScene();
      return;
    }
    state.loadProgress = 1;
    later(250, () => { state.screen = "menu"; });
  })();

  async function loadLanguage() {
    try {
      if (typeof lib.getUserGameState === "function") {
        const saved = await lib.getUserGameState();
        const code = saved && saved.state && saved.state.language;
        if (LANGS.includes(code)) return code;
      }
    } catch (error) { /* keep device language */ }
    return deviceLanguage();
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

  function seedEditScene() {
    state.rooms[0].tenant = { ...firstTenant(), mood: 4, rx: 40, ry: 58, tx: 40, ty: 58, dir: 1, walkT: 0, pause: 99, happy: 0 };
    state.rooms[1].tenant = { id: 9, type: "chef", budget: 14, wish: "green", look: 1, mood: 4, rx: 40, ry: 66, tx: 40, ty: 66, dir: -1, walkT: 0, pause: 99, happy: 0 };
    state.rooms[1].coin = { value: 3, age: 0 };
    state.queue = [makeTenant(rng, 1), makeTenant(rng, 2)];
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
    step: (seconds) => { for (let s = 0; s < seconds; s += 0.1) update(0.1); }
  };

  return { destroy };
}

window.run = run;
