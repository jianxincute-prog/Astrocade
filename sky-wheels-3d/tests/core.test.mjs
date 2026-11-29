import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRng,
  generateNextSegment,
  getMaxSafeGap,
  FTUE_GAP,
  FRAGILE_DELAY,
  WIND_STRENGTH,
  FTUE_SEGMENT_COUNT,
  MIN_CLEAR_LANE,
  WHEELCHAIR_WIDTH,
} from '../src/courseGenerator.js';
import { cleanRank, prepareRows, rankOutsideList } from '../src/leaderboard.js';
import {
  CHECKPOINT_INTERVAL,
  MISSIONS_PER_DAY,
  REVIVE_COST,
  SKINS,
  applyRunStats,
  buySkin,
  claimMission,
  claimableCount,
  dayKey,
  ensureMissions,
  generateMissions,
  normalizeProgress,
} from '../src/progression.js';
import {
  DEFAULT_LANG,
  LANGS,
  LANG_NAMES,
  STRINGS,
  createI18n,
  isRtl,
  translate,
} from '../src/i18n.js';
import {
  AUTO_DOWNGRADE_FPS,
  QUALITY_PRESETS,
  TIERS,
  createFpsMonitor,
  detectInitialTier,
  isValidSetting,
  stepDown,
} from '../src/quality.js';
import {
  windPushAt,
  computeTargetSpeed,
  computeSteering,
  computeScore,
  evaluateSegmentSupport,
} from '../src/physicsMath.js';

test('Course generator produces 100 passable segments with safe gaps and clear lanes', () => {
  const rng = createRng(42);
  let zStart = 0;
  let xCursor = 0;

  for (let i = 0; i < 100; i++) {
    const { segment, nextZ, nextX } = generateNextSegment({
      index: i,
      zStart,
      xCursor,
      baseWidth: 5.2,
      baseSpeed: 14,
      gravity: 26,
      obstacleDensity: 0.8,
      rng,
    });

    assert.ok(segment.width >= WHEELCHAIR_WIDTH * 1.8, `Segment ${i} too narrow: ${segment.width}`);
    assert.ok(segment.length >= 10, `Segment ${i} too short`);
    assert.ok(nextZ < zStart, `Segment ${i} must advance along -Z`);

    if (segment.gapAfter > 0) {
      const maxGap = getMaxSafeGap(24, 13.5, 26);
      assert.ok(segment.gapAfter <= maxGap + 0.01, `Gap too wide: ${segment.gapAfter}`);
    }

    for (const obs of segment.obstacles) {
      if (obs.kind !== 'spinner') {
        const obsDiameter = obs.radius * 2;
        assert.ok(
          segment.width - obsDiameter >= MIN_CLEAR_LANE * 0.85,
          `Obstacle leaves too little room on segment ${i}`
        );
      }
    }

    zStart = nextZ;
    xCursor = nextX;
  }
});

test('Physics math computes speed, steering, score, and ramp support accurately', () => {
  const s1 = computeTargetSpeed({ baseSpeed: 14, maxSpeed: 26, distance: 0 });
  const s2 = computeTargetSpeed({ baseSpeed: 14, maxSpeed: 26, distance: 900, isBoosting: true });
  assert.equal(s1, 14);
  assert.ok(s2 > 26);

  const steer = computeSteering({ steerInput: 1, lateralSpeed: 10, currentTilt: 0, dt: 0.1 });
  assert.equal(steer.vx, 10);
  assert.ok(steer.tilt < 0);

  assert.equal(computeScore({ distance: 120.7, coins: 3, airBonus: 12.4 }), 120 + 45 + 12);

  const rampSeg = {
    x: 0,
    y: 0,
    z: -10,
    width: 5,
    length: 14,
    rampAngle: 0.22,
    movingAmp: 0,
    movingSpeed: 0,
    phase: 0,
  };
  const backSupport = evaluateSegmentSupport(rampSeg, 0, -4, 0);
  const frontSupport = evaluateSegmentSupport(rampSeg, 0, -16, 0);
  assert.equal(backSupport.supported, true);
  assert.equal(frontSupport.supported, true);
  assert.ok(frontSupport.surfaceY > backSupport.surfaceY);

  const offSide = evaluateSegmentSupport(rampSeg, 4.5, -10, 0);
  assert.equal(offSide.supported, false);
});

test('FTUE segments are wide, obstacle-free, and the single gap needs a jump but is safe', () => {
  let zStart = 8;
  let xCursor = 0;
  let gaps = 0;
  for (let i = 0; i < FTUE_SEGMENT_COUNT; i++) {
    const { segment, nextZ, nextX } = generateNextSegment({ index: i, zStart, xCursor, ftue: true });
    assert.ok(segment.width >= 6, `FTUE segment ${i} too narrow`);
    assert.equal(segment.obstacles.length, 0);
    assert.equal(segment.movingAmp, 0);
    if (segment.gapAfter > 0) {
      gaps++;
      assert.equal(segment.gapAfter, FTUE_GAP);
      assert.ok(FTUE_GAP > 14 * 0.27, 'gap must be too wide to cross without jumping');
      assert.ok(FTUE_GAP <= getMaxSafeGap(14, 13.5, 26));
    }
    zStart = nextZ;
    xCursor = nextX;
  }
  assert.equal(gaps, 1);
  const after = generateNextSegment({ index: FTUE_SEGMENT_COUNT, zStart, xCursor, ftue: true, rng: createRng(1) });
  assert.ok(after.segment.type);
});

test('ftue=false keeps the original index<2 straight behaviour', () => {
  const { segment } = generateNextSegment({ index: 0, zStart: 8, xCursor: 0, rng: createRng(3) });
  assert.equal(segment.type, 'straight');
});

test('Quality presets get strictly cheaper from high to low', () => {
  const [low, mid, high] = TIERS.map((t) => QUALITY_PRESETS[t]);
  assert.ok(low.pixelRatio <= mid.pixelRatio && mid.pixelRatio <= high.pixelRatio);
  assert.ok(low.clouds < mid.clouds && mid.clouds < high.clouds);
  assert.equal(low.shadows, false);
  assert.ok(mid.shadowMapSize < high.shadowMapSize);
  assert.ok(low.particleScale < high.particleScale);
});

test('stepDown walks high -> mid -> low and stops at low', () => {
  assert.equal(stepDown('high'), 'mid');
  assert.equal(stepDown('mid'), 'low');
  assert.equal(stepDown('low'), 'low');
  assert.ok(isValidSetting('auto') && isValidSetting('mid') && !isValidSetting('ultra'));
});

test('detectInitialTier maps device hints to a tier', () => {
  assert.equal(detectInitialTier({ isTouch: false, cores: 12, memory: 8 }), 'high');
  assert.equal(detectInitialTier({ isTouch: true, cores: 8, memory: 6 }), 'mid');
  assert.equal(detectInitialTier({ isTouch: true, cores: 4, memory: 4 }), 'low');
  assert.equal(detectInitialTier({ isTouch: false, cores: 8, memory: 2 }), 'low');
  assert.equal(detectInitialTier({}), 'high');
});

test('FPS monitor ignores warm-up, reports average once, and can be reset', () => {
  const m = createFpsMonitor({ warmupSec: 0.5, windowSec: 1 });
  let result = null;
  // Hitches inside the 0.5s warm-up must not count.
  for (let i = 0; i < 2; i++) assert.equal(m.push(0.2), null);
  for (let i = 0; i < 200 && result === null; i++) result = m.push(1 / 30);
  assert.ok(result !== null);
  assert.ok(Math.abs(result - 30) < 0.5, `expected ~30fps, got ${result}`);
  assert.ok(result < AUTO_DOWNGRADE_FPS);
  assert.equal(m.push(1 / 30), null, 'reports only once');
  m.reset();
  assert.equal(m.isDone, false);
});

test('i18n: English, Indonesian and Arabic are supported, English is the default', () => {
  assert.deepEqual([...LANGS].sort(), ['ar', 'en', 'id']);
  assert.equal(DEFAULT_LANG, 'en');
  assert.equal(createI18n().lang, 'en');
  assert.equal(createI18n('xx').lang, 'en');
  for (const l of LANGS) assert.ok(LANG_NAMES[l]);
});

test('i18n: every language defines exactly the same keys, with the same placeholders', () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(STRINGS[l]).sort(), enKeys, `${l} keys differ from en`);
    for (const k of enKeys) {
      assert.ok(STRINGS[l][k].trim().length > 0, `${l}.${k} is empty`);
      const ph = (str) => (str.match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(STRINGS[l][k]), ph(STRINGS.en[k]), `${l}.${k} placeholders differ`);
    }
  }
});

test('i18n: translate fills placeholders, falls back to English, then to the key; only Arabic is RTL', () => {
  assert.equal(translate('en', 'best', { n: 120 }), 'BEST: 120');
  assert.equal(translate('id', 'best', { n: 5 }), 'TERBAIK: 5');
  assert.ok(translate('ar', 'best', { n: 7 }).endsWith('7'));
  assert.equal(translate('en', 'no_such_key'), 'no_such_key');
  assert.equal(translate('xx', 'play'), 'PLAY');
  assert.equal(translate('en', 'best'), 'BEST: {n}');
  assert.ok(isRtl('ar') && !isRtl('en') && !isRtl('id'));
  const i = createI18n('ar');
  assert.equal(i.rtl, true);
  i.set('id');
  assert.equal(i.t('play'), 'MAIN');
  assert.equal(i.rtl, false);
});

test('skins: 6 skins, classic is free, prices run 100-1500 and ascend', () => {
  assert.equal(SKINS.length, 6);
  assert.equal(SKINS[0].id, 'classic');
  assert.equal(SKINS[0].price, 0);
  const prices = SKINS.slice(1).map((s) => s.price);
  assert.equal(prices[0], 100);
  assert.equal(prices[prices.length - 1], 1500);
  assert.deepEqual([...prices].sort((a, b) => a - b), prices);
});

test('buySkin: needs enough coins, cannot buy twice, deducts the price', () => {
  assert.equal(buySkin(50, ['classic'], 'sunny').ok, false);
  const r = buySkin(130, ['classic'], 'sunny');
  assert.equal(r.ok, true);
  assert.equal(r.wallet, 30);
  assert.deepEqual(r.owned, ['classic', 'sunny']);
  assert.equal(buySkin(999, r.owned, 'sunny').ok, false);
  assert.equal(buySkin(999, ['classic'], 'nope').ok, false);
});

test('missions: 3 distinct per day, deterministic, new day gives a fresh set', () => {
  const a = generateMissions('2026-11-29');
  const b = generateMissions('2026-11-29');
  assert.deepEqual(a, b);
  assert.equal(a.list.length, MISSIONS_PER_DAY);
  assert.equal(new Set(a.list.map((m) => m.type)).size, MISSIONS_PER_DAY);
  assert.equal(ensureMissions(a, '2026-11-29'), a);
  assert.equal(ensureMissions(a, '2026-11-30').day, '2026-11-30');
  assert.equal(dayKey(new Date(2026, 10, 9)), '2026-11-09');
});

test('missions: run stats accumulate or keep the best run, cap at target, then claim once', () => {
  let m = { day: 'd', list: [
    { type: 'coins', target: 30, reward: 50, progress: 0, claimed: false },
    { type: 'perfect', target: 5, reward: 80, progress: 0, claimed: false },
    { type: 'runs', target: 3, reward: 40, progress: 0, claimed: false },
  ] };
  m = applyRunStats(m, { coins: 12, distance: 100, boostSeconds: 0, perfect: 2, jumps: 0 });
  m = applyRunStats(m, { coins: 8, distance: 100, boostSeconds: 0, perfect: 4, jumps: 0 });
  assert.equal(m.list[0].progress, 12, 'coins keeps best single run');
  assert.equal(m.list[1].progress, 5, 'perfect accumulates and caps at target');
  assert.equal(m.list[2].progress, 2);
  assert.equal(claimableCount(m), 1);
  assert.equal(claimMission(m, 0).reward, 0, 'not complete yet');
  const c = claimMission(m, 1);
  assert.equal(c.reward, 80);
  assert.equal(claimMission(c.missions, 1).reward, 0, 'cannot claim twice');
  assert.equal(claimableCount(c.missions), 0);
});

test('normalizeProgress repairs bad saves and always owns classic', () => {
  const p = normalizeProgress({ wallet: -5, skinsOwned: ['sunny', 'hax'], skinSelected: 'golden', missions: null }, '2026-01-01');
  assert.equal(p.wallet, 0);
  assert.deepEqual(p.skinsOwned, ['classic', 'sunny']);
  assert.equal(p.skinSelected, 'classic', 'cannot select an unowned skin');
  assert.equal(p.missions.day, '2026-01-01');
  assert.ok(REVIVE_COST > 0 && CHECKPOINT_INTERVAL === 300);
});

function walkCourse(seed, untilDist = 2200, ftue = false) {
  const rng = createRng(seed);
  const segs = [];
  let zStart = 8;
  let xCursor = 0;
  let i = 0;
  while (-zStart < untilDist) {
    const r = generateNextSegment({ index: i++, zStart, xCursor, baseWidth: 5.2, obstacleDensity: 0.8, rng, ftue });
    segs.push(r.segment);
    zStart = r.nextZ;
    xCursor = r.nextX;
  }
  return segs;
}

test('variety: wind gusts and fragile planks only appear after their start distance, and stay fair', () => {
  let wind = 0;
  let fragile = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const seg of walkCourse(seed)) {
      const startDist = -(seg.z + seg.length / 2);
      if (seg.wind) {
        wind++;
        assert.ok(startDist >= 150, 'wind too early');
        assert.ok(seg.width >= 5.2, 'wind plank must be wide enough for a 2-unit push');
        assert.ok(seg.wind.zFrom <= seg.z + seg.length / 2 && seg.wind.zTo >= seg.z - seg.length / 2);
        assert.equal(Math.abs(seg.wind.dir), 1);
        assert.equal(seg.wind.strength, WIND_STRENGTH);
      }
      if (seg.fragile) {
        fragile++;
        assert.ok(startDist >= 250, 'fragile too early');
        assert.equal(seg.gapAfter, 0);
        assert.ok(seg.length / 14 > FRAGILE_DELAY, 'must outlast the delay at base speed so the player has to react');
        assert.ok(seg.length / 14 < FRAGILE_DELAY + 0.4, 'but a jump (1s airtime) can always clear it');
      }
    }
  }
  assert.ok(wind > 0 && fragile > 0, 'both new types should occur');
});

test('checkpoints: one gate per 300 m, always on a plank, none in the tutorial stretch', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const segs = walkCourse(seed, 1700);
    const gates = segs.filter((s) => s.checkpointZ !== null).map((s) => s.checkpointZ);
    assert.ok(gates.length >= 5);
    gates.slice(0, 5).forEach((z, k) => {
      const boundary = -(k + 1) * 300;
      assert.ok(Math.abs(z - boundary) <= 12, `gate ${k} at ${z}, expected near ${boundary}`);
    });
    for (const s of segs.filter((x) => x.checkpointZ !== null)) {
      assert.ok(s.checkpointZ <= s.z + s.length / 2 && s.checkpointZ >= s.z - s.length / 2);
    }
  }
  const tutorial = walkCourse(7, 250, true);
  assert.ok(tutorial.every((s) => s.checkpointZ === null));
});

test('windPushAt pushes only inside the gust zone', () => {
  const seg = { wind: { dir: -1, strength: 3.5, zFrom: -105, zTo: -115 } };
  assert.equal(windPushAt(seg, -100), 0);
  assert.equal(windPushAt(seg, -110), -3.5);
  assert.equal(windPushAt(seg, -120), 0);
  assert.equal(windPushAt({ wind: null }, -110), 0);
});

test('skins: every skin has its own accessory style and a valid glow colour', () => {
  const styles = SKINS.map((s) => s.style);
  assert.equal(new Set(styles).size, SKINS.length, 'each skin needs a distinct style');
  assert.deepEqual(styles, SKINS.map((s) => s.id), 'style ids match skin ids (the rig has one accessory set per id)');
  for (const skin of SKINS) assert.match(skin.accent, /^#[0-9a-f]{6}$/i);
  for (const skin of SKINS.slice(1)) assert.ok(skin.chair && skin.shirt, 'non-classic skins define their own colours');
});

test('leaderboard rows: limit, own row flagged, names and scores cleaned', () => {
  const entries = [
    { username: 'Ana', score: 900.7 },
    { username: '  ', score: 500 },
    { username: null, score: 'x' },
    { username: 'Dewi', score: 100 },
  ];
  const rows = prepareRows(entries, 2, 3);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { rank: 1, name: 'Ana', score: 900, me: false });
  assert.deepEqual(rows[1], { rank: 2, name: '', score: 500, me: true });
  assert.equal(rows[2].score, 0);
  assert.deepEqual(prepareRows(undefined, 1, 3), []);
  assert.equal(prepareRows(entries, null, 4).some((r) => r.me), false);
});

test('leaderboard rank helpers: outside-list line and bad ranks', () => {
  assert.equal(rankOutsideList(11, 10), true);
  assert.equal(rankOutsideList(10, 10), false);
  assert.equal(rankOutsideList(null, 10), false);
  assert.equal(cleanRank(null), null);
  assert.equal(cleanRank(0), null);
  assert.equal(cleanRank(7.9), 7);
});
