import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = source.indexOf("function grabberCyclePose(");
assert.notEqual(start, -1, "missing production grabber cycle");
const open = source.indexOf("{", start);
let depth = 0;
let end = -1;
for (let i = open; i < source.length; i++) {
  if (source[i] === "{") depth++;
  if (source[i] === "}" && --depth === 0) { end = i + 1; break; }
}
assert.notEqual(end, -1, "unclosed grabber cycle");
const context = vm.createContext({});
vm.runInContext(`${source.slice(start, end)}\nglobalThis.pose = grabberCyclePose;`, context);
const pose = context.pose;

const openGrab = pose("pickup", 0);
const reaching = pose("pickup", 0.2);
const clamped = pose("pickup", 0.52);
const lifted = pose("pickup", 0.78);
const ready = pose("pickup", 1);
assert.ok(openGrab.jawOpen > 0.3, "grabber opens before reaching");
assert.ok(reaching.armX < 0, "left arm reaches forward");
assert.ok(clamped.jawOpen < 0.02, "jaws close at the pinch beat");
assert.ok(lifted.jawOpen < 0.02, "jaws stay closed while lifting");
assert.ok(ready.wristX < 0.21 && ready.wristX > 0.19, "wrist returns to carry pose");
assert.ok(ready.armX > -0.2 && ready.armX < -0.14, "arm retracts to carry pose");

const depositReach = pose("store", 0.2);
const release = pose("store", 0.66);
const returnPose = pose("store", 1);
assert.ok(depositReach.armX < -0.5, "arm reaches toward storage");
assert.ok(release.jawOpen > 0.15, "jaws open to release the item");
assert.ok(returnPose.jawOpen > 0.13 && returnPose.jawOpen < 0.15, "jaws return to idle opening");
assert.ok(returnPose.armX > -0.15 && returnPose.wristX < 0.09, "arm and wrist return to rest");
assert.deepEqual(JSON.parse(JSON.stringify(pose("pickup", -2))), JSON.parse(JSON.stringify(openGrab)));
console.log("grabber-cycle: reach, pinch, lift, release and return phases passed");
