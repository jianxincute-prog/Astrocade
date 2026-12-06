// Pixel art drawn in code: one 32-colour palette, tenants (16x25, 5 frames), rooms (76x80, top-down), furniture (24x30), coins, wish icons,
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
export const TENANT_W = 16;
export const TENANT_H = 25;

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

// ---- tenants (16x25 chibi: big head, outlined limbs with light and shadow, 5 frames) ----
// Templates: one character per pixel. Head rows 0-12, body rows 13-24.
//  k outline  s skin  S skin shadow  b blush  e eye  w eye shine / white  m mouth  r tongue
//  h hair  H hair shine  d hair shadow  t shirt  L shirt light  T shirt shadow  u sleeve  U sleeve shadow
//  p pants  P pants shadow  o shoe  O shoe shine  x / y / z accessory colours  q glass / tear
const HEAD = [
  "................",
  "................",
  "................",
  "....kkkkkkkk....",
  "...kssssssssk...",
  "..kssssssssssk..",
  "..kssssssssssk..",
  "..ksseWsseWssk..",
  "..ksseesseessk..",
  "..ksbssssssbsk..",
  "..kSsssmmsssSk..",
  "...kSssssssSk...",
  "....kkSSSSkk...."
].map((row) => row.replace(/W/g, "w"));
const BODY = [
  "....kkkSSkkk....",
  "..kkuLttttTUkk..",
  ".kLuULttttTUuUk.",
  ".kLukLttttTkuUk.",
  ".kLukLttttTkuUk.",
  ".kssk.LttT.kSsk.",
  ".kSSkppppppkSSk.",
  "..kkkpppPPPkkk..",
  "...kpppkkPPPk...",
  "...kpppkkPPPk...",
  "..kOook..kOook..",
  "..kkkkk..kkkkk.."
].map((row, i) => (i === 5 ? ".ksskLttttTkSsk." : row));
// Hair styles: '.' keeps what is below. Rows 0-11.
const HAIR = {
  short: [
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...khhHHHhhhk...",
    "..khHHhhhhhhdk..",
    "..khhhhdhhhhdk..",
    "..khd.dh..h.hk..",
    "..kh.........k.."
  ],
  bob: [
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...khhHHHhhhk...",
    "..khHHhhhhhhhk..",
    ".khhhhhhhhhhhdk.",
    ".khhd.......hdk.",
    ".khh........hdk.",
    ".khh........hdk.",
    ".kkhk......khkk.",
    "..kk........kk.."
  ],
  bun: [
    "......kkkk......",
    ".....khHhhk.....",
    ".....khhhdk.....",
    "....kkkkkkkk....",
    "...khhHHHhhhk...",
    "..khHHhhhhhhdk..",
    "..khhhhhhhhhdk..",
    "..khd......hhk..",
    "..kh........hk.."
  ],
  spiky: [
    "................",
    "....k..k..k.....",
    "...khk.khkhk....",
    "..khHhkhHhhhk...",
    "..khHHhhhhhhhk..",
    ".khhhhhhhhhhhdk.",
    "..khhhhhhdhhdk..",
    "..khh.dh..hhhk..",
    "..kh.........k.."
  ],
  long: [
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...khhHHHhhhk...",
    "..khHHhhhhhhhk..",
    ".khhhhhhhhhhhhk.",
    ".khhh......hhdk.",
    ".khh........hdk.",
    ".khh........hdk.",
    ".khh........hdk.",
    ".khhk......khdk.",
    ".kddk......kddk.",
    ".kkk........kkk."
  ]
};
// Hats and gear on top of the hair (same rules), and on the body.
const HEAD_GEAR = {
  chef: [
    "....kkkkkkkk....",
    "...kwwwwwwwwk...",
    "..kwwwwwwwwwyk..",
    "..kwwwwwwwwwyk..",
    "...kyyyyyyyyk..."
  ],
  nurse: [
    "................",
    "................",
    "......kkkk......",
    ".....kwwwwk.....",
    "....kwwxxwwk....",
    "....kkkkkkkk...."
  ],
  gamer: [
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...kxxxxxxxxk...",
    "..k..........k..",
    ".kyk........kyk.",
    ".kyk........kyk.",
    ".kyk........kyk.",
    "..k..........k.."
  ],
  musician: [
    "................",
    "................",
    "...kkkkkkk......",
    "..kxxxxxxxkk....",
    "..kxxzxxxxxxk...",
    "...kkkkkkkkkkk.."
  ],
  bookworm: [
    "................", "................", "................", "................", "................", "................",
    "....zzz..zzz....",
    "...z...zz...z...",
    "...z...z.z..z...",
    "....zzz..zzz...."
  ]
};
const BODY_GEAR = {
  student: ["................", "................", "....y......y....", "....y......y....", "....y......y....", "....y......y...."],
  chef: ["................", "......xxxx......", ".......xx.......", "................", ".....wwwwww.....", ".....wwwwww.....", ".....wwwwww....."],
  musician: ["................", ".....zzzzzz.....", "......z..z......", "................"],
  nurse: ["................", "................", "..........x.....", ".........xxx....", "..........x....."],
  gamer: ["................", "................", "......yyyy......", "......y..y......", "......yyyy......"],
  bookworm: ["................", "................", "................", "........kk......", "........yy......", "........yy......"]
};

const SKINS = [
  { s: "#f8d3b0", S: "#e0a985" },
  { s: "#d9a27a", S: "#b97d58" },
  { s: "#9a6748", S: "#7a4d34" }
];
const HAIRS = {
  black: ["#3a2722", "#5a4038", "#24171a"], brown: ["#8a5232", "#b37548", "#5e3622"], ginger: ["#d0753a", "#eda15f", "#9c4f25"],
  blond: ["#e6c35d", "#f6e08f", "#b8933a"], plum: ["#7d4a8c", "#a978b5", "#563064"], teal: ["#3d8c8a", "#6ab8b0", "#285f5e"]
};
// Each type: three looks (skin, hair colour, hair style) and an outfit.
const LOOKS = {
  student: { looks: [[0, "brown", "short"], [1, "black", "bun"], [2, "black", "spiky"]], shirt: "#4b7fd1", pants: "#4a4a6a", shoes: "#e0473f", x: "#f4c84a", y: "#f4c84a", z: "#ffffff" },
  chef: { looks: [[1, "black", "short"], [0, "ginger", "bob"], [2, "black", "short"]], shirt: "#fbf7ef", pants: "#3a3046", shoes: "#2b1d2e", x: "#e0473f", y: "#d8cdb8", z: "#ffffff" },
  musician: { looks: [[0, "plum", "long"], [2, "black", "spiky"], [1, "ginger", "short"]], shirt: "#8f6bc1", pants: "#2e3550", shoes: "#2b1d2e", x: "#e0473f", y: "#ffffff", z: "#f4c84a" },
  bookworm: { looks: [[0, "blond", "bob"], [1, "brown", "short"], [2, "black", "long"]], shirt: "#4fae64", pants: "#6b4430", shoes: "#6b4430", x: "#ffffff", y: "#e0473f", z: "#5a3a5e" },
  nurse: { looks: [[1, "black", "bun"], [0, "brown", "long"], [2, "black", "short"]], shirt: "#7cc6b4", pants: "#fbf7ef", shoes: "#fbf7ef", x: "#e0473f", y: "#ffffff", z: "#ffffff" },
  gamer: { looks: [[0, "teal", "spiky"], [2, "black", "bob"], [1, "blond", "short"]], shirt: "#e0473f", pants: "#3a3046", shoes: "#4b7fd1", x: "#3a3046", y: "#4b7fd1", z: "#ffffff" }
};

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amount > 0 ? (255 - c) * amount : c * amount))));
  return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, "0")).join("");
}

function stamp(grid, rows, y0 = 0) {
  rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) if (row[x] !== "." && grid[y0 + y]) grid[y0 + y][x] = row[x];
  });
}

// frame 0 idle, 1-2 walking, 3 happy (arms up, eyes closed, open smile), 4 sad (frown, tear).
function tenantGrid(type, look, frame) {
  const style = LOOKS[type] || LOOKS.student;
  const [, , hairStyle] = style.looks[look % 3];
  const grid = [...HEAD, ...BODY].map((row) => row.split(""));
  if (frame === 1 || frame === 2) {
    // one foot lifted a pixel, the opposite hand swings forward (one row higher)
    const left = frame === 1;
    const [a, b] = left ? [2, 7] : [9, 14];
    for (let x = a; x < b; x++) {
      for (let y = 21; y < 24; y++) grid[y][x] = grid[y + 1][x];
      grid[24][x] = ".";
    }
    const [h1, h2] = left ? [12, 13] : [2, 3];
    grid[17][h1] = "s"; grid[17][h2] = "s"; grid[18][h1] = "S"; grid[18][h2] = "S"; grid[19][h1] = "k"; grid[19][h2] = "k";
  }
  if (frame === 3) {
    // arms raised beside the head
    for (let y = 14; y < 20; y++) { grid[y][1] = "."; grid[y][2] = y === 14 ? "." : "k"; grid[y][3] = y === 14 ? "k" : grid[y][3] === "." ? "." : "L"; grid[y][12] = y === 14 ? "k" : "T"; grid[y][13] = y === 14 ? "." : "k"; grid[y][14] = "."; }
    for (let y = 15; y < 19; y++) { grid[y][3] = "k"; grid[y][4] = "L"; grid[y][11] = "T"; grid[y][12] = "k"; }
    grid[19][3] = "."; grid[19][12] = "."; grid[19][2] = "."; grid[19][13] = "."; grid[19][4] = "k"; grid[19][11] = "k";
    const arm = ["kssk", "kSsk", "kuUk", "kuUk", "kuUk", ".kk."];
    arm.forEach((row, i) => {
      for (let j = 0; j < 4; j++) if (row[j] !== ".") { grid[8 + i][j] = row[j]; grid[8 + i][15 - j] = row[j] === "U" ? "u" : row[j] === "u" ? "U" : row[j]; }
    });
    grid[7][5] = "s"; grid[7][6] = "s"; grid[7][9] = "s"; grid[7][10] = "s";
    grid[8][5] = "e"; grid[8][6] = "e"; grid[8][9] = "e"; grid[8][10] = "e";
    grid[7][4] = "s"; grid[7][11] = "s";
    grid[10][6] = "m"; grid[10][7] = "r"; grid[10][8] = "r"; grid[10][9] = "m";
    grid[11][7] = "m"; grid[11][8] = "m";
  }
  if (frame === 4) {
    grid[6][5] = "e"; grid[6][10] = "e";
    grid[10][7] = "s"; grid[10][8] = "s";
    grid[10][6] = "m"; grid[10][9] = "m"; grid[11][6] = "."; grid[10][7] = "m"; grid[10][8] = "m";
    grid[11][5] = "k"; grid[11][10] = "k";
    grid[9][11] = "q"; grid[10][11] = "q";
  }
  stamp(grid, HAIR[hairStyle] || HAIR.short);
  if (HEAD_GEAR[type]) stamp(grid, HEAD_GEAR[type]);
  if (BODY_GEAR[type] && frame !== 3) stamp(grid, BODY_GEAR[type], 13);
  if (frame === 4) { grid[9][11] = "q"; grid[10][11] = "q"; }
  return grid;
}

function drawTenant(ctx, type, look, frame) {
  const style = LOOKS[type] || LOOKS.student;
  const [skinIndex, hairName] = style.looks[look % 3];
  const skin = SKINS[skinIndex];
  const hair = HAIRS[hairName];
  const colors = {
    k: P.ink, s: skin.s, S: skin.S, b: "#f29b8f", e: P.ink, w: "#ffffff", m: "#7a3b45", r: "#e0636b",
    h: hair[0], H: hair[1], d: hair[2],
    t: style.shirt, L: shade(style.shirt, 0.3), T: shade(style.shirt, -0.22), u: style.shirt, U: shade(style.shirt, -0.22),
    p: style.pants, P: shade(style.pants, -0.25), o: style.shoes, O: shade(style.shoes, 0.45),
    x: style.x, y: style.y, z: style.z, q: "#8ecae6"
  };
  tenantGrid(type, look, frame).forEach((row, y) => row.forEach((c, x) => {
    if (c === "." || !colors[c]) return;
    ctx.fillStyle = colors[c];
    ctx.fillRect(x, y, 1, 1);
  }));
}

export const TENANT_FRAMES = 5;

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

// Complaint icons (7x7): a water drop, a dead bulb, broken wifi, a coin with a red arrow (rent too high).
function drawComplaint(ctx, type) {
  const px = pen(ctx);
  if (type === "leak") { px(3, 0, P.blue); px(2, 1, P.blue, 3, 2); px(1, 3, P.blue, 5, 3); px(2, 6, P.blue, 3, 1); px(2, 3, P.skyLight, 1, 2); }
  if (type === "light") { px(2, 0, P.creamDark, 3, 1); px(1, 1, P.creamDark, 5, 3); px(2, 4, P.creamDark, 3, 1); px(2, 5, P.road, 3, 2); px(2, 1, P.white, 1, 2); px(5, 0, P.ink); px(6, 1, P.ink); }
  if (type === "wifi") { px(1, 1, P.blue, 5, 1); px(0, 2, P.blue); px(6, 2, P.blue); px(2, 3, P.blue, 3, 1); px(3, 5, P.blue); px(0, 6, P.red); px(1, 5, P.red); px(2, 4, P.red); px(4, 2, P.red); px(5, 1, P.red); px(6, 0, P.red); }
  if (type === "rent") { px(1, 2, P.gold, 4, 5); px(0, 3, P.gold, 1, 3); px(2, 3, P.yellow, 1, 3); px(5, 0, P.red); px(4, 1, P.red, 3, 1); px(5, 2, P.red, 1, 3); }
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
        for (let frame = 0; frame < TENANT_FRAMES; frame++) {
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
    sprites.complaints = {};
    for (const type of ["leak", "light", "wifi", "rent"]) {
      const { canvas, ctx } = makeCanvas(7, 7);
      drawComplaint(ctx, type);
      sprites.complaints[type] = canvas;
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
