import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = source.indexOf("function resolveCartCollisionXZ(");
assert.notEqual(start, -1, "missing production cart collision resolver");
const open = source.indexOf("{", start);
let depth = 0;
let end = -1;
for (let i = open; i < source.length; i++) {
  if (source[i] === "{") depth++;
  if (source[i] === "}" && --depth === 0) { end = i + 1; break; }
}
assert.notEqual(end, -1, "unclosed cart collision resolver");
assert.match(source, /if \(cartRoot && !cartFollowing\) \{[\s\S]{0,700}resolveCartCollisionXZ\(/,
  "the player should collide with the parked cart but be free to pull it while following");
assert.match(source, /collision\.collided && !cartCollisionLastFrame\) playHaptic\("tap"\)/,
  "cart contact should give one light physical feedback beat");
const context = vm.createContext({});
vm.runInContext(`${source.slice(start, end)}\nglobalThis.resolve = resolveCartCollisionXZ;`, context);
const resolve = context.resolve;

const clear = resolve(4, 0, 0, 0, 0);
assert.equal(clear.collided, false, "players can move freely outside the cart footprint");
assert.equal(clear.x, 4);
assert.equal(clear.z, 0);

const centerHit = resolve(0, 0, 0, 0, 0);
assert.equal(centerHit.collided, true, "the cart blocks movement through its body");
assert.ok(Math.abs(centerHit.x) <= 1e-9);
assert.ok(Math.abs(centerHit.z) >= 1.42, "contact keeps the player outside the cart plus shoulder clearance");

const sideHit = resolve(2.1, 0, 0, 0, 0);
assert.equal(sideHit.collided, true);
assert.ok(sideHit.x >= 2.43, "side contact resolves on the nearest body edge");

const yaw = Math.PI / 4;
const localX = 0.3;
const localZ = 0.2;
const worldX = Math.cos(yaw) * localX + Math.sin(yaw) * localZ;
const worldZ = -Math.sin(yaw) * localX + Math.cos(yaw) * localZ;
const rotatedHit = resolve(worldX, worldZ, 0, 0, yaw);
assert.equal(rotatedHit.collided, true, "collision follows the rotated cart footprint");
const resolvedDx = rotatedHit.x;
const resolvedDz = rotatedHit.z;
const resolvedLocalX = Math.cos(yaw) * resolvedDx - Math.sin(yaw) * resolvedDz;
const resolvedLocalZ = Math.sin(yaw) * resolvedDx + Math.cos(yaw) * resolvedDz;
assert.ok(Math.abs(resolvedLocalX) >= 2.43 || Math.abs(resolvedLocalZ) >= 1.42,
  "rotated contact is pushed outside the expanded cart bounds");

console.log("cart-collision: clear movement, body blocking, shoulder clearance and rotated bounds passed");
