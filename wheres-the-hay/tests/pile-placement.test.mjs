import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const config = JSON.parse(await readFile(new URL("../game_config.json", import.meta.url), "utf8"));
function between(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  assert.ok(start !== -1 && end > start, `missing ${startMarker}`);
  return html.slice(start, end);
}
const plain = (value) => JSON.parse(JSON.stringify(value));

const ctx = vm.createContext({});
vm.runInContext(`${between("/* map:start */", "/* map:end */")}\n${between("/* collide:start */", "/* collide:end */")}\nglobalThis.api = { safePileCenter, MAP_PILE_CLEARANCE, MAP_SPAWN_LIMIT, MAP_SPAWN_AREAS };`, ctx);
const g = ctx.api;

// The yard's solid props as built by buildScenery / createNpc: barn, hay bales, windmill, oak, barrels, bench and Bu Rini.
const obstacles = [
  { type: "box", x: 0, z: 30.4, hw: 3.772, hd: 2.542 },
  { type: "circle", x: 5.9, z: 28.9, r: 0.95 }, { type: "circle", x: 5.9, z: 31.1, r: 0.95 }, { type: "circle", x: 7.4, z: 30, r: 0.95 },
  { type: "circle", x: -29.5, z: 29.5, r: 2.5 }, { type: "circle", x: 29.5, z: 29.5, r: 1.3 },
  { type: "circle", x: -6.372, z: -8.277, r: 0.8 }, { type: "circle", x: -5.5, z: -8.5, r: 0.8 }, { type: "circle", x: -4.628, z: -8.723, r: 0.8 },
  { type: "circle", x: -31, z: -3.5, r: 0.6 }, { type: "circle", x: -31.6, z: -1.6, r: 0.6 }, { type: "circle", x: -30.2, z: -2.4, r: 0.6 },
  { type: "circle", x: -9.6, z: -6.4, r: 0.7 }
];
function edgeDistance(o, x, z) {
  if (o.type === "box") {
    const nx = Math.max(o.x - o.hw, Math.min(o.x + o.hw, x));
    const nz = Math.max(o.z - o.hd, Math.min(o.z + o.hd, z));
    return Math.hypot(x - nx, z - nz);
  }
  return Math.hypot(x - o.x, z - o.z) - o.r;
}
const nearest = (x, z) => Math.min(...obstacles.map((o) => edgeDistance(o, x, z)));
const spot = (x, z) => plain(g.safePileCenter(x, z, obstacles, g.MAP_PILE_CLEARANCE, g.MAP_SPAWN_LIMIT));

// The nine default pads are already clear: nothing moves.
for (const area of g.MAP_SPAWN_AREAS) assert.deepEqual(spot(area.x, area.z), { x: area.x, z: area.z }, `pad ${area.x},${area.z} stays`);
assert.deepEqual(plain(config.spawnAreas), plain(g.MAP_SPAWN_AREAS), "config and code pads agree");

// A pile saved or dragged onto a building is moved clear of it, even from the middle of the barn.
for (const [x, z] of [[0, 28], [0, 30.4], [2, 27.9], [-3, 31], [6, 29], [-29.5, 29.5], [29, 28], [-9.6, -6.4], [-5.5, -8.5], [0, 28.0]]) {
  const moved = spot(x, z);
  assert.ok(nearest(moved.x, moved.z) >= g.MAP_PILE_CLEARANCE - 0.05, `(${x},${z}) -> (${moved.x.toFixed(2)},${moved.z.toFixed(2)}) is clear of every prop`);
  assert.ok(Math.abs(moved.x) <= g.MAP_SPAWN_LIMIT && Math.abs(moved.z) <= g.MAP_SPAWN_LIMIT, "and inside the yard");
}
// The barn pad's old spot (0, 28) ends up just south of the barn.
assert.ok(spot(0, 28).z <= 30.4 - 2.542 - g.MAP_PILE_CLEARANCE + 0.05, "the pile ends up south of the barn");

// Every point of the playable pad range ends clear and a second pass changes nothing.
let worst = Infinity;
for (let x = -28; x <= 28; x += 2) {
  for (let z = -28; z <= 28; z += 2) {
    const once = spot(x, z);
    worst = Math.min(worst, nearest(once.x, once.z));
    assert.deepEqual(spot(once.x, once.z), once, "idempotent");
  }
}
assert.ok(worst >= g.MAP_PILE_CLEARANCE - 0.3, `the closest any pile centre gets to a prop is ${worst.toFixed(2)}`);

// Wiring: play uses the cleared pads and saved piles are cleared on load; the editor shows the pads as set.
assert.match(html, /return isEditMode \? \{ x, z \} : clearPileSpot\(x, z\);/, "play clears the pads, the editor does not");
assert.match(html, /const savedSpot = clearPileSpot\(/, "a saved pile is moved off buildings when loaded");
assert.match(html, /function clearPileSpot\(x, z\) \{\s*return safePileCenter\(x, z, staticObstacles, MAP_PILE_CLEARANCE, MAP_SPAWN_LIMIT\);/, "the helper uses the real obstacle list");

console.log("pile placement: default pads clear, buildings never hold a pile, saved piles moved, wiring passed");
