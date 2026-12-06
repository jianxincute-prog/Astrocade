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

export const ROOM_W = 76;
export const ROOM_H = 80;
export const BACK_WALL = 14; // top band of a room: the back wall seen in 3/4 view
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

// ---- rooms (seen from above, back wall in 3/4 view) ----
function planks(px, x0, y0, w, h, base, seam) {
  px(x0, y0, base, w, h);
  for (let y = y0 + 5; y < y0 + h; y += 6) px(x0, y, seam, w, 1);
  for (let row = 0; row * 6 < h; row++) {
    const y = y0 + row * 6;
    for (let x = x0 + (row % 2 ? 9 : 3); x < x0 + w; x += 18) px(x, y, seam, 1, Math.min(5, y0 + h - y));
  }
}

function backWall(px, wallColor, trim) {
  px(0, 0, wallColor, ROOM_W, BACK_WALL);
  px(0, 0, P.plum, ROOM_W, 1);
  px(0, BACK_WALL - 2, trim, ROOM_W, 2);
  px(0, BACK_WALL, "rgba(43,29,46,0.25)", ROOM_W, 2); // wall shadow on the floor
}

function windowOnWall(px, x) {
  px(x, 2, P.ink, 16, 9); px(x + 1, 3, P.sky, 14, 7); px(x + 1, 3, P.skyLight, 5, 3);
  px(x + 7, 3, P.cream, 2, 7); px(x - 1, 10, P.creamDark, 18, 1);
}

function pottedPlant(px, x, y) {
  px(x + 1, y + 5, P.brickDark, 6, 4); px(x + 2, y + 5, P.brick, 4, 3);
  px(x, y, P.grassDark, 8, 6); px(x + 1, y - 1, P.green, 6, 6); px(x + 2, y + 1, P.mint, 2, 2); px(x + 5, y + 2, P.grassDark, 1, 2);
}

function drawRoom(ctx, tag) {
  const px = pen(ctx);
  if (tag === "cozy") {
    planks(px, 0, BACK_WALL, ROOM_W, ROOM_H - BACK_WALL, P.wood, P.woodDark);
    backWall(px, P.peach, P.brickLight);
    for (let x = 3; x < ROOM_W; x += 6) px(x, 1, P.dusk, 2, BACK_WALL - 3);
    windowOnWall(px, 44);
    px(64, 3, P.ink, 8, 7); px(65, 4, P.yellow, 6, 5); px(66, 5, P.red, 2, 2); // picture
    // bed against the back wall
    px(4, 12, P.woodDark, 22, 4); px(4, 16, P.ink, 22, 28); px(5, 16, P.white, 20, 8);
    px(7, 17, P.cream, 7, 5); px(16, 17, P.cream, 7, 5);
    px(5, 24, P.red, 20, 19); px(5, 24, P.brickLight, 20, 2); for (let y = 28; y < 43; y += 4) px(5, y, P.brickDark, 20, 1);
    // bedside lamp and round rug
    px(28, 15, P.woodDark, 7, 7); px(29, 15, P.yellow, 5, 4); px(30, 16, P.white, 2, 1);
    px(30, 50, P.red, 22, 16); px(28, 53, P.red, 26, 10); px(32, 53, P.dusk, 18, 10); px(36, 56, P.red, 10, 4);
    // armchair
    px(58, 58, P.ink, 14, 14); px(59, 59, P.brick, 12, 12); px(61, 62, P.brickLight, 8, 7);
  } else if (tag === "green") {
    px(0, BACK_WALL, P.cream, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL; y < ROOM_H; y += 8) for (let x = ((y - BACK_WALL) / 8) % 2 ? 8 : 0; x < ROOM_W; x += 16) px(x, y, P.mint, 8, 8);
    backWall(px, P.mint, P.grassDark);
    for (let y = 3; y < BACK_WALL - 3; y += 4) for (let x = (y % 8) ? 2 : 5; x < ROOM_W; x += 6) px(x, y, P.grass);
    windowOnWall(px, 8);
    windowOnWall(px, 48);
    // sofa bed, low table, plants everywhere
    px(28, 14, P.ink, 18, 12); px(29, 15, P.green, 16, 10); px(29, 15, P.mint, 16, 2); px(30, 19, P.white, 5, 4);
    px(28, 44, P.woodDark, 18, 10); px(29, 45, P.wood, 16, 8); px(31, 46, P.white, 4, 3); px(39, 47, P.green, 3, 3);
    pottedPlant(px, 4, 16); pottedPlant(px, 62, 16); pottedPlant(px, 4, 66); pottedPlant(px, 63, 66); pottedPlant(px, 50, 30);
  } else {
    px(0, BACK_WALL, P.skyLight, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL + 2; y < ROOM_H; y += 4) for (let x = (y % 8) ? 1 : 3; x < ROOM_W; x += 4) px(x, y, "#b4d9e8");
    backWall(px, "#b8d4e6", P.blue);
    windowOnWall(px, 30);
    px(28, 1, P.blue, 4, 11); px(44, 1, P.blue, 4, 11); px(28, 1, P.woodDark, 20, 1); // curtains
    // tall bookshelf against the back wall
    px(3, 2, P.woodDark, 22, 16); px(4, 3, P.wood, 20, 14);
    const colors = [P.red, P.blue, P.yellow, P.green, P.purple, P.cream];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) px(5 + i * 2, 4 + row * 7, colors[(i + row * 2) % 6], 2, 5);
    // desk with lamp, chair, bed, rug
    px(50, 14, P.ink, 22, 12); px(51, 15, P.wood, 20, 10); px(53, 16, P.road, 8, 6); px(54, 17, P.sky, 6, 4); px(65, 16, P.yellow, 4, 4);
    px(57, 28, P.ink, 8, 8); px(58, 29, P.blue, 6, 6);
    px(4, 50, P.ink, 20, 26); px(5, 51, P.white, 18, 6); px(5, 57, P.blue, 18, 18); px(5, 57, P.sky, 18, 2);
    px(30, 44, P.purple, 24, 18); px(32, 46, "#a88bd1", 20, 14);
  }
}

function drawLockedRoom(ctx) {
  const px = pen(ctx);
  px(0, 0, P.plum, ROOM_W, ROOM_H);
  px(0, 0, P.ink, ROOM_W, BACK_WALL); px(0, BACK_WALL - 2, P.woodDark, ROOM_W, 2);
  for (let y = BACK_WALL + 3; y < ROOM_H; y += 6) px(0, y, "#55405a", ROOM_W, 1);
  // boxes and planks of an unfinished room
  px(5, 60, P.woodDark, 14, 14); px(6, 61, P.wood, 12, 12); px(6, 66, P.woodDark, 12, 1);
  px(56, 18, P.woodDark, 14, 12); px(57, 19, P.wood, 12, 10); px(62, 19, P.woodDark, 1, 10);
  px(8, 22, P.wood, 30, 3); px(8, 22, P.brickLight, 30, 1); px(44, 66, P.wood, 26, 3); px(44, 66, P.brickLight, 26, 1);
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
