import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const config = JSON.parse(await readFile(new URL("../game_config.json", import.meta.url), "utf8"));
const start = html.indexOf("/* map:start */");
const end = html.indexOf("/* map:end */");
assert.ok(start !== -1 && end > start, "missing map block markers");
const context = vm.createContext({});
vm.runInContext(`${html.slice(start, end)}\nglobalThis.api = { MAP_HALF_WORLD, MAP_PLAYER_LIMIT, MAP_SPAWN_LIMIT, MAP_CART_LIMIT, MAP_SPAWN_AREAS, spawnLayoutNeedsMigration };`, context);
const api = context.api;
const areas = Array.from(api.MAP_SPAWN_AREAS).map((a) => ({ x: a.x, z: a.z }));

// Limits nest inside each other: pads < player < cart < fence.
assert.equal(api.MAP_HALF_WORLD % 6, 0, "fence posts every 6 units must land on both corners");
assert.ok(api.MAP_SPAWN_LIMIT < api.MAP_PLAYER_LIMIT && api.MAP_PLAYER_LIMIT < api.MAP_CART_LIMIT && api.MAP_CART_LIMIT < api.MAP_HALF_WORLD);

// Nine pads, all inside the limit, never closer than the minimum spacing.
assert.equal(areas.length, 9);
const minimumSpacing = config.map.minimumSpawnSpacing;
for (let i = 0; i < areas.length; i++) {
  assert.ok(Math.abs(areas[i].x) <= api.MAP_SPAWN_LIMIT && Math.abs(areas[i].z) <= api.MAP_SPAWN_LIMIT, `pad ${i + 1} inside the yard`);
  for (let j = i + 1; j < areas.length; j++) {
    assert.ok(Math.hypot(areas[i].x - areas[j].x, areas[i].z - areas[j].z) >= minimumSpacing, `pads ${i + 1} and ${j + 1} keep the spacing`);
  }
}
// The cart parks about 6.6 units beside the widest pile: it must still fit.
const farthest = Math.max(...areas.map((a) => Math.max(Math.abs(a.x), Math.abs(a.z))));
assert.ok(farthest + 6.6 <= api.MAP_CART_LIMIT, "cart park stays inside the yard");

// game_config.json matches the code.
assert.equal(config.map.size, api.MAP_HALF_WORLD * 2);
assert.deepEqual(config.spawnAreas, areas, "game_config.json uses the same 3 x 3 grid");

// Old-map configs are replaced, new ones are kept.
assert.equal(api.spawnLayoutNeedsMigration([{ x: 0, z: 0 }, { x: -42, z: -42 }, { x: 0, z: -42 }, { x: 42, z: -42 }, { x: -42, z: 0 }, { x: 42, z: 0 }, { x: -42, z: 42 }, { x: 0, z: 42 }, { x: 42, z: 42 }]), true);
assert.equal(api.spawnLayoutNeedsMigration(areas), false);
assert.equal(api.spawnLayoutNeedsMigration(areas.slice(0, 5)), true);
assert.equal(api.spawnLayoutNeedsMigration(null), true);

// No clamp or size from the old 150 x 150 world is left in the code.
for (const leftover of ["-68, 68", "-69, 69) * 10", "PlaneGeometry(150, 150)", "const fenceLine = 72", "const MAP_HALF = 75"]) {
  assert.ok(!html.includes(leftover), `leftover from the old map: ${leftover}`);
}
assert.match(html, /function buildScenery\(yard, material\)/);
assert.match(html, /windmillBlades\.rotation\.z \+= dt/, "windmill sails turn");
assert.match(html, /function createStaticBatch\(\)/, "scenery is batched");
assert.match(html, /resolveStaticObstacles\(nextX, nextZ, staticObstacles/, "player movement uses the static obstacles");
assert.match(html, /userData\.minTier = minTier/, "decoration batches carry the tier that shows them");
assert.ok(!/makeBox\(scene, 0\.28/.test(html), "fence posts are no longer separate meshes");

// Static props block the player.
const collide = vm.createContext({});
vm.runInContext(`${html.slice(html.indexOf("/* collide:start */"), html.indexOf("/* collide:end */"))}\nglobalThis.api = { resolveStaticObstacles };`, collide);
const resolve = collide.api.resolveStaticObstacles;
const props = [{ type: "circle", x: 0, z: 0, r: 1 }, { type: "box", x: 10, z: 0, hw: 2, hd: 1 }];
let hit = resolve(5, 5, props, 0.5);
assert.deepEqual([hit.x, hit.z, hit.collided], [5, 5, false], "open ground is untouched");
hit = resolve(0.5, 0, props, 0.5);
assert.ok(hit.collided && Math.abs(hit.x - 1.5) < 1e-9 && Math.abs(hit.z) < 1e-9, "circle pushes out to radius + clearance");
hit = resolve(7.8, 0, props, 0.5);
assert.ok(hit.collided && Math.abs(hit.x - 7.5) < 1e-9, "box pushes out from the left face");
hit = resolve(11.8, 0.2, props, 0.5);
assert.ok(hit.collided && Math.abs(hit.x - 12.5) < 1e-9, "a point inside the box leaves through the nearest side");
hit = resolve(12.1, 1.1, props, 0.5);
assert.ok(hit.collided && Math.abs(Math.hypot(hit.x - 12, hit.z - 1) - 0.5) < 1e-9, "box corners are rounded by the clearance");
hit = resolve(0, 0, props, 0.5);
assert.ok(hit.collided && Math.hypot(hit.x, hit.z) >= 1.5 - 1e-9, "the exact centre still gets pushed out");

// The camera: height-aware push-out and the segment clip that pulls it in front of a wall.
vm.runInContext(`${html.slice(html.indexOf("/* collide:start */"), html.indexOf("/* collide:end */"))}\nglobalThis.api2 = { resolveStaticObstacles, clipSegmentToObstacles };`, collide);
const { resolveStaticObstacles: resolveWithHeight, clipSegmentToObstacles: clip } = collide.api2;
const tall = [{ type: "circle", x: 0, z: 0, r: 1, top: 5 }, { type: "box", x: 10, z: 0, hw: 2, hd: 1, top: 4 }];
assert.ok(resolveWithHeight(0.5, 0, tall, 0.5, 2).collided, "below the top an obstacle blocks the camera");
assert.ok(!resolveWithHeight(0.5, 0, tall, 0.5, 6).collided, "above the top it does not");
assert.ok(resolveWithHeight(0.5, 0, tall, 0.5).collided, "no height given: always blocks (the player)");
let cut = clip(-5, 0, 5, 0, tall, 0.5);
assert.ok(Math.abs(cut.t - 0.35) < 1e-9 && cut.obstacle === tall[0], "segment stops at the circle grown by the margin");
cut = clip(0, 0, 20, 0, [tall[1]], 0.5);
assert.ok(Math.abs(cut.t - 0.375) < 1e-9 && cut.obstacle === tall[1], "segment stops at the box grown by the margin");
cut = clip(0, 5, 20, 5, tall, 0.5);
assert.deepEqual([cut.t, cut.obstacle], [1, null], "a segment that misses is free");
cut = clip(0.2, 0, 5, 0, tall, 0.5);
assert.deepEqual([cut.t, cut.obstacle], [1, null], "a segment starting inside an obstacle is not blocked by it");
cut = clip(-1.2, 0, -6, 0, [tall[0]], 0.5);
assert.deepEqual([cut.t, cut.obstacle], [1, null], "walking away from a circle you stand next to is free");
cut = clip(-1.2, 0, 4, 0, [tall[0]], 0.5);
assert.ok(cut.obstacle === tall[0] && Math.abs(cut.t - (0.2 / 5.2)) < 1e-9, "hugging a circle: the view is cut at its bare surface");
cut = clip(7.8, 0, 14, 0, [tall[1]], 0.5);
assert.ok(cut.obstacle === tall[1] && Math.abs(cut.t - (0.2 / 6.2)) < 1e-9, "hugging a box: the view is cut at its bare face");
cut = clip(0, 0, 20, 0, [tall[0], tall[1]], 0.5);
assert.ok(cut.obstacle === tall[1] || cut.t < 1, "the nearest of several obstacles wins");
cut = clip(5, 0, -5, 0, [tall[0]], 0.5);
assert.ok(Math.abs(cut.t - 0.35) < 1e-9, "works in the other direction too");

// The moving models are merged, the camera is kept out of the barn.
assert.match(html, /function mergeStaticMeshes\(root, keep, unify\)/, "static parts are merged");
assert.match(html, /mergeStaticMeshes\(characterModel, new Set\(\[leftLegPivot/, "the character is baked");
assert.match(html, /mergeStaticMeshes\(cartRoot, new Set\(\[\.\.\.cartWheels, cartLoadGroup, \.\.\.Object\.values\(cartLevelGroups\)\]\), null\)/, "the cart is baked, apart from the wheels, the load and the level groups");
assert.match(html, /clipSegmentToObstacles\(target\.x, target\.z, desired\.x, desired\.z, cameraBlockers/, "the camera is pulled in front of walls");

console.log("map: nested limits, 3 x 3 pad grid, config match, old-config migration and scenery wiring passed");
