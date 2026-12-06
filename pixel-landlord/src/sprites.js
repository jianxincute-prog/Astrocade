// Pixel art drawn in code: one 32-colour palette, tenants (12x16), rooms (72x44), coins, wish icons,
// a 3x5 digit font and a 5x7 logo font. Everything is cached to small canvases while loading.

export const PALETTE = {
  ink: "#2b1d2e", plum: "#4a3448", brick: "#b5533c", brickDark: "#8a3a2e", brickLight: "#d98a5f",
  wood: "#9c6a43", woodDark: "#6b4430", cream: "#f5e6c8", creamDark: "#d8bf98", peach: "#f4b98a",
  mint: "#a8d5a2", sky: "#8ecae6", skyLight: "#c9e7f2", dusk: "#f7c59f", grass: "#6fae5a",
  grassDark: "#477f42", road: "#5c5568", roadLight: "#857c92", stone: "#cbb9a8", skin1: "#f6cda6",
  skin2: "#d69d72", skin3: "#8f5f3f", hair1: "#3a2722", hair2: "#c4733b", hair3: "#e9d27c",
  red: "#e0473f", blue: "#4b7fd1", green: "#4fae64", yellow: "#f4c84a", purple: "#8f6bc1",
  white: "#fbf7ef", gold: "#f5b72f"
};
const P = PALETTE;

export const ROOM_W = 72;
export const ROOM_H = 44;
export const TENANT_W = 12;
export const TENANT_H = 16;

export function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function pen(ctx) {
  return (x, y, color, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
}

// ---- tenants ----
const SKINS = [P.skin1, P.skin2, P.skin3];
const LOOKS = {
  student: { hair: [P.hair1, P.hair2, P.hair1], shirt: P.blue, pants: P.road },
  chef: { hair: [P.hair1, P.hair3, P.hair2], shirt: P.white, pants: P.ink },
  musician: { hair: [P.hair2, P.purple, P.hair1], shirt: P.purple, pants: P.road },
  bookworm: { hair: [P.hair3, P.hair1, P.hair2], shirt: P.green, pants: P.woodDark },
  nurse: { hair: [P.hair1, P.hair2, P.hair3], shirt: P.mint, pants: P.white },
  gamer: { hair: [P.hair2, P.hair1, P.hair3], shirt: P.red, pants: P.road }
};

// frame 0/1: walking legs; frame 2: happy (arms up).
function drawTenant(ctx, type, look, frame) {
  const px = pen(ctx);
  const style = LOOKS[type] || LOOKS.student;
  const skin = SKINS[look % 3];
  const hair = style.hair[look % 3];
  const k = P.ink;
  // head
  px(3, 0, k, 6); px(2, 1, k); px(3, 1, hair, 6); px(9, 1, k);
  px(1, 2, k); px(2, 2, hair, 8); px(10, 2, k);
  px(1, 3, k); px(2, 3, hair); px(3, 3, skin, 6); px(9, 3, hair); px(10, 3, k);
  px(1, 4, k); px(2, 4, skin, 8); px(10, 4, k); px(4, 4, k); px(7, 4, k);
  px(1, 5, k); px(2, 5, skin, 8); px(10, 5, k); px(3, 5, P.dusk); px(8, 5, P.dusk);
  px(2, 6, k); px(3, 6, skin, 6); px(9, 6, k); px(5, 6, P.plum, 2);
  px(3, 7, k, 6);
  // body
  px(3, 8, k); px(4, 8, style.shirt, 4); px(8, 8, k);
  px(2, 9, k); px(3, 9, style.shirt, 6); px(9, 9, k);
  if (frame === 2) {
    px(1, 7, skin); px(10, 7, skin); px(1, 8, skin); px(10, 8, skin);
    px(2, 10, k); px(3, 10, style.shirt, 6); px(9, 10, k);
  } else {
    px(1, 10, k); px(2, 10, skin); px(3, 10, style.shirt, 6); px(9, 10, skin); px(10, 10, k);
  }
  px(3, 11, k); px(4, 11, style.shirt, 4); px(8, 11, k);
  px(3, 12, k); px(4, 12, style.pants, 4); px(8, 12, k);
  if (frame === 1) {
    px(3, 13, style.pants); px(8, 13, style.pants); px(3, 14, style.pants); px(8, 14, style.pants);
    px(2, 15, k, 2); px(8, 15, k, 2);
  } else {
    px(4, 13, style.pants); px(7, 13, style.pants); px(4, 14, style.pants); px(7, 14, style.pants);
    px(3, 15, k, 2); px(7, 15, k, 2);
  }
  // accessories
  if (type === "chef") { px(3, 0, P.white, 6); px(2, 1, P.white, 8); px(2, 2, P.cream, 8); }
  if (type === "musician") { px(2, 1, P.red, 8); px(1, 3, P.red); px(1, 4, P.red); px(10, 3, P.red); px(10, 4, P.red); }
  if (type === "bookworm") { px(3, 4, k, 6); px(4, 4, P.skyLight); px(7, 4, P.skyLight); }
  if (type === "nurse") { px(3, 0, P.white, 6); px(2, 1, P.white, 8); px(5, 1, P.red, 2); }
  if (type === "gamer") { px(2, 1, P.blue, 8); px(2, 2, P.blue, 8); px(7, 3, P.blue, 4); }
  if (type === "student") { px(10, 8, P.yellow, 2, 4); px(10, 8, k); }
}

// ---- rooms ----
function drawRoom(ctx, tag) {
  const px = pen(ctx);
  const wall = tag === "cozy" ? P.peach : tag === "green" ? P.mint : P.skyLight;
  px(0, 0, wall, ROOM_W, ROOM_H);
  if (tag === "cozy") for (let x = 3; x < ROOM_W; x += 6) px(x, 0, P.dusk, 2, 39);
  if (tag === "green") for (let y = 3; y < 38; y += 6) for (let x = (y / 6) % 2 ? 2 : 5; x < ROOM_W; x += 6) px(x, y, P.grass);
  if (tag === "quiet") { px(0, 26, P.sky, ROOM_W, 2); px(0, 0, P.sky, ROOM_W, 1); }
  px(0, 0, P.plum, ROOM_W, 2); // ceiling shadow
  // window
  px(8, 8, P.ink, 18, 15); px(9, 9, P.sky, 16, 13); px(9, 9, P.skyLight, 6, 4);
  px(16, 9, P.cream, 2, 13); px(9, 15, P.cream, 16, 1); px(7, 22, P.creamDark, 20, 2);
  if (tag === "quiet") { px(6, 7, P.blue, 4, 16); px(24, 7, P.blue, 4, 16); px(6, 6, P.woodDark, 22, 1); }
  // floor
  px(0, 38, P.creamDark, ROOM_W, 1);
  px(0, 39, P.wood, ROOM_W, 5);
  for (let x = 5; x < ROOM_W; x += 12) px(x, 40, P.woodDark, 1, 4);
  // built-in feature
  if (tag === "cozy") {
    px(26, 37, P.red, 22, 2); px(27, 37, P.brickLight, 2, 1); px(44, 37, P.brickLight, 2, 1);
    px(60, 14, P.ink, 9, 1); px(60, 15, P.yellow, 9, 5); px(61, 15, P.white, 2, 2); px(64, 20, P.woodDark, 1, 18); px(61, 37, P.woodDark, 7, 1);
  }
  if (tag === "green") {
    px(57, 31, P.ink, 10, 1); px(58, 32, P.brick, 8, 6); px(58, 32, P.brickLight, 8, 1);
    px(59, 20, P.green, 6, 11); px(57, 23, P.green, 3, 5); px(64, 22, P.green, 4, 6); px(61, 18, P.green, 2, 3);
    px(60, 24, P.grassDark, 1, 6); px(63, 21, P.grassDark, 1, 9);
  }
  if (tag === "quiet") {
    px(48, 12, P.woodDark, 16, 26); px(49, 13, P.wood, 14, 24);
    for (let row = 0; row < 3; row++) {
      const y = 14 + row * 8;
      px(49, y + 6, P.woodDark, 14, 1);
      const colors = [P.red, P.blue, P.yellow, P.green, P.purple, P.cream];
      for (let i = 0; i < 6; i++) px(50 + i * 2, y + (i % 2), colors[(i + row) % colors.length], 2, 6 - (i % 2));
    }
  }
}

function drawLockedRoom(ctx) {
  const px = pen(ctx);
  px(0, 0, P.plum, ROOM_W, ROOM_H);
  px(0, 39, P.woodDark, ROOM_W, 5);
  for (let i = 0; i < 3; i++) {
    const y = 8 + i * 11;
    px(4, y, P.wood, ROOM_W - 8, 5);
    px(4, y, P.brickLight, ROOM_W - 8, 1);
    px(4, y + 4, P.woodDark, ROOM_W - 8, 1);
    px(8, y + 2, P.ink); px(ROOM_W - 9, y + 2, P.ink);
  }
}

// ---- small things ----
function drawCoin(ctx, frame) {
  const px = pen(ctx);
  const widths = [7, 5, 3, 5];
  const w = widths[frame];
  const x0 = (9 - w) / 2 | 0;
  px(x0, 0, P.ink, w, 1); px(x0, 8, P.ink, w, 1);
  px(x0 - 1, 1, P.ink, 1, 7); px(x0 + w, 1, P.ink, 1, 7);
  px(x0, 1, P.gold, w, 7);
  if (w > 3) { px(x0 + 1, 2, P.white, 1, 2); px(x0, 6, P.wood, w, 1); px(x0 + (w >> 1), 3, P.yellow, 1, 3); }
}

function drawWish(ctx, wish) {
  const px = pen(ctx);
  if (wish === "cozy") { px(1, 0, P.brick, 5, 3); px(0, 2, P.brickDark, 1, 4); px(6, 2, P.brickDark, 1, 4); px(1, 3, P.brickLight, 5, 2); px(1, 5, P.brickDark, 5, 1); px(1, 6, P.woodDark); px(5, 6, P.woodDark); }
  if (wish === "green") { px(3, 0, P.green, 3, 1); px(2, 1, P.green, 4, 2); px(1, 3, P.green, 4, 2); px(1, 5, P.grassDark, 2, 1); px(0, 6, P.grassDark); px(3, 2, P.grassDark, 1, 2); }
  if (wish === "quiet") { px(2, 0, P.yellow, 3, 1); px(1, 1, P.yellow, 2, 5); px(2, 6, P.yellow, 3, 1); px(5, 5, P.yellow); px(5, 1, P.yellow); }
  if (wish === "music") { px(2, 0, P.purple, 4, 1); px(5, 0, P.purple, 1, 5); px(2, 0, P.purple, 1, 6); px(0, 5, P.purple, 3, 2); px(4, 4, P.purple, 2, 2); }
  if (wish === "kitchen") { px(0, 2, P.roadLight, 7, 1); px(1, 3, P.roadLight, 5, 3); px(1, 6, P.road, 5, 1); px(3, 0, P.road, 1, 2); px(0, 3, P.road); px(6, 3, P.road); }
  if (wish === "pet") { px(2, 3, P.woodDark, 3, 3); px(1, 6, P.woodDark, 1, 1); px(0, 1, P.woodDark, 2, 2); px(5, 1, P.woodDark, 2, 2); px(2, 0, P.woodDark, 1, 2); px(4, 0, P.woodDark, 1, 2); }
}

const DIGITS = {
  "0": ["###", "#.#", "#.#", "#.#", "###"], "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"], "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"], "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"], "7": ["###", "..#", ".#.", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"], "9": ["###", "#.#", "###", "..#", "###"],
  "+": ["...", ".#.", "###", ".#.", "..."]
};

// Draws digits (and "+") at 3x5 per glyph, 1 pixel apart. Returns the width drawn.
export function drawDigits(ctx, text, x, y, color, scale = 1) {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of String(text)) {
    const glyph = DIGITS[ch];
    if (glyph) {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (glyph[r][c] === "#") ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
    }
    cx += 4 * scale;
  }
  return cx - x - scale;
}

export function digitsWidth(text, scale = 1) {
  return String(text).length * 4 * scale - scale;
}

const LETTERS = {
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."], I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"], E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"], A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"], D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."], Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"]
};

// Logo text in the 5x7 font with a 1-pixel drop shadow. Only the letters above are supported.
export function drawLogoText(ctx, text, x, y, color, shadow) {
  let cx = x;
  for (const ch of text) {
    const glyph = LETTERS[ch];
    if (glyph) {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (glyph[r][c] === "#") {
        ctx.fillStyle = shadow; ctx.fillRect(cx + c + 1, y + r + 1, 1, 1);
        ctx.fillStyle = color; ctx.fillRect(cx + c, y + r, 1, 1);
      }
    }
    cx += ch === " " ? 4 : 6;
  }
  return cx - x;
}

export function logoWidth(text) {
  let w = 0;
  for (const ch of text) w += ch === " " ? 4 : 6;
  return w - 1;
}

// ---- the whole set, built in steps so the loading bar is real ----
export async function buildSprites(onProgress) {
  const sprites = { tenants: {}, rooms: {}, coins: [], wishes: {} };
  const steps = [];
  for (const type of Object.keys(LOOKS)) {
    steps.push(() => {
      sprites.tenants[type] = [];
      for (let look = 0; look < 3; look++) {
        const frames = [];
        for (let frame = 0; frame < 3; frame++) {
          const { canvas, ctx } = makeCanvas(TENANT_W, TENANT_H);
          drawTenant(ctx, type, look, frame);
          frames.push(canvas);
        }
        sprites.tenants[type].push(frames);
      }
    });
  }
  for (const tag of ["cozy", "green", "quiet"]) {
    steps.push(() => {
      const { canvas, ctx } = makeCanvas(ROOM_W, ROOM_H);
      drawRoom(ctx, tag);
      sprites.rooms[tag] = canvas;
    });
  }
  steps.push(() => {
    const { canvas, ctx } = makeCanvas(ROOM_W, ROOM_H);
    drawLockedRoom(ctx);
    sprites.rooms.locked = canvas;
  });
  steps.push(() => {
    for (let frame = 0; frame < 4; frame++) {
      const { canvas, ctx } = makeCanvas(9, 9);
      drawCoin(ctx, frame);
      sprites.coins.push(canvas);
    }
    for (const wish of ["quiet", "pet", "kitchen", "music", "green", "cozy"]) {
      const { canvas, ctx } = makeCanvas(7, 7);
      drawWish(ctx, wish);
      sprites.wishes[wish] = canvas;
    }
  });
  for (let i = 0; i < steps.length; i++) {
    steps[i]();
    if (onProgress) onProgress((i + 1) / steps.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return sprites;
}
