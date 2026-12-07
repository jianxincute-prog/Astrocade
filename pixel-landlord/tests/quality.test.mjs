import test from "node:test";
import assert from "node:assert/strict";
import {
  QUALITY, probeQuality, adaptQuality, nextQualitySetting, validSetting, pushCapped, canFlash, medianFrame
} from "../src/quality.js";
import { LEAD, BASS, STEPS, noteFreq, stepTime } from "../src/music.js";

test("quality tiers cap particles at 30 / 80 / 160 and turn clouds off on Low", () => {
  assert.equal(QUALITY.low.particles, 30);
  assert.equal(QUALITY.mid.particles, 80);
  assert.equal(QUALITY.high.particles, 160);
  assert.equal(QUALITY.low.clouds, 0);
  assert.ok(QUALITY.mid.clouds > 0 && QUALITY.high.clouds > QUALITY.mid.clouds);
});

test("FPS probe picks a level", () => {
  assert.equal(probeQuality(1000 / 30), "low");
  assert.equal(probeQuality(1000 / 48), "mid");
  assert.equal(probeQuality(1000 / 60, { cores: 8 }), "high");
  assert.equal(probeQuality(1000 / 60, { cores: 2 }), "mid");
  assert.equal(probeQuality(1000 / 60, { memory: 2 }), "low");
  assert.equal(medianFrame([16, 17, 500, 16, 2000]), 17);
  assert.equal(medianFrame([]), 16.7);
});

test("auto steps down only when slow", () => {
  assert.equal(adaptQuality("high", 50), "high");
  assert.equal(adaptQuality("high", 30), "mid");
  assert.equal(adaptQuality("mid", 30), "low");
  assert.equal(adaptQuality("low", 10), "low");
});

test("settings cycle and validation", () => {
  assert.deepEqual(["auto", "low", "mid", "high"].map(nextQualitySetting), ["low", "mid", "high", "auto"]);
  assert.equal(validSetting("ultra"), "auto");
  assert.equal(validSetting("low"), "low");
});

test("capped lists and screen-safe flashes", () => {
  const list = [];
  for (let i = 0; i < 50; i++) pushCapped(list, i, 30);
  assert.equal(list.length, 30);
  assert.equal(list[0], 20);
  assert.equal(canFlash(1, 0.8), false);
  assert.equal(canFlash(1.2, 0.8), true);
  // at most 3 flashes in any second when flashes are requested every frame
  let last = -9;
  let count = 0;
  for (let t = 0; t < 1; t += 1 / 60) if (canFlash(t, last)) { last = t; count++; }
  assert.ok(count <= 3, "flashes " + count);
});

test("music loop data", () => {
  assert.equal(LEAD.length, 64);
  assert.equal(BASS.length, STEPS);
  assert.equal(BASS[0], 48);
  assert.equal(BASS[6 * 8 + 4], 43); // bar 7 turns to G halfway
  assert.equal(Math.round(noteFreq(69)), 440);
  assert.ok(stepTime(true) < stepTime(false));
});
