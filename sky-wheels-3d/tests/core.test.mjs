import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRng,
  generateNextSegment,
  getMaxSafeGap,
  FTUE_GAP,
  FTUE_SEGMENT_COUNT,
  MIN_CLEAR_LANE,
  WHEELCHAIR_WIDTH,
} from '../src/courseGenerator.js';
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
