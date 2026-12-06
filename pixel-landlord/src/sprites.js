// Pixel art drawn in code: one 32-colour palette, tenants (12x16), rooms (76x80, top-down), furniture (24x30), coins, wish icons,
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

// Empty room in one of three looks (wallpaper, floor, window). Furniture is drawn on top in slots.
function drawRoom(ctx, theme) {
  const px = pen(ctx);
  if (theme === "cozy") {
    planks(px, 0, BACK_WALL, ROOM_W, ROOM_H - BACK_WALL, P.wood, P.woodDark);
    backWall(px, P.peach, P.brickLight);
    for (let x = 3; x < ROOM_W; x += 6) px(x, 1, P.dusk, 2, BACK_WALL - 3);
    windowOnWall(px, 30);
    px(31, 38, P.red, 14, 22); px(29, 41, P.red, 18, 16); px(32, 41, P.dusk, 12, 16); px(35, 45, P.red, 6, 8); // rug
  } else if (theme === "green") {
    px(0, BACK_WALL, P.cream, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL; y < ROOM_H; y += 8) for (let x = ((y - BACK_WALL) / 8) % 2 ? 8 : 0; x < ROOM_W; x += 16) px(x, y, P.mint, 8, 8);
    backWall(px, P.mint, P.grassDark);
    for (let y = 3; y < BACK_WALL - 3; y += 4) for (let x = (y % 8) ? 2 : 5; x < ROOM_W; x += 6) px(x, y, P.grass);
    windowOnWall(px, 30);
  } else {
    px(0, BACK_WALL, P.skyLight, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL + 2; y < ROOM_H; y += 4) for (let x = (y % 8) ? 1 : 3; x < ROOM_W; x += 4) px(x, y, "#b4d9e8");
    backWall(px, "#b8d4e6", P.blue);
    windowOnWall(px, 30);
    px(28, 1, P.blue, 4, 11); px(44, 1, P.blue, 4, 11); px(28, 1, P.woodDark, 20, 1); // curtains
    px(30, 40, P.purple, 16, 18); px(32, 42, "#a88bd1", 12, 14); // rug
  }
}

// ---- furniture (24x30 each, seen from above with fronts in 3/4 view) ----
export const FURN_W = 24;
export const FURNITURE_IDS = ["plant", "bed", "bookshelf", "tv", "pethouse", "ac", "kitchen", "piano"];
export const FURN_H = 30;

function drawFurniture(ctx, id) {
  const px = pen(ctx);
  const k = P.ink;
  if (id === "bed") {
    px(1, 0, P.woodDark, 22, 4); px(1, 4, k, 22, 25); px(2, 4, P.white, 20, 8);
    px(4, 5, P.cream, 7, 5); px(13, 5, P.cream, 7, 5);
    px(2, 12, P.red, 20, 16); px(2, 12, P.brickLight, 20, 2);
    for (let y = 16; y < 28; y += 4) px(2, y, P.brickDark, 20, 1);
  } else if (id === "plant") {
    px(6, 21, k, 12, 8); px(7, 21, P.brick, 10, 7); px(7, 21, P.brickLight, 10, 1);
    px(3, 6, P.grassDark, 18, 15); px(5, 3, P.green, 14, 16); px(2, 9, P.green, 6, 8); px(16, 8, P.green, 6, 8);
    px(7, 6, P.mint, 3, 3); px(14, 11, P.mint, 2, 2); px(11, 4, P.grassDark, 1, 12); px(8, 12, P.grassDark, 1, 6);
  } else if (id === "bookshelf") {
    px(1, 0, k, 22, 18); px(2, 1, P.wood, 20, 16);
    const colors = [P.red, P.blue, P.yellow, P.green, P.purple, P.cream];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) px(3 + i * 2, 2 + row * 8, colors[(i + row * 3) % 6], 2, 6 - ((i + row) % 3 === 0 ? 1 : 0));
      px(2, 8 + row * 8, P.woodDark, 20, 1);
    }
    px(8, 21, k, 9, 8); px(9, 22, P.yellow, 7, 6); // reading stool
  } else if (id === "tv") {
    px(2, 0, k, 20, 13); px(3, 1, P.blue, 18, 10); px(4, 2, P.sky, 6, 3); px(15, 7, P.white, 4, 2);
    px(1, 13, P.woodDark, 22, 6); px(2, 14, P.wood, 20, 4);
    px(4, 22, k, 16, 8); px(5, 23, P.purple, 14, 6); px(5, 23, "#a88bd1", 14, 2); // sofa seat
  } else if (id === "pethouse") {
    px(2, 3, k, 18, 17); px(3, 3, P.red, 16, 7); for (let x = 3; x < 19; x += 3) px(x, 4, P.brickDark, 1, 6);
    px(3, 10, P.wood, 16, 9); px(8, 12, k, 6, 7); px(1, 2, P.brickDark, 20, 2);
    px(14, 23, k, 9, 5); px(15, 24, P.blue, 7, 3); px(16, 24, P.woodDark, 5, 1); // bowl
    px(3, 25, P.white, 6, 2); px(2, 24, P.white, 2, 2); px(8, 24, P.white, 2, 2); // bone
  } else if (id === "ac") {
    px(2, 0, k, 20, 9); px(3, 1, P.white, 18, 7); px(4, 6, P.creamDark, 16, 1); px(17, 2, P.green, 2, 1);
    for (let i = 0; i < 3; i++) { px(5 + i * 5, 11 + i, P.sky, 4, 1); px(7 + i * 5, 14 + i, P.skyLight, 4, 1); px(4 + i * 5, 18 + i, P.sky, 4, 1); }
    px(7, 23, k, 10, 7); px(8, 24, P.skyLight, 8, 5); px(10, 25, P.blue, 4, 3); // fan
  } else if (id === "kitchen") {
    px(0, 0, k, 24, 16); px(1, 1, P.cream, 22, 10); px(1, 11, P.woodDark, 22, 4);
    px(3, 3, k, 5, 5); px(4, 4, P.road, 3, 3); px(9, 3, k, 5, 5); px(10, 4, P.road, 3, 3);
    px(16, 2, P.roadLight, 6, 7); px(17, 3, P.skyLight, 4, 5);
    px(3, 15, P.wood, 9, 1); px(13, 15, P.wood, 9, 1);
    px(4, 19, k, 8, 7); px(5, 20, P.roadLight, 6, 5); px(3, 21, k, 1, 2); px(12, 21, k, 1, 2); // pot
    px(15, 21, k, 7, 6); px(16, 22, P.red, 5, 4); // apple basket
  } else if (id === "piano") {
    px(0, 0, k, 24, 13); px(1, 1, "#3d2f4a", 22, 11); px(2, 2, "#5a4868", 8, 2);
    px(0, 13, k, 24, 6); px(1, 13, P.white, 22, 5);
    for (let x = 2; x < 22; x += 3) px(x, 13, k, 1, 3);
    px(6, 22, k, 12, 6); px(7, 23, P.woodDark, 10, 4);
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
  const sprites = { tenants: {}, rooms: {}, coins: [], wishes: {}, furniture: {} };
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
    for (const id of FURNITURE_IDS) {
      const { canvas, ctx } = makeCanvas(FURN_W, FURN_H);
      drawFurniture(ctx, id);
      sprites.furniture[id] = canvas;
    }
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
