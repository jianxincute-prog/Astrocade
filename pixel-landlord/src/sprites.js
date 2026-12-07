// Pixel art drawn in code: one 32-colour palette, tenants (16x25, 5 frames), rooms (76x80, top-down), furniture (own sizes), coins, wish icons,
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
    "..khd......dhk..",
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
    "..khh......hhk..",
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
  ],
  baker: [
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...kxyxxxyxxk...",
    "..kxxxxyxxxyxkk.",
    "..kkkkkkkkkkkxk.",
    "............kk.."
  ],
  painter: [
    "........k.......",
    ".....kkkkkk.....",
    "...kkxxxxxxkk...",
    "..kxxxxxxxxxxk..",
    "..kxxxxxxxxxxxk.",
    "...kkkkkkkkkkk.."
  ],
  gardener: [
    "................",
    ".....kkkkkk.....",
    "....kxxxxxxk....",
    "....kyyyyyyk....",
    ".kkkxxxxxxxxkkk.",
    "kxxxxxxxxxxxxxxk",
    ".kkkkkkkkkkkkkk."
  ],
  petlover: [
    "................",
    "..k..........k..",
    ".kxk........kxk.",
    ".kyxk......kxyk.",
    "..kkkkkkkkkkkk.."
  ]
};
const BODY_GEAR = {
  student: ["................", "................", "....y......y....", "....y......y....", "....y......y....", "....y......y...."],
  chef: ["................", "......xxxx......", ".......xx.......", "................", ".....wwwwww.....", ".....wwwwww.....", ".....wwwwww....."],
  musician: ["................", ".....zzzzzz.....", "......z..z......", "................"],
  nurse: ["................", "................", "..........x.....", ".........xxx....", "..........x....."],
  gamer: ["................", "................", "......yyyy......", "......y..y......", "......yyyy......"],
  bookworm: ["................", "................", "................", "........kk......", "........yy......", "........yy......"],
  grandma: ["................", "...xxxxxxxxxx...", "...xxxyxxyxxx...", "....xxxxxxxx....", ".....xxyyxx.....", "......xxxx......", "................", "................", "................", "................", "................", "................"],
  baker: ["................", "................", "....zzzzzzzz....", ".....zzyzzz.....", ".....zzzzzy.....", ".....zyzzzz.....", ".....zzzzzz.....", "......zzzz......"],
  painter: ["................", "................", "......x.........", "........y..x....", ".....z....y.....", "........x......."],
  gardener: ["................", "................", "....z......z....", "....zzzzzzzz....", "....zzzyyzzz....", ".....zzzzzz....."],
  office: ["......yyyy......", "......yxxy......", ".......xx.......", ".......xx.......", ".......xx.......", "........x......."],
  petlover: ["................", "................", "................", "......y.y.......", ".......yy.......", "................"]
};

const SKINS = [
  { s: "#f8d3b0", S: "#e0a985" },
  { s: "#d9a27a", S: "#b97d58" },
  { s: "#9a6748", S: "#7a4d34" }
];
const HAIRS = {
  black: ["#3a2722", "#5a4038", "#24171a"], brown: ["#8a5232", "#b37548", "#5e3622"], ginger: ["#d0753a", "#eda15f", "#9c4f25"],
  blond: ["#e6c35d", "#f6e08f", "#b8933a"], plum: ["#7d4a8c", "#a978b5", "#563064"], teal: ["#3d8c8a", "#6ab8b0", "#285f5e"],
  grey: ["#b9b4c0", "#e6e3ea", "#8a8494"]
};
// Each type: three looks (skin, hair colour, hair style) and an outfit.
const LOOKS = {
  student: { looks: [[0, "brown", "short"], [1, "black", "bun"], [2, "black", "spiky"]], shirt: "#4b7fd1", pants: "#4a4a6a", shoes: "#e0473f", x: "#f4c84a", y: "#f4c84a", z: "#ffffff" },
  chef: { looks: [[1, "black", "short"], [0, "ginger", "bob"], [2, "black", "short"]], shirt: "#fbf7ef", pants: "#3a3046", shoes: "#2b1d2e", x: "#e0473f", y: "#d8cdb8", z: "#ffffff" },
  musician: { looks: [[0, "plum", "long"], [2, "black", "spiky"], [1, "ginger", "short"]], shirt: "#8f6bc1", pants: "#2e3550", shoes: "#2b1d2e", x: "#e0473f", y: "#ffffff", z: "#f4c84a" },
  bookworm: { looks: [[0, "blond", "bob"], [1, "brown", "short"], [2, "black", "long"]], shirt: "#4fae64", pants: "#6b4430", shoes: "#6b4430", x: "#ffffff", y: "#e0473f", z: "#2f5f9e" },
  nurse: { looks: [[1, "black", "bun"], [0, "brown", "long"], [2, "black", "short"]], shirt: "#7cc6b4", pants: "#fbf7ef", shoes: "#fbf7ef", x: "#e0473f", y: "#ffffff", z: "#ffffff" },
  gamer: { looks: [[0, "teal", "spiky"], [2, "black", "bob"], [1, "blond", "short"]], shirt: "#e0473f", pants: "#3a3046", shoes: "#4b7fd1", x: "#3a3046", y: "#4b7fd1", z: "#ffffff" },
  grandma: { looks: [[0, "grey", "bun"], [1, "grey", "bob"], [2, "grey", "bun"]], shirt: "#b48ac8", pants: "#7d5a92", shoes: "#6b4430", x: "#e6b33d", y: "#b8862a", z: "#c99a2e" },
  baker: { looks: [[0, "blond", "short"], [2, "black", "bob"], [1, "brown", "short"]], shirt: "#f08a6a", pants: "#5a4a6a", shoes: "#6b4430", x: "#e0473f", y: "#ffffff", z: "#fbf3e0" },
  painter: { looks: [[1, "plum", "bob"], [0, "ginger", "long"], [2, "black", "short"]], shirt: "#f3ead4", pants: "#4b6fa8", shoes: "#2b1d2e", x: "#e0473f", y: "#4b7fd1", z: "#f4c84a" },
  gardener: { looks: [[0, "brown", "long"], [1, "black", "short"], [2, "black", "bob"]], shirt: "#f4c84a", pants: "#4f8f4a", shoes: "#6b4430", x: "#e9cf8f", y: "#e0473f", z: "#4f8f4a" },
  office: { looks: [[0, "black", "short"], [1, "brown", "bob"], [2, "black", "short"]], shirt: "#3d5a8c", pants: "#4a4a5a", shoes: "#2b1d2e", x: "#e0473f", y: "#ffffff", z: "#ffffff" },
  petlover: { looks: [[0, "ginger", "bob"], [1, "teal", "long"], [2, "black", "long"]], shirt: "#f29a4a", pants: "#4a4a6a", shoes: "#e98aa0", x: "#e98aa0", y: "#fbf3e0", z: "#ffffff" }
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
  }
  stamp(grid, HAIR[hairStyle] || HAIR.short);
  face(grid, frame);
  if (HEAD_GEAR[type]) stamp(grid, HEAD_GEAR[type]);
  if (BODY_GEAR[type] && frame !== 3) stamp(grid, BODY_GEAR[type], 13);
  if (frame === 4) { grid[9][11] = "q"; grid[10][11] = "q"; }
  return grid;
}

// Eyes and mouth, drawn after the hair so a fringe never covers them (eyes: columns 5-6 and 9-10,
// rows 7-8; mouth: rows 10-11). The face is symmetric around x = 7.5.
const FACES = {
  // 2x2 eyes with a shine on the top-right pixel, small closed mouth
  idle: { 7: ".....ew..ew.....", 8: ".....ee..ee.....", 10: ".......mm......." },
  // closed happy eyes ^ ^ and an open smile
  happy: { 7: ".....e....e.....", 8: "....e.e..e.e....", 10: "......mmmm......", 11: ".......rr......." },
  // eyes drooping outward, no shine, a frown (corners down)
  sad: { 7: "......e..e......", 8: ".....ee..ee.....", 10: ".......mm.......", 11: "......m..m......" }
};

function face(grid, frame) {
  const f = frame === 3 ? FACES.happy : frame === 4 ? FACES.sad : FACES.idle;
  // clear the eye / mouth area back to skin first
  for (const y of [7, 8]) for (const x of [5, 6, 9, 10]) grid[y][x] = "s";
  for (let x = 5; x <= 10; x++) { grid[10][x] = "s"; grid[11][x] = "s"; }
  for (const [y, row] of Object.entries(f)) {
    for (let x = 0; x < row.length; x++) if (row[x] !== ".") grid[y][x] = row[x];
  }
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

const F = {
  woodL: "#c08a5c", teal: "#4f8f8a", tealL: "#7cbcb0", tealD: "#2f5f5b", steel: "#aeb8c4", steelL: "#e3e9ef",
  steelD: "#7d8896", night: "#2a2838", pianoBody: "#3d2f4a", pianoL: "#5a4868", pink: "#e98aa0", pinkL: "#f6b8c4",
  lilac: "#a88bd1", lilacD: "#6d4f96", water: "#5fb3d9", waterD: "#3d86b8", leafD: "#2f6b3a", sand: "#e9cf8f"
};

// rounded corner: clears the four corner pixels of a box
function corners(ctx, x, y, w, h) {
  ctx.clearRect(x, y, 1, 1); ctx.clearRect(x + w - 1, y, 1, 1); ctx.clearRect(x, y + h - 1, 1, 1); ctx.clearRect(x + w - 1, y + h - 1, 1, 1);
}

// ---- rooms (seen from above, back wall in 3/4 view) ----
// The middle band (y 40-58) is the aisle where tenants walk; furniture stands against the back wall
// and along the front, so each theme puts its rug in the aisle.
function planks(px, x0, y0, w, h, tones, seam) {
  for (let row = 0; row * 5 < h; row++) {
    const y = y0 + row * 5;
    const rh = Math.min(5, y0 + h - y);
    let x = x0 - ((row * 7) % 13);
    let n = row;
    while (x < x0 + w) {
      const len = 12 + ((n * 5) % 3) * 4;
      const sx = Math.max(x0, x);
      const ex = Math.min(x0 + w, x + len);
      px(sx, y, tones[n % tones.length], ex - sx, rh);
      px(sx, y, "rgba(255,255,255,0.12)", ex - sx, 1);
      if (x + len < x0 + w) px(x + len, y, seam, 1, rh);
      if ((n * 3) % 4 === 1) px(sx + 4, y + 2, seam, 2, 1); // knot
      x += len + 1;
      n++;
    }
    px(x0, y + rh - 1, seam, w, 1);
  }
}

function backWall(px, wallColor, trim) {
  px(0, 0, wallColor, ROOM_W, BACK_WALL);
  px(0, 0, P.plum, ROOM_W, 1);
  px(0, BACK_WALL - 3, P.white, ROOM_W, 1);
  px(0, BACK_WALL - 2, trim, ROOM_W, 2);
  px(0, BACK_WALL, "rgba(43,29,46,0.28)", ROOM_W, 2); // wall shadow on the floor
}

// soft shade along the side walls and the front edge
function roomEdges(px) {
  px(0, BACK_WALL, "rgba(43,29,46,0.16)", 2, ROOM_H - BACK_WALL);
  px(ROOM_W - 2, BACK_WALL, "rgba(43,29,46,0.16)", 2, ROOM_H - BACK_WALL);
  px(0, ROOM_H - 2, "rgba(43,29,46,0.14)", ROOM_W, 2);
}

function windowOnWall(px, x, curtain, curtainDark) {
  px(x, 1, P.ink, 18, 10); px(x + 1, 2, P.sky, 16, 8); px(x + 1, 2, P.skyLight, 16, 2); px(x + 2, 4, P.white, 3, 1);
  px(x + 1, 7, P.mint, 16, 3); px(x + 3, 6, P.grass, 4, 2); px(x + 11, 7, P.grass, 5, 1);
  px(x + 8, 2, P.cream, 2, 8); px(x + 1, 5, P.cream, 16, 1);
  px(x - 1, 10, P.creamDark, 20, 2); px(x - 1, 10, P.white, 20, 1);
  if (curtain) {
    px(x - 3, 0, P.woodDark, 24, 1);
    px(x - 3, 1, curtain, 4, 9); px(x + 17, 1, curtain, 4, 9);
    px(x - 2, 1, curtainDark, 1, 9); px(x + 19, 1, curtainDark, 1, 9);
  }
}

function frame(px, x, y, w, h, art) {
  px(x, y, P.ink, w, h); px(x + 1, y + 1, P.wood, w - 2, h - 2); px(x + 2, y + 2, art[0], w - 4, h - 4);
  px(x + 2, y + h - 4, art[1], w - 4, 2); px(x + 3, y + 3, art[2], 2, 1);
}

// an oval rug: rows of widths around a centre
function rug(px, cx, y, rows, outer, inner, pattern) {
  rows.forEach((w, n) => {
    px(cx - w, y + n, outer, w * 2, 1);
    if (n > 0 && n < rows.length - 1 && w > 3) px(cx - w + 2, y + n, inner, w * 2 - 4, 1);
  });
  if (pattern) pattern(cx, y);
}

const RUG_ROWS = [14, 18, 20, 21, 21, 21, 21, 21, 21, 21, 21, 20, 18, 14];

function pottedPlant(px, x, y) {
  px(x + 1, y + 5, P.brickDark, 6, 4); px(x + 2, y + 5, P.brick, 4, 3);
  px(x, y, P.grassDark, 8, 6); px(x + 1, y - 1, P.green, 6, 6); px(x + 2, y + 1, P.mint, 2, 2); px(x + 5, y + 2, P.grassDark, 1, 2);
}

// Empty room in one of three looks (wallpaper, floor, window, wall art, rug). Furniture is drawn on top in slots.
function drawRoom(ctx, theme) {
  const px = pen(ctx);
  if (theme === "cozy") {
    planks(px, 0, BACK_WALL, ROOM_W, ROOM_H - BACK_WALL, [P.wood, "#a8744b", "#94633d"], P.woodDark);
    backWall(px, P.peach, P.brickLight);
    for (let x = 2; x < ROOM_W; x += 6) px(x, 1, P.dusk, 2, BACK_WALL - 4);
    for (let x = 4; x < ROOM_W; x += 6) px(x, 5, "#f7d0a8", 1, 1);
    windowOnWall(px, 29, P.red, P.brickDark);
    frame(px, 6, 2, 10, 8, [P.skyLight, P.grass, P.white]);
    frame(px, 61, 3, 8, 7, [P.dusk, P.brickLight, P.yellow]);
    rug(px, 38, 41, RUG_ROWS, P.brickDark, P.red, (cx, y) => {
      for (let n = 3; n < 11; n++) px(cx - 15, y + n, P.dusk, 30, 1);
      for (let n = 4; n < 10; n++) px(cx - 13 + (n % 2), y + n, P.red, 26, 1);
      px(cx - 8, y + 5, P.dusk, 16, 4); px(cx - 6, y + 6, P.yellow, 12, 2); px(cx - 1, y + 5, P.brickDark, 2, 4);
    });
  } else if (theme === "green") {
    px(0, BACK_WALL, P.cream, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL; y < ROOM_H; y += 8) for (let x = ((y - BACK_WALL) / 8) % 2 ? 8 : 0; x < ROOM_W; x += 16) px(x, y, P.mint, 8, 8);
    for (let y = BACK_WALL; y < ROOM_H; y += 8) px(0, y, "rgba(71,127,66,0.18)", ROOM_W, 1);
    backWall(px, P.mint, P.grassDark);
    for (let y = 2; y < BACK_WALL - 3; y += 4) for (let x = (y % 8) ? 2 : 5; x < ROOM_W; x += 6) { px(x, y, P.grass); px(x + 1, y + 1, P.grassDark); }
    windowOnWall(px, 29, null);
    px(8, 1, P.ink, 9, 9); px(9, 2, P.white, 7, 7); px(12, 3, P.ink, 1, 3); px(12, 5, P.ink, 3, 1); corners(ctx, 8, 1, 9, 9); // wall clock
    px(60, 2, P.woodDark, 12, 1); px(61, 3, P.green, 3, 3); px(66, 3, P.brick, 2, 3); px(69, 3, P.yellow, 2, 3); // little shelf
    rug(px, 38, 41, RUG_ROWS, P.woodDark, P.creamDark, (cx, y) => {
      for (let n = 2; n < 12; n += 3) px(cx - 17, y + n, "#c9a978", 34, 1);
      px(cx - 10, y + 5, P.green, 20, 4); px(cx - 8, y + 6, P.mint, 16, 2);
    });
  } else {
    px(0, BACK_WALL, P.skyLight, ROOM_W, ROOM_H - BACK_WALL);
    for (let y = BACK_WALL + 2; y < ROOM_H; y += 4) for (let x = (y % 8) ? 1 : 3; x < ROOM_W; x += 4) px(x, y, "#b4d9e8");
    backWall(px, "#b8d4e6", P.blue);
    for (let x = 0; x < ROOM_W; x += 4) px(x, 1, "#a9c8de", 2, BACK_WALL - 4);
    windowOnWall(px, 29, P.blue, "#3563a8");
    frame(px, 5, 2, 12, 8, [P.purple, F.lilac, P.white]);
    px(60, 3, P.ink, 10, 7); px(61, 4, P.cream, 8, 5); px(62, 5, P.road, 6, 1); px(62, 7, P.road, 4, 1); // notice board
    rug(px, 38, 41, RUG_ROWS, F.lilacD, P.purple, (cx, y) => {
      px(cx - 17, y + 3, F.lilac, 34, 8); px(cx - 15, y + 4, P.purple, 30, 6); px(cx - 12, y + 5, F.lilac, 24, 4);
      for (let x = cx - 18; x < cx + 18; x += 3) { px(x, y - 1, P.cream, 1, 1); px(x, y + 14, P.cream, 1, 1); }
    });
  }
  roomEdges(px);
}

// ---- furniture (each at its own size; seen from above with fronts in 3/4 view) ----
// Sizes differ by kind: a small pot is 10x15, a bed 22x27. Slots anchor items at their bottom centre.
export const FURN_SIZE = {
  bed: [22, 27], lamp: [9, 24], armchair: [17, 18], plant: [10, 15], monstera: [16, 24], desk: [22, 22],
  bookshelf: [20, 27], fridge: [12, 26], kitchen: [24, 22], guitar: [13, 22], piano: [24, 22],
  pethouse: [18, 17], aquarium: [20, 19], tv: [22, 21], arcade: [14, 26], easel: [14, 24]
};
export const FURNITURE_IDS = Object.keys(FURN_SIZE);
export const FURN_MAX_W = 24;
export const FURN_MAX_H = 27;



function drawFurniture(ctx, id) {
  const px = pen(ctx);
  const k = P.ink;
  if (id === "bed") {
    // headboard, mattress with two pillows, a folded quilt, wooden front rail
    px(0, 0, k, 22, 7); px(1, 1, P.woodDark, 20, 5); px(1, 1, F.woodL, 20, 2); px(3, 3, P.wood, 16, 2);
    px(0, 6, k, 22, 21); px(1, 6, P.white, 20, 19);
    for (const x of [2, 12]) {
      px(x, 8, P.creamDark, 8, 6); px(x + 1, 8, P.white, 6, 4); px(x, 9, P.cream, 1, 3); px(x + 7, 9, P.cream, 1, 3);
      px(x + 1, 12, P.cream, 6, 1); px(x + 2, 9, P.skyLight, 2, 1); corners(ctx, x, 8, 8, 6);
    }
    px(1, 15, P.red, 20, 9); px(1, 15, F.pinkL, 20, 2); px(1, 17, P.brickLight, 20, 1);
    for (let y = 18; y < 24; y += 3) for (let x = 1 + ((y / 3) % 2) * 3; x < 21; x += 6) px(x, y, P.brickDark, 3, 1);
    px(1, 23, P.brickDark, 20, 1);
    px(1, 24, P.woodDark, 20, 2); px(1, 24, P.wood, 20, 1);
    px(1, 26, k, 2, 1); px(19, 26, k, 2, 1);
    corners(ctx, 0, 0, 22, 7);
  } else if (id === "lamp") {
    // fabric shade with a warm glow, brass pole and round foot
    px(2, 0, k, 5, 1); px(1, 1, k, 7, 6); px(0, 3, k, 9, 4);
    px(2, 1, P.cream, 5, 5); px(1, 3, P.cream, 7, 3); px(2, 1, P.white, 2, 3); px(1, 5, P.dusk, 7, 1);
    px(3, 6, P.yellow, 3, 1);
    px(4, 7, k, 1, 14); px(4, 8, P.gold, 1, 12);
    px(1, 20, k, 7, 4); px(2, 21, P.gold, 5, 2); px(2, 21, P.yellow, 3, 1);
    corners(ctx, 1, 20, 7, 4);
  } else if (id === "armchair") {
    // padded back, two round arms, a plump seat cushion and little wooden feet
    px(2, 0, k, 13, 9); px(3, 1, F.teal, 11, 7); px(3, 1, F.tealL, 11, 2); px(5, 3, F.tealD, 1, 4); px(11, 3, F.tealD, 1, 4);
    px(0, 5, k, 5, 11); px(1, 6, F.teal, 3, 9); px(1, 6, F.tealL, 3, 2);
    px(12, 5, k, 5, 11); px(13, 6, F.teal, 3, 9); px(13, 6, F.tealL, 3, 2);
    px(4, 8, k, 9, 7); px(5, 9, F.tealL, 7, 4); px(5, 9, P.white, 2, 1); px(5, 13, F.tealD, 7, 1);
    px(1, 14, F.tealD, 15, 2);
    px(1, 16, k, 2, 2); px(14, 16, k, 2, 2); px(2, 16, P.woodDark, 1, 1); px(14, 16, P.woodDark, 1, 1);
    corners(ctx, 2, 0, 13, 9); corners(ctx, 0, 5, 5, 11); corners(ctx, 12, 5, 5, 11);
  } else if (id === "plant") {
    // small leafy plant in a terracotta pot with a rim
    px(3, 0, P.grassDark, 4, 2); px(1, 2, P.grassDark, 8, 6); px(0, 4, P.grassDark, 3, 3); px(7, 3, P.grassDark, 3, 3);
    px(3, 1, P.green, 3, 3); px(2, 3, P.green, 6, 4); px(1, 5, P.green, 1, 1); px(8, 4, P.green, 1, 1);
    px(3, 2, P.mint, 1, 2); px(6, 4, P.mint, 1, 1); px(2, 5, P.mint, 1, 1); px(5, 3, F.leafD, 1, 4);
    px(1, 8, k, 8, 3); px(2, 9, P.brickLight, 6, 1);
    px(2, 10, k, 6, 5); px(3, 10, P.brick, 4, 4); px(3, 10, P.brickLight, 1, 3); px(3, 13, P.brickDark, 4, 1);
    corners(ctx, 2, 10, 6, 5);
  } else if (id === "monstera") {
    // big split-leaf plant in a white ceramic pot
    const leaf = (x, y, w, h, flip) => {
      px(x, y, F.leafD, w, h); px(x + 1, y + 1, P.green, w - 2, h - 2); px(x + 1, y + 1, P.mint, flip ? 1 : 2, 1);
      for (let n = y + 2; n < y + h - 1; n += 2) px(flip ? x + 1 : x + w - 3, n, F.leafD, 2, 1);
      corners(ctx, x, y, w, h);
    };
    px(7, 6, P.grassDark, 1, 11); px(5, 10, P.grassDark, 1, 7); px(10, 8, P.grassDark, 1, 9);
    leaf(0, 6, 7, 6, false); leaf(9, 3, 7, 7, true); leaf(3, 0, 7, 6, false); leaf(8, 10, 7, 5, true); leaf(1, 12, 6, 5, false);
    px(3, 16, k, 10, 8); px(4, 17, P.white, 8, 6); px(4, 17, P.cream, 8, 1); px(10, 18, P.creamDark, 2, 5); px(4, 20, F.teal, 8, 1);
    corners(ctx, 3, 16, 10, 8);
  } else if (id === "desk") {
    // study desk with a laptop, a lamp and a mug; a rolling chair in front
    px(0, 2, k, 22, 13); px(1, 3, F.woodL, 20, 7); px(1, 3, "#d9a575", 20, 1); px(1, 10, P.wood, 20, 3); px(1, 12, P.woodDark, 20, 1);
    px(1, 15, k, 2, 4); px(19, 15, k, 2, 4);
    px(8, 0, k, 9, 5); px(9, 1, F.night, 7, 3); px(9, 1, P.blue, 7, 2); px(10, 1, P.skyLight, 2, 1);
    px(8, 5, k, 9, 3); px(9, 5, F.steelL, 7, 2); px(10, 6, F.steelD, 5, 1);
    px(2, 0, k, 4, 3); px(3, 0, P.yellow, 2, 2); px(3, 3, k, 2, 3); px(2, 6, k, 4, 1);
    px(18, 5, k, 3, 3); px(18, 5, P.red, 2, 2); px(18, 5, P.white, 1, 1);
    px(7, 14, k, 8, 5); px(8, 15, P.blue, 6, 3); px(8, 15, P.sky, 6, 1);
    px(6, 17, k, 10, 3); px(7, 17, "#3a5fa3", 8, 2);
    px(7, 20, k, 2, 2); px(13, 20, k, 2, 2); px(10, 19, k, 2, 2);
    corners(ctx, 0, 2, 22, 13);
  } else if (id === "bookshelf") {
    // tall bookcase: three shelves of books, a little trophy and a plant on top
    px(0, 2, k, 20, 25); px(1, 3, P.woodDark, 18, 22); px(1, 3, P.wood, 18, 1);
    px(1, 24, P.wood, 18, 2); px(1, 24, F.woodL, 18, 1);
    const colors = [P.red, P.blue, P.yellow, P.green, F.lilac, P.cream, P.brickLight, F.teal];
    for (let row = 0; row < 3; row++) {
      const y = 4 + row * 7;
      px(2, y, "#4a2f22", 16, 6);
      let x = 2;
      let n = row * 3;
      while (x < 18) {
        const w = 1 + ((n * 7) % 3 === 0 ? 1 : 0);
        const h = 4 + ((n * 5) % 3 === 0 ? 1 : 0) - (n % 4 === 3 ? 1 : 0);
        if (n % 6 === 5 && x < 16) { px(x, y + 6 - 3, colors[n % 8], 3, 2); x += 3; n++; continue; } // a lying book
        px(x, y + 6 - h, colors[n % 8], w, h); px(x, y + 6 - h, P.white, 1, 1);
        x += w + (n % 5 === 4 ? 1 : 0);
        n++;
      }
      px(1, y + 6, P.wood, 18, 1);
    }
    px(14, 0, k, 4, 3); px(15, 0, P.gold, 2, 2); // trophy
    px(3, 0, P.grassDark, 4, 2); px(4, 0, P.green, 2, 1); px(3, 2, P.brick, 4, 1); // tiny plant
    corners(ctx, 0, 2, 20, 25);
  } else if (id === "fridge") {
    // two-door fridge with handles and magnets
    px(0, 0, k, 12, 26); px(1, 1, F.steelL, 10, 24); px(1, 1, P.white, 10, 2); px(10, 1, F.steel, 1, 24);
    px(1, 9, k, 10, 1); px(1, 10, P.white, 9, 1);
    px(8, 3, F.steelD, 1, 4); px(8, 12, F.steelD, 1, 7); px(8, 3, k, 1, 1); px(8, 12, k, 1, 1);
    px(2, 4, P.red, 2, 2); px(4, 13, P.yellow, 2, 2); px(2, 16, P.green, 2, 1); px(5, 5, P.blue, 1, 2);
    px(1, 23, F.steelD, 10, 2);
    corners(ctx, 0, 0, 12, 26);
  } else if (id === "kitchen") {
    // tiled splash, counter with two hobs (a pot steaming), a sink, cupboards with an oven door
    px(0, 0, k, 24, 22); px(1, 1, P.white, 22, 4);
    for (let x = 1; x < 23; x += 3) px(x, 1, P.skyLight, 1, 4);
    px(1, 3, P.skyLight, 22, 1);
    px(1, 5, F.steelL, 22, 6); px(1, 5, P.white, 22, 1); px(1, 10, F.steel, 22, 1);
    px(2, 6, k, 4, 3); px(3, 7, P.red, 2, 1); px(7, 6, k, 4, 3); px(8, 7, P.red, 2, 1);
    px(6, 4, k, 6, 4); px(7, 5, F.steelD, 4, 2); px(7, 5, F.steelL, 4, 1); // pot
    px(8, 1, P.white, 1, 2); px(10, 0, P.white, 1, 2); // steam
    px(15, 6, k, 7, 4); px(16, 7, F.water, 5, 2); px(16, 7, P.skyLight, 2, 1); px(18, 4, F.steelD, 1, 3);
    px(1, 11, P.wood, 22, 9); px(1, 11, F.woodL, 22, 1);
    px(2, 13, k, 9, 6); px(3, 14, F.night, 7, 4); px(4, 14, "#ff9a5c", 5, 1); px(3, 12, F.steelD, 7, 1);
    px(12, 12, P.woodDark, 1, 8); px(17, 12, P.woodDark, 1, 8);
    px(14, 15, P.gold, 1, 2); px(19, 15, P.gold, 1, 2);
    px(1, 20, P.woodDark, 22, 1);
    corners(ctx, 0, 0, 24, 22);
  } else if (id === "guitar") {
    // an acoustic guitar on a stand, beside a little practice amp
    px(1, 0, k, 3, 3); px(2, 1, P.woodDark, 1, 1); px(0, 1, k, 1, 1); px(4, 1, k, 1, 1);
    px(1, 3, k, 3, 7); px(2, 3, F.woodL, 1, 7);
    px(0, 9, k, 6, 4); px(1, 10, P.brick, 4, 2);
    px(0, 12, k, 7, 7);
    px(1, 12, P.brick, 5, 6); px(1, 10, P.brick, 4, 3); px(2, 11, P.gold, 3, 6); px(2, 12, P.yellow, 2, 2);
    px(3, 13, k, 1, 2); px(2, 16, k, 3, 1); px(2, 3, P.cream, 1, 1);
    px(0, 19, k, 1, 3); px(5, 19, k, 1, 3); px(1, 20, k, 4, 1);
    px(7, 10, k, 6, 12); px(8, 11, F.night, 4, 10); px(8, 11, "#4a4658", 4, 1); px(9, 9, k, 2, 1);
    for (let y = 14; y < 20; y += 2) px(8 + (y % 4 === 0 ? 1 : 0), y, "#6a6680", 1, 1), px(10 + (y % 4 === 0 ? 1 : 0), y, "#6a6680", 1, 1);
    px(9, 12, P.gold, 1, 1); px(11, 12, P.red, 1, 1);
    corners(ctx, 0, 12, 7, 7); corners(ctx, 7, 10, 6, 12);
  } else if (id === "easel") {
    // a wooden A-frame easel holding a little landscape painting, a paint palette at its foot
    px(6, 0, k, 2, 2); px(6, 0, P.woodDark, 1, 1);
    px(0, 1, k, 14, 12); px(1, 2, "#8ecae6", 12, 10); px(1, 2, "#bde3f2", 12, 3);
    px(9, 3, P.yellow, 2, 2); px(9, 3, "#fff3b0", 1, 1);
    px(1, 8, P.green, 12, 4); px(1, 7, P.green, 5, 1); px(2, 6, P.green, 3, 1); px(7, 8, P.grassDark, 6, 1);
    px(8, 9, P.mint, 2, 1); px(3, 10, P.red, 1, 1); px(11, 10, F.pink, 1, 1);
    px(0, 12, k, 14, 2); px(1, 12, P.woodDark, 12, 1); px(1, 12, F.woodL, 12, 1);
    for (let y = 14; y < 24; y++) {
      const o = Math.floor((y - 14) / 3);
      px(4 - o, y, k, 2, 1); px(4 - o, y, P.wood, 1, 1);
      px(8 + o, y, k, 2, 1); px(9 + o, y, P.wood, 1, 1);
    }
    px(6, 14, k, 2, 8); px(6, 14, P.woodDark, 1, 8);
    px(4, 18, k, 6, 1);
    px(8, 20, k, 6, 4); px(9, 21, P.cream, 4, 2); px(9, 21, P.red, 1, 1); px(11, 21, "#4b7fd1", 1, 1); px(10, 22, P.yellow, 1, 1); px(12, 22, P.green, 1, 1);
    corners(ctx, 8, 20, 6, 4); corners(ctx, 0, 1, 14, 12);
  } else if (id === "piano") {
    // upright piano: lid, sheet music, keys, a padded bench
    px(0, 0, k, 24, 17); px(1, 1, F.pianoBody, 22, 15); px(1, 1, F.pianoL, 22, 2); px(1, 3, k, 22, 1);
    px(8, 0, k, 8, 5); px(9, 1, P.white, 6, 3); px(10, 2, P.road, 4, 1);
    px(2, 5, F.pianoL, 4, 6); px(18, 5, F.pianoL, 4, 6); px(7, 5, F.pianoL, 10, 3);
    px(1, 11, k, 22, 1); px(1, 12, P.white, 22, 3); px(1, 14, P.creamDark, 22, 1);
    for (let x = 2; x < 22; x += 3) { px(x, 12, k, 2, 2); }
    px(19, 3, P.yellow, 1, 2); px(19, 2, "#ffe9a8", 1, 1); // candle
    px(5, 17, k, 14, 5); px(6, 17, P.brick, 12, 2); px(6, 17, P.brickLight, 12, 1); px(6, 19, P.woodDark, 12, 1);
    px(6, 20, k, 2, 2); px(16, 20, k, 2, 2);
    corners(ctx, 0, 0, 24, 17); corners(ctx, 5, 17, 14, 5);
  } else if (id === "pethouse") {
    // wooden pet house with a gable roof, a sleepy cat in the door, a name plate and a food bowl
    for (let y = 0; y < 8; y++) {
      const hw = 2 + y;
      px(9 - hw, y, k, hw * 2, 1);
      if (y > 0) px(10 - hw, y, y % 2 ? P.red : P.brick, hw * 2 - 2, 1);
    }
    px(8, 1, P.brickLight, 2, 1); px(6, 3, P.brickLight, 2, 1); px(11, 5, P.brickLight, 2, 1);
    px(0, 8, k, 18, 1);
    px(2, 9, k, 14, 7); px(3, 9, F.woodL, 12, 6); px(3, 9, P.woodDark, 12, 1); px(3, 14, P.wood, 12, 1);
    px(6, 10, k, 6, 6); px(7, 11, F.night, 4, 5); corners(ctx, 6, 10, 6, 6);
    px(7, 13, P.hair2, 4, 3); px(7, 12, P.hair2, 1, 1); px(10, 12, P.hair2, 1, 1); px(8, 14, k, 1, 1); px(10, 14, k, 1, 1); px(9, 15, P.peach, 1, 1);
    px(13, 11, P.gold, 2, 2); px(4, 11, P.wood, 1, 3);
    px(13, 15, k, 5, 2); px(14, 15, P.blue, 3, 1); px(14, 15, "#b87a4a", 3, 1);
  } else if (id === "aquarium") {
    // glass tank: sand, weed, two fish, bubbles; on a small wooden stand
    px(0, 0, k, 20, 13); px(1, 1, F.water, 18, 11); px(1, 1, P.sky, 18, 3); px(1, 1, P.skyLight, 18, 1);
    px(1, 10, F.sand, 18, 2); px(3, 10, P.creamDark, 2, 1); px(12, 11, P.gold, 2, 1);
    px(3, 5, P.green, 1, 5); px(4, 7, P.green, 1, 3); px(15, 4, P.green, 1, 6); px(16, 6, P.grassDark, 1, 4);
    px(7, 5, "#ff8a3d", 3, 2); px(6, 5, "#ff8a3d", 1, 1); px(6, 6, "#ff8a3d", 1, 1); px(9, 5, k, 1, 1);
    px(11, 8, P.yellow, 3, 1); px(14, 8, P.yellow, 1, 1); px(11, 8, k, 1, 1);
    px(12, 3, P.white, 1, 1); px(13, 1, P.white, 1, 1); px(2, 2, P.white, 1, 3); // bubbles, glint
    px(1, 13, k, 18, 6); px(2, 13, P.wood, 16, 5); px(2, 13, F.woodL, 16, 1); px(9, 14, P.woodDark, 1, 4);
    px(7, 15, P.gold, 1, 1); px(11, 15, P.gold, 1, 1);
    corners(ctx, 0, 0, 20, 13);
  } else if (id === "tv") {
    // flat TV showing a game, on a low cabinet with a console and a controller
    px(0, 0, k, 22, 13); px(1, 1, F.night, 20, 11);
    px(2, 2, P.sky, 18, 5); px(2, 7, P.green, 18, 3); px(2, 7, P.mint, 18, 1);
    px(5, 4, P.white, 3, 1); px(14, 3, P.white, 4, 1); px(9, 5, P.red, 2, 2); px(16, 5, P.yellow, 1, 1);
    px(2, 10, F.night, 18, 1); px(3, 2, "#c9eefc", 1, 1);
    px(10, 12, k, 2, 2);
    px(0, 13, k, 22, 8); px(1, 14, P.wood, 20, 5); px(1, 14, F.woodL, 20, 1); px(11, 15, P.woodDark, 1, 4);
    px(3, 15, k, 6, 3); px(4, 15, P.white, 4, 2); px(4, 16, P.green, 1, 1);
    px(13, 16, k, 6, 2); px(14, 16, P.roadLight, 4, 1); px(14, 16, P.red, 1, 1); px(17, 16, P.blue, 1, 1);
    px(1, 19, P.woodDark, 20, 1);
    corners(ctx, 0, 0, 22, 13);
  } else if (id === "arcade") {
    // tall arcade cabinet: marquee, glowing screen, joystick and buttons
    px(0, 0, k, 14, 26); px(1, 1, F.lilacD, 12, 24); px(1, 1, F.lilac, 2, 24);
    px(1, 1, P.red, 12, 4); px(2, 2, P.yellow, 10, 1); px(4, 3, P.white, 6, 1);
    px(2, 6, k, 10, 7); px(3, 7, F.night, 8, 5); px(4, 8, P.green, 2, 1); px(8, 9, P.red, 2, 2); px(4, 10, P.yellow, 3, 1); px(3, 7, P.blue, 8, 1);
    px(1, 13, k, 12, 4); px(2, 14, P.cream, 10, 2);
    px(3, 13, k, 2, 2); px(3, 12, P.red, 2, 1); px(7, 14, P.blue, 1, 1); px(9, 14, P.yellow, 1, 1); px(11, 14, P.green, 1, 1);
    px(5, 19, k, 4, 3); px(6, 20, P.gold, 2, 1);
    px(1, 24, k, 12, 1);
    corners(ctx, 0, 0, 14, 26);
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
  if (type === "noise") { px(0, 2, P.purple, 2, 3); px(2, 1, P.purple, 1, 5); px(3, 0, P.purple, 1, 7); px(5, 1, P.red); px(6, 0, P.red); px(5, 3, P.red, 2, 1); px(5, 5, P.red); px(6, 6, P.red); }
  if (type === "rent") { px(1, 2, P.gold, 4, 5); px(0, 3, P.gold, 1, 3); px(2, 3, P.yellow, 1, 3); px(5, 0, P.red); px(4, 1, P.red, 3, 1); px(5, 2, P.red, 1, 3); }
}

function drawWish(ctx, wish) {
  const px = pen(ctx);
  if (wish === "cozy") { px(1, 0, P.brick, 5, 3); px(0, 2, P.brickDark, 1, 4); px(6, 2, P.brickDark, 1, 4); px(1, 3, P.brickLight, 5, 2); px(1, 5, P.brickDark, 5, 1); px(1, 6, P.woodDark); px(5, 6, P.woodDark); }
  if (wish === "green") { px(3, 0, P.green, 3, 1); px(2, 1, P.green, 4, 2); px(1, 3, P.green, 4, 2); px(1, 5, P.grassDark, 2, 1); px(0, 6, P.grassDark); px(3, 2, P.grassDark, 1, 2); }
  if (wish === "quiet") { px(2, 0, P.yellow, 3, 1); px(1, 1, P.yellow, 2, 5); px(2, 6, P.yellow, 3, 1); px(5, 5, P.yellow); px(5, 1, P.yellow); }
  if (wish === "music") { px(2, 0, P.purple, 4, 1); px(5, 0, P.purple, 1, 5); px(2, 0, P.purple, 1, 6); px(0, 5, P.purple, 3, 2); px(4, 4, P.purple, 2, 2); }
  if (wish === "kitchen") { px(0, 2, P.roadLight, 7, 1); px(1, 3, P.roadLight, 5, 3); px(1, 6, P.road, 5, 1); px(3, 0, P.road, 1, 2); px(0, 3, P.road); px(6, 3, P.road); }
  if (wish === "fun") { px(1, 1, P.ink, 5, 1); px(0, 2, P.ink, 7, 4); px(1, 2, P.roadLight, 5, 3); px(1, 3, P.ink, 1, 1); px(0, 6, P.ink, 2, 1); px(5, 6, P.ink, 2, 1); px(4, 3, P.red); px(5, 2, P.blue); px(2, 2, P.ink, 1, 3); px(1, 3, P.ink, 3, 1); }
  if (wish === "pet") { px(2, 3, P.woodDark, 3, 3); px(1, 6, P.woodDark, 1, 1); px(0, 1, P.woodDark, 2, 2); px(5, 1, P.woodDark, 2, 2); px(2, 0, P.woodDark, 1, 2); px(4, 0, P.woodDark, 1, 2); }
}

// Neighbour icons (9x9 with outline): a heart (they get on) and a lightning bolt (they clash).
function drawRelation(ctx, rel) {
  const rows = rel === "like"
    ? [".kk.kk...", "krrkrrk..", "krwrrrk..", "krrrrrk..", ".krrrk...", "..krk....", "...k....."].map((r) => r.slice(0, 7))
    : ["...kkk", "..kyyk", ".kyyk.", "kyyyyk", "kkyyk.", ".kyk..", ".kk...", "kk....", "k....."];
  const color = { k: P.ink, r: P.red, w: P.white, y: P.yellow };
  const ox = rel === "like" ? 1 : 1;
  const oy = rel === "like" ? 1 : 0;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (color[ch]) { ctx.fillStyle = color[ch]; ctx.fillRect(ox + x, oy + y, 1, 1); } }));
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
      const { canvas, ctx } = makeCanvas(FURN_SIZE[id][0], FURN_SIZE[id][1]);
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
    for (const type of ["leak", "light", "wifi", "rent", "noise"]) {
      const { canvas, ctx } = makeCanvas(7, 7);
      drawComplaint(ctx, type);
      sprites.complaints[type] = canvas;
    }
    for (const wish of ["quiet", "pet", "kitchen", "music", "green", "cozy", "fun"]) {
      const { canvas, ctx } = makeCanvas(7, 7);
      drawWish(ctx, wish);
      sprites.wishes[wish] = canvas;
    }
    sprites.relations = {};
    for (const rel of ["like", "dislike"]) {
      const { canvas, ctx } = makeCanvas(9, 9);
      drawRelation(ctx, rel);
      sprites.relations[rel] = canvas;
    }
  });
  for (let i = 0; i < steps.length; i++) {
    steps[i]();
    if (onProgress) onProgress((i + 1) / steps.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return sprites;
}
