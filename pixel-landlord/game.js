// Pixel Landlord: Rent Day Rush. Stage 1: pixel building, tenants on the sidewalk,
// drag them into rooms, collect rent coins, unlock the third room.
import { PARAMS, readConfig } from "./src/config.js";
import { DEFAULT_STRINGS, LANGS, deviceLanguage, makeT } from "./src/i18n.js";
import {
  startingRooms, makeRng, roomRent, roomUnlockCost, matchRoom, makeTenant, firstTenant, arrivalStep,
  roomCoinStep, collectCoin, moveIn, unlockRoom
} from "./src/logic.js";
import {
  PALETTE as C, ROOM_W, ROOM_H, TENANT_W, TENANT_H, makeCanvas, buildSprites,
  drawDigits, digitsWidth, drawLogoText, logoWidth
} from "./src/sprites.js";

// World buffer is 240x427 pixels, scaled x3 onto the 720x1280 canvas.
const W = 240;
const H = 427;
const SCALE = 3;
const CW = 720;
const CH = 1280;

// Layout (buffer pixels).
const SIDEWALK_Y = 330;
const QUEUE_FEET_Y = 348;
const QUEUE_X = [60, 120, 180];
const ROOM_Y = 282;
const ROOM_X = [8, 84, 160];
const FLOOR_H = 48;
const HUD_H = 28;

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
  let sprites = null;
  let logo = null;

  const sky = { clouds: [{ x: 20, y: 60, w: 34 }, { x: 140, y: 100, w: 26 }, { x: 200, y: 40, w: 20 }] };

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
  const sfx = {
    pick: () => blip(520, 0.06),
    drop: () => { blip(660, 0.07); setTimeout(() => blip(880, 0.09), 70); },
    perfect: () => { blip(660, 0.06); setTimeout(() => blip(880, 0.06), 60); setTimeout(() => blip(1175, 0.12), 120); },
    no: () => blip(160, 0.16, "sawtooth", 0.04),
    coin: () => { blip(988, 0.05, "square", 0.04); setTimeout(() => blip(1319, 0.09, "square", 0.04), 50); },
    pop: () => blip(740, 0.04, "triangle", 0.05),
    unlock: () => { blip(523, 0.08); setTimeout(() => blip(659, 0.08), 80); setTimeout(() => blip(784, 0.14), 160); }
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

  function roomRect(i) {
    return { x: ROOM_X[i % 3], y: ROOM_Y - Math.floor(i / 3) * FLOOR_H, w: ROOM_W, h: ROOM_H };
  }

  function inRect(px, py, r, pad = 0) {
    return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
  }

  function coinPos(i) {
    const r = roomRect(i);
    return { x: r.x + 40, y: r.y + 12 + Math.round(Math.sin(state.time * 4 + i) * 1.5) };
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

  // ---- actions ----
  function tryMoveIn(tenant, roomIndex) {
    const room = state.rooms[roomIndex];
    const result = moveIn(tenant, room, cfg);
    if (result === "green" || result === "yellow") {
      room.tenant.rx = 30;
      room.tenant.dir = 1;
      room.tenant.walkT = 0;
      room.tenant.pause = 0.6;
      room.tenant.happy = 1.2;
      state.queue = state.queue.filter((q) => q !== tenant);
      relayoutQueue();
      state.coins += cfg.welcomeCoins;
      const r = roomRect(roomIndex);
      addPuff(r.x + 36, r.y + 30, result === "green" ? C.green : C.yellow);
      if (cfg.welcomeCoins > 0) addFloat(r.x + 36, r.y + 8, "+" + cfg.welcomeCoins, C.gold);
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
    const pos = coinPos(roomIndex);
    const value = collectCoin(room);
    state.coins += value;
    state.coinShake = 0.25;
    addFloat(pos.x, pos.y - 4, "+" + value, C.gold);
    addPuff(pos.x, pos.y, C.gold);
    sfx.coin();
    haptic("tap");
    if (state.ftue === "coin") {
      state.ftue = "done";
      toast(t("tipDrag"));
    }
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
      addPuff(r.x + 36, r.y + 22, C.cream);
      addPuff(r.x + 20, r.y + 30, C.wood);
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

  function startGame() {
    if (state.screen !== "menu") return;
    state.screen = "play";
    state.arrival.timer = 0;
    addTenantToQueue({ ...firstTenant() }, 130);
    toast(t("tipDrag"));
    sfx.unlock();
    haptic("tap");
  }

  // ---- input ----
  const PLAY_BTN = { x: 180, y: 1050, w: 360, h: 120 };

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
      if (Math.abs(tenant.x - QUEUE_X[tenant.slot]) > 6) continue; // still walking in
      if (bx >= tenant.x - 16 && bx <= tenant.x + 16 && by >= QUEUE_FEET_Y - 36 && by <= QUEUE_FEET_Y + 6) return tenant;
    }
    return null;
  }

  function roomAt(bx, by, pad = 0) {
    for (let i = 0; i < state.rooms.length; i++) if (inRect(bx, by, roomRect(i), pad)) return i;
    return -1;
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
    const bx = p.x / SCALE;
    const by = p.y / SCALE;
    // coins first: they are small and time-limited
    for (let i = 0; i < state.rooms.length; i++) {
      if (!state.rooms[i].coin) continue;
      const pos = coinPos(i);
      if (Math.abs(bx - pos.x) <= 16 && Math.abs(by - pos.y) <= 16) {
        tryCollect(i);
        return;
      }
    }
    const tenant = queueTenantAt(bx, by);
    if (tenant) {
      const lift = event.pointerType === "touch" ? 14 : 4;
      state.drag = { tenant, x: bx, y: by, lift, pointerId: event.pointerId };
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ok */ }
      sfx.pick();
      haptic("tap");
      return;
    }
    const roomIndex = roomAt(bx, by);
    if (roomIndex >= 0 && !state.rooms[roomIndex].open) tryUnlock(roomIndex);
  }

  function onPointerMove(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const p = toCanvas(event);
    state.drag.x = p.x / SCALE;
    state.drag.y = p.y / SCALE;
    state.hoverRoom = roomAt(state.drag.x, state.drag.y - state.drag.lift, 4);
  }

  function endDrag(event, cancelled) {
    if (!state.drag || (event && event.pointerId !== state.drag.pointerId)) return;
    const drag = state.drag;
    state.drag = null;
    const roomIndex = cancelled ? -1 : roomAt(drag.x, drag.y - drag.lift, 4);
    state.hoverRoom = -1;
    if (roomIndex >= 0) {
      const room = state.rooms[roomIndex];
      if (!room.open) toast(t("needCoins", { n: roomUnlockCost(room, cfg) }), C.red);
      else tryMoveIn(drag.tenant, roomIndex);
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
    const n = ["1", "2", "3", "4", "5", "6"].indexOf(event.key);
    if (n >= 0) {
      const room = state.rooms[n];
      if (!room.open) { tryUnlock(n); return; }
      const ready = state.queue.find((q) => Math.abs(q.x - QUEUE_X[q.slot]) <= 6);
      if (ready) tryMoveIn(ready, n);
      return;
    }
    if (event.key === "c" || event.key === "C") {
      for (let i = 0; i < state.rooms.length; i++) tryCollect(i);
    }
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
  function update(dt) {
    state.time += dt;
    configTimer += dt;
    if (configTimer > 1) {
      configTimer = 0;
      cfg = readConfig(window.gameConfig);
      t = makeT(strings(), lang);
    }
    for (const cloud of sky.clouds) {
      cloud.x += dt * 3;
      if (cloud.x > W + 10) cloud.x = -cloud.w - 10;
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
      const target = QUEUE_X[tenant.slot];
      if (state.drag && state.drag.tenant === tenant) continue;
      const diff = target - tenant.x;
      if (Math.abs(diff) > 0.5) {
        tenant.x += Math.sign(diff) * Math.min(Math.abs(diff), 72 * dt);
        tenant.walk += dt;
      } else {
        tenant.x = target;
      }
    }

    state.rooms.forEach((room, i) => {
      const event = roomCoinStep(room, dt, cfg);
      if (event && event.kind === "pop") {
        const pos = coinPos(i);
        addPuff(pos.x, pos.y, C.gold);
        sfx.pop();
      } else if (event && event.kind === "auto") {
        state.coins += event.value;
        if (event.value > 0) addFloat(coinPos(i).x, coinPos(i).y, "+" + event.value, C.creamDark);
      }
      const tenant = room.tenant;
      if (!tenant) return;
      tenant.happy = Math.max(0, (tenant.happy || 0) - dt);
      if (tenant.pause > 0) {
        tenant.pause -= dt;
        return;
      }
      tenant.rx += tenant.dir * 12 * dt;
      tenant.walkT += dt;
      if (tenant.rx < 8 || tenant.rx > ROOM_W - 8) {
        tenant.rx = Math.max(8, Math.min(ROOM_W - 8, tenant.rx));
        tenant.dir *= -1;
        tenant.pause = 1 + rng() * 2;
      } else if (rng() < dt * 0.25) {
        tenant.pause = 0.8 + rng() * 1.5;
        if (rng() < 0.5) tenant.dir *= -1;
      }
    });
  }

  // ---- draw world ----
  function drawSky(g) {
    const bands = [C.skyLight, "#b5ddee", C.sky, "#a6d3e8"];
    for (let y = 0; y < SIDEWALK_Y; y++) {
      const band = Math.min(3, Math.floor(y / 80));
      g.fillStyle = [C.sky, "#9fd3ea", C.skyLight, "#e3f0ee"][band] || bands[0];
      g.fillRect(0, y, W, 1);
      // dither between bands
      if (y % 80 > 72) {
        g.fillStyle = [C.sky, "#9fd3ea", C.skyLight, "#e3f0ee"][Math.min(3, band + 1)];
        for (let x = (y % 2) * 2; x < W; x += 4) g.fillRect(x, y, 1, 1);
      }
    }
    // sun
    g.fillStyle = "#fff3c4"; g.fillRect(186, 48, 16, 16); g.fillRect(184, 51, 20, 10); g.fillRect(189, 46, 10, 20);
    // clouds
    for (const cloud of sky.clouds) {
      const x = Math.round(cloud.x);
      g.fillStyle = C.white;
      g.fillRect(x, cloud.y, cloud.w, 6);
      g.fillRect(x + 4, cloud.y - 4, cloud.w * 0.5, 5);
      g.fillRect(x + cloud.w * 0.45, cloud.y - 7, cloud.w * 0.35, 8);
      g.fillStyle = "#dfeef3";
      g.fillRect(x, cloud.y + 5, cloud.w, 1);
    }
    // distant city
    const skyline = [[0, 230, 26], [24, 250, 20], [42, 214, 24], [64, 240, 18], [80, 226, 30], [108, 256, 16], [122, 206, 22], [142, 236, 26], [166, 220, 20], [184, 246, 24], [206, 212, 22], [226, 238, 20]];
    for (const [x, y, w] of skyline) {
      g.fillStyle = "#9db9cc"; g.fillRect(x, y, w, SIDEWALK_Y - y);
      g.fillStyle = "#b6cedc";
      for (let wy = y + 6; wy < 290; wy += 8) for (let wx = x + 3; wx < x + w - 3; wx += 6) g.fillRect(wx, wy, 2, 3);
    }
    // trees behind the building
    g.fillStyle = C.grassDark;
    for (let x = 0; x < W; x += 14) g.fillRect(x, 300 - ((x * 7) % 9), 12, 30);
  }

  function drawBrickWall(g, x, y, w, h) {
    g.fillStyle = C.brick; g.fillRect(x, y, w, h);
    g.fillStyle = C.brickDark;
    for (let yy = y + 3; yy < y + h; yy += 4) g.fillRect(x, yy, w, 1);
    for (let yy = y; yy < y + h; yy += 4) {
      const offset = ((yy - y) / 4) % 2 ? 0 : 4;
      for (let xx = x + offset; xx < x + w; xx += 8) g.fillRect(xx, yy, 1, 3);
    }
  }

  function drawBuilding(g) {
    const floors = Math.ceil(state.rooms.length / 3);
    const top = ROOM_Y - (floors - 1) * FLOOR_H - 4; // top wall of the highest floor
    // scaffolding hints at the next floor
    const sy = top - 52;
    g.fillStyle = C.wood;
    for (const x of [10, 84, 156, 228]) g.fillRect(x, sy, 2, 36);
    g.fillRect(10, sy + 4, 220, 2); g.fillRect(10, sy + 20, 220, 2);
    g.fillStyle = C.woodDark;
    for (let x = 12; x < 226; x += 24) g.fillRect(x, sy + 6, 1, 14);
    // roof
    g.fillStyle = C.plum; g.fillRect(2, top - 16, 236, 4);
    g.fillStyle = C.brickDark; g.fillRect(4, top - 12, 232, 12);
    g.fillStyle = C.ink; g.fillRect(2, top - 16, 236, 1);
    // roof sign (pixel logo)
    if (logo) {
      g.fillStyle = C.ink; g.fillRect(70, top - 30, 100, 14);
      g.fillStyle = C.cream; g.fillRect(71, top - 29, 98, 12);
      g.drawImage(logo.small, 120 - (logo.small.width >> 1), top - 27);
      g.fillStyle = C.ink; g.fillRect(84, top - 16, 2, 4); g.fillRect(154, top - 16, 2, 4);
    }
    // walls: a slab above every floor, pillars between rooms
    for (let f = 0; f < floors; f++) {
      const ry = ROOM_Y - f * FLOOR_H;
      drawBrickWall(g, 4, ry - 4, 232, 4);
      for (const x of [4, 80, 156, 232]) drawBrickWall(g, x, ry, 4, ROOM_H);
    }
    g.fillStyle = C.stone; g.fillRect(2, 326, 236, 4);
    g.fillStyle = C.creamDark; g.fillRect(2, 326, 236, 1);
  }

  function drawRooms(g) {
    state.rooms.forEach((room, i) => {
      const r = roomRect(i);
      g.drawImage(room.open ? sprites.rooms[room.tags[0]] : sprites.rooms.locked, r.x, r.y);
      if (!room.open) {
        // padlock + price
        const cx = r.x + 36;
        g.fillStyle = C.ink; g.fillRect(cx - 6, r.y + 15, 12, 11); g.fillRect(cx - 4, r.y + 10, 8, 2); g.fillRect(cx - 4, r.y + 10, 2, 6); g.fillRect(cx + 2, r.y + 10, 2, 6);
        g.fillStyle = C.yellow; g.fillRect(cx - 5, r.y + 16, 10, 9);
        g.fillStyle = C.ink; g.fillRect(cx - 1, r.y + 19, 2, 3);
        const label = String(roomUnlockCost(room, cfg));
        const lw = digitsWidth(label) + 12;
        g.fillStyle = C.ink; g.fillRect(cx - (lw >> 1) - 1, r.y + 28, lw + 2, 9);
        g.fillStyle = C.cream; g.fillRect(cx - (lw >> 1), r.y + 29, lw, 7);
        g.drawImage(sprites.coins[0], cx - (lw >> 1) + 1, r.y + 28);
        drawDigits(g, label, cx - (lw >> 1) + 11, r.y + 30, C.ink);
        return;
      }
      // rent plate: wish tag + rent
      const rent = String(roomRent(room, cfg));
      const pw = digitsWidth(rent) + 13;
      g.fillStyle = C.ink; g.fillRect(r.x + 2, r.y + 3, pw + 2, 10);
      g.fillStyle = C.cream; g.fillRect(r.x + 3, r.y + 4, pw, 8);
      g.drawImage(sprites.wishes[room.tags[0]], r.x + 4, r.y + 4);
      drawDigits(g, rent, r.x + 13, r.y + 6, C.woodDark);
      // tenant
      const tenant = room.tenant;
      if (tenant) {
        const frames = sprites.tenants[tenant.type][tenant.look];
        const happy = tenant.happy > 0;
        const frame = happy ? 2 : tenant.pause > 0 ? 0 : Math.floor(tenant.walkT * 6) % 2;
        const fx = Math.round(r.x + tenant.rx - TENANT_W / 2);
        const fy = r.y + 39 - TENANT_H + (happy ? -Math.abs(Math.round(Math.sin(state.time * 12) * 2)) : 0);
        if (tenant.dir < 0) {
          g.save(); g.translate(fx + TENANT_W, fy); g.scale(-1, 1); g.drawImage(frames[frame], 0, 0); g.restore();
        } else {
          g.drawImage(frames[frame], fx, fy);
        }
        // mood hearts
        for (let h = 0; h < 5; h++) {
          g.fillStyle = h < tenant.mood ? C.red : C.plum;
          const hx = r.x + ROOM_W - 31 + h * 6;
          g.fillRect(hx, r.y + 4, 2, 1); g.fillRect(hx + 3, r.y + 4, 2, 1); g.fillRect(hx, r.y + 5, 5, 2); g.fillRect(hx + 1, r.y + 7, 3, 1); g.fillRect(hx + 2, r.y + 8, 1, 1);
        }
      }
      // highlight while dragging
      if (state.drag && state.hoverRoom === i) {
        const match = matchRoom(state.drag.tenant, room, cfg);
        const color = match === "green" ? C.green : match === "yellow" ? C.yellow : match === "red" ? C.red : null;
        if (color) {
          const blink = Math.floor(state.time * 8) % 2 ? 0 : 1;
          g.fillStyle = color;
          g.fillRect(r.x, r.y, r.w, 2 + blink); g.fillRect(r.x, r.y + r.h - 2 - blink, r.w, 2 + blink);
          g.fillRect(r.x, r.y, 2 + blink, r.h); g.fillRect(r.x + r.w - 2 - blink, r.y, 2 + blink, r.h);
        }
      }
    });
    // coins on top
    state.rooms.forEach((room, i) => {
      if (!room.coin) return;
      const pos = coinPos(i);
      const fading = room.coin.age > cfg.autoCollectAfter - 3;
      if (fading && Math.floor(state.time * 10) % 2) return;
      g.fillStyle = "rgba(43,29,46,0.35)"; g.fillRect(pos.x - 4, pos.y + 6, 9, 2);
      g.drawImage(sprites.coins[Math.floor(state.time * 8) % 4], pos.x - 4, pos.y - 4);
    });
  }

  function drawStreet(g) {
    g.fillStyle = C.stone; g.fillRect(0, SIDEWALK_Y, W, 22);
    g.fillStyle = C.creamDark;
    for (let x = 0; x < W; x += 16) g.fillRect(x, SIDEWALK_Y, 1, 22);
    g.fillRect(0, SIDEWALK_Y + 21, W, 1);
    g.fillStyle = C.ink; g.fillRect(0, SIDEWALK_Y + 22, W, 2);
    g.fillStyle = C.road; g.fillRect(0, 354, W, 30);
    g.fillStyle = C.roadLight;
    for (let x = ((state.time * 0) | 0); x < W; x += 24) g.fillRect(x + 4, 368, 12, 2);
    g.fillStyle = C.grass; g.fillRect(0, 384, W, H - 384);
    g.fillStyle = C.grassDark;
    for (let x = 3; x < W; x += 11) g.fillRect(x, 388 + ((x * 5) % 7), 2, 2);
    // door of the building, centred on the sidewalk side
    g.fillStyle = C.woodDark; g.fillRect(114, 318, 12, 8);
  }

  function drawTenantSprite(g, tenant, feetX, feetY, frame) {
    const img = sprites.tenants[tenant.type][tenant.look][frame];
    g.fillStyle = "rgba(43,29,46,0.3)"; g.fillRect(Math.round(feetX) - 5, feetY - 1, 10, 2);
    g.drawImage(img, Math.round(feetX - TENANT_W / 2), feetY - TENANT_H);
  }

  function drawBubble(g, tenant, x, headY) {
    const budget = String(tenant.budget);
    const bw = 9 + digitsWidth(budget) + 13;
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
      const walking = Math.abs(tenant.x - QUEUE_X[tenant.slot]) > 0.5;
      const frame = walking ? Math.floor(tenant.walk * 6) % 2 : 0;
      const bob = walking ? 0 : Math.round(Math.sin(state.time * 3 + tenant.id) * 0.6);
      drawTenantSprite(g, tenant, tenant.x, QUEUE_FEET_Y + bob, frame);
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
    if (state.drag) return;
    let from = null;
    let to = null;
    if (state.ftue === "drag") {
      const tenant = state.queue.find((q) => q.id === 0 && Math.abs(q.x - QUEUE_X[q.slot]) <= 0.5);
      if (!tenant) return;
      from = { x: tenant.x, y: QUEUE_FEET_Y - 8 };
      to = { x: ROOM_X[0] + 36, y: ROOM_Y + 26 };
    } else if (state.ftue === "coin") {
      const i = state.rooms.findIndex((room) => room.coin);
      if (i < 0) return;
      const pos = coinPos(i);
      from = { x: pos.x, y: pos.y + 14 };
      to = from;
    } else {
      return;
    }
    const k = (state.time % 1.6) / 1.6;
    const ease = k < 0.8 ? k / 0.8 : 1;
    const hx = Math.round(from.x + (to.x - from.x) * ease);
    const hy = Math.round(from.y + (to.y - from.y) * ease + (from === to ? Math.sin(state.time * 8) * 2 : 0));
    // a small pointing hand
    g.fillStyle = C.ink; g.fillRect(hx - 1, hy - 1, 4, 11); g.fillRect(hx - 1, hy + 4, 10, 8);
    g.fillStyle = C.white; g.fillRect(hx, hy, 2, 9); g.fillRect(hx, hy + 5, 8, 6);
    g.fillStyle = C.creamDark; g.fillRect(hx + 3, hy + 5, 1, 3); g.fillRect(hx + 5, hy + 5, 1, 3);
  }

  function drawHud(g) {
    g.fillStyle = C.ink; g.fillRect(4, 4, 70, 18);
    g.fillStyle = C.cream; g.fillRect(5, 5, 68, 16);
    g.fillStyle = C.creamDark; g.fillRect(5, 19, 68, 2);
    const shake = state.coinShake > 0 ? Math.round(Math.sin(state.time * 60)) : 0;
    g.drawImage(sprites.coins[Math.floor(state.time * 4) % 4], 8, 8 + shake);
    drawDigits(g, String(state.coins), 21, 9, C.woodDark, 2);
  }

  function drawWorld() {
    const g = wctx;
    g.clearRect(0, 0, W, H);
    drawSky(g);
    drawBuilding(g);
    drawStreet(g);
    if (!sprites) return;
    drawRooms(g);
    if (state.screen === "play") {
      drawQueue(g);
      drawFtueHand(g);
      drawFx(g);
      drawHud(g);
    } else {
      drawFx(g);
    }
  }

  // ---- draw UI (full resolution text) ----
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

  function drawUi() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = lang === "ar" ? "rtl" : "ltr";
    if (state.screen === "menu") {
      ctx.fillStyle = "rgba(43,29,46,0.25)";
      ctx.fillRect(0, 0, CW, CH);
      if (logo) {
        const big = logo.big;
        const k = 9;
        ctx.drawImage(big, (CW - big.width * k) / 2, 190, big.width * k, big.height * k);
        ctx.drawImage(logo.sub, (CW - logo.sub.width * 5) / 2, 190 + big.height * k + 28, logo.sub.width * 5, logo.sub.height * 5);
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
    if (state.toast) {
      ctx.font = uiFont(32);
      const lines = wrapText(state.toast.text, 560);
      const w = Math.min(640, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 64);
      const h = 36 + lines.length * 40;
      const y = 120;
      ctx.globalAlpha = Math.min(1, state.toast.life * 3);
      pixelPanel((CW - w) / 2, y, w, h, C.cream);
      ctx.fillStyle = state.toast.color;
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, y + 38 + i * 40));
      ctx.globalAlpha = 1;
    }
    // FTUE tip on the grass
    let tip = null;
    if (state.ftue === "drag") tip = t("tipDrag");
    else if (state.ftue === "coin" && state.rooms.some((room) => room.coin)) tip = t("tipCoins");
    if (tip) {
      ctx.font = uiFont(30, "700");
      const lines = wrapText(tip, 600);
      const h = 28 + lines.length * 38;
      pixelPanel(40, 1172, 640, h, C.white);
      ctx.fillStyle = C.ink;
      lines.forEach((line, i) => ctx.fillText(line, CW / 2, 1172 + 33 + i * 38));
    }
  }

  function drawLoading() {
    ctx.fillStyle = C.plum;
    ctx.fillRect(0, 0, CW, CH);
    const bw = 420;
    const x = (CW - bw) / 2;
    const y = 640;
    ctx.fillStyle = C.ink; ctx.fillRect(x - 6, y - 6, bw + 12, 48);
    ctx.fillStyle = C.woodDark; ctx.fillRect(x, y, bw, 36);
    ctx.fillStyle = C.gold; ctx.fillRect(x, y, Math.round(bw * state.loadProgress / 12) * 12, 36);
    ctx.fillStyle = C.cream;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = uiFont(34);
    ctx.fillText(t("loading") + ".".repeat(1 + (Math.floor(state.time * 3) % 3)), CW / 2, y - 50);
    // a little building icon that fills up while loading
    const floors = Math.ceil(state.loadProgress * 4);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < floors ? C.brick : C.brickDark;
      ctx.fillRect(CW / 2 - 60, 540 - i * 30, 120, 26);
      ctx.fillStyle = i < floors ? C.yellow : C.plum;
      ctx.fillRect(CW / 2 - 44, 548 - i * 30, 16, 10); ctx.fillRect(CW / 2 + 28, 548 - i * 30, 16, 10);
    }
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
    setTimeout(() => { if (!destroyed) state.screen = "menu"; }, 250);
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
    const small = makeCanvas(logoWidth("PIXEL LANDLORD") + 2, 9);
    drawLogoText(small.ctx, "PIXEL LANDLORD", 0, 0, C.brick, C.creamDark);
    const subCanvas = makeCanvas(logoWidth(sub) + 2, 9);
    drawLogoText(subCanvas.ctx, sub, 0, 0, C.cream, C.ink);
    return { big: big.canvas, small: small.canvas, sub: subCanvas.canvas };
  }

  function seedEditScene() {
    state.rooms[0].tenant = { ...firstTenant(), mood: 4, rx: 24, dir: 1, walkT: 0, pause: 0, happy: 0 };
    state.rooms[1].coin = { value: 3, age: 0 };
    state.rooms[1].tenant = { id: 9, type: "chef", budget: 14, wish: "green", look: 1, mood: 4, rx: 44, dir: -1, walkT: 0, pause: 0, happy: 0 };
    state.queue = [makeTenant(rng, 1), makeTenant(rng, 2)];
    state.queue.forEach((q, i) => { q.slot = i; q.x = QUEUE_X[i]; q.walk = 0; });
    state.coins = 12;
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
    moveIn: (roomIndex) => { const q = state.queue[0]; return q ? tryMoveIn(q, roomIndex) : false; },
    collect: tryCollect,
    unlock: tryUnlock,
    step: (seconds) => { for (let s = 0; s < seconds; s += 0.1) update(0.1); }
  };

  return { destroy };
}

window.run = run;
