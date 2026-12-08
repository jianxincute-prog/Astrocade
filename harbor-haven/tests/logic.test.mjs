import assert from 'node:assert/strict';
import { makeTask, workOn, isDone, summarize, serialize, restore, neededTool, check, strike, cover, strikesFor } from '../src/logic/tasks.js';
import { createGrid, stamp } from '../src/logic/coverage.js';
import { buildTaskSpecs, buildColliders, CRATES, PLAYER_START, LOT, zoneAt, houseVariant, partSlots, FURNITURE, WALLS, HOUSE } from '../src/logic/layout.js';
import { detectLang, setLang, t as tr, STR, LANGS } from '../src/i18n.js';
import { remainingByTool, areaDone } from '../src/logic/tasks.js';
import { beforeShare } from '../src/cutscene.js';
import { resolveCircle } from '../src/logic/collide.js';

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('ok -', name); };
process.on('exit', (code) => { if (code === 0) console.log(`${n} tests passed`); });

test('part is pried off and nailed in blow by blow, needing the carried part', () => {
  const t = makeTask({ id: 'w', kind: 'part', part: 'window', zone: 'dalam' });
  assert.equal(check(t, 'hammer').status, 'wrongTool');
  const n = strikesFor(t);
  for (let i = 0; i < n - 1; i++) assert.equal(strike(t).status, 'working');
  const r = strike(t);
  assert.equal(r.status, 'stepComplete');
  assert.ok(r.reward > 0);
  assert.equal(check(t, 'hammer', { carrying: 'door' }).status, 'needPart');
  assert.equal(check(t, 'hammer', { carrying: 'window' }).status, 'ok');
  for (let i = 0; i < n; i++) strike(t, { carrying: 'window' });
  assert.ok(isDone(t));
});

test('wall: scrape and paint by area coverage, then repaint', () => {
  const t = makeTask({ id: 'w', kind: 'wall', zone: 'depan' });
  assert.equal(neededTool(t), 'scraper');
  assert.equal(cover(t, 0.5).status, 'working');
  assert.equal(cover(t, 0.3).status, 'working'); // progress never goes backwards
  assert.ok(t.progress > 0.5);
  assert.equal(cover(t, 0.95).status, 'stepComplete');
  cover(t, 1, { color: '#ff0000' });
  assert.ok(isDone(t));
  assert.equal(t.color, '#ff0000');
  assert.equal(check(t, 'roller', { color: '#ff0000' }).status, 'done');
  assert.equal(check(t, 'roller', { color: '#00ff00' }).status, 'repaint');
  // a finished wall never asks for more work: other tools see it as done
  assert.equal(check(t, 'scraper', { color: '#00ff00' }).status, 'done');
  assert.equal(neededTool(t, { color: '#00ff00' }), null);
  assert.equal(cover(t, 1, { color: '#00ff00' }).status, 'repainted');
  assert.equal(t.color, '#00ff00');
});

test('coverage grid only grows where the brush goes and skips holes', () => {
  const g = createGrid(4, 2, 0.2, [{ u0: 1, u1: 2, v0: 0.5, v1: 1.5 }]);
  assert.equal(stamp(g, 3.5, 1, 0.4, 0.5), 0); // half a pass does not finish anything
  const a = stamp(g, 3.5, 1, 0.4, 0.6);
  assert.ok(a > 0 && a < 0.2);
  for (let u = 0; u <= 4; u += 0.3) for (let v = 0; v <= 2; v += 0.3) stamp(g, u, v, 0.5, 2);
  assert.equal(stamp(g, 0, 0, 0.1, 0), 1);
});

test('hand pickup happens on a single tap', () => {
  const t = makeTask({ id: 't', kind: 'trash', zone: 'depan', value: 10 });
  assert.equal(workOn(t, 'hand', 0.016).status, 'stepComplete'); // one frame of a tap is enough
});

test('summary reaches 100 only when everything is done', () => {
  const tasks = buildTaskSpecs().map(makeTask);
  assert.equal(summarize(tasks).pct, 0);
  for (const t of tasks) t.stage = 9;
  assert.equal(summarize(tasks).pct, 100);
  tasks[0].stage = 0;
  assert.ok(summarize(tasks).pct <= 99);
});

test('serialize/restore round trip', () => {
  const a = buildTaskSpecs().map(makeTask);
  a[0].stage = 2; a[0].color = '#123456';
  const b = buildTaskSpecs().map(makeTask);
  restore(b, JSON.parse(JSON.stringify(serialize(a))));
  assert.equal(b[0].stage, 2);
  assert.equal(b[0].color, '#123456');
});

test('layout has unique ids, every part type has a crate, tasks in every zone', () => {
  const specs = buildTaskSpecs();
  assert.equal(new Set(specs.map((s) => s.id)).size, specs.length);
  const crateParts = new Set(Object.values(CRATES).map((c) => c.part));
  for (const s of specs) if (s.kind === 'part') assert.ok(crateParts.has(s.part), s.part);
  for (const z of ['depan', 'belakang', 'dalam']) assert.ok(specs.some((s) => s.zone === z));
  for (const s of specs.filter((s) => s.pos)) {
    assert.ok(s.pos[0] > LOT.x0 && s.pos[0] < LOT.x1 && s.pos[2] > LOT.z0 && s.pos[2] < LOT.z1, s.id);
  }
});

test('player is pushed out of walls but passes through doorways', () => {
  const boxes = buildColliders();
  const p = resolveCircle({ x: 2, z: 5.5 }, 0.3, boxes);
  assert.ok(Math.abs(p.z - 5.5) >= 0.39);
  const d = resolveCircle({ x: 0, z: 5.5 }, 0.3, boxes);
  assert.equal(d.x, 0); assert.equal(d.z, 5.5);
  const s = resolveCircle({ x: PLAYER_START.x, z: PLAYER_START.z }, 0.3, boxes);
  assert.equal(s.z, PLAYER_START.z);
});

test('objective counts per needed tool follow task progress, per zone', () => {
  const tasks = buildTaskSpecs().map(makeTask);
  const all = remainingByTool(tasks);
  assert.equal(Object.values(all).reduce((a, b) => a + b, 0), tasks.length);
  const inside = remainingByTool(tasks, 'dalam');
  assert.ok(inside.crowbar > 0 && inside.scraper > 0 && !inside.mower);
  const part = tasks.find((t) => t.kind === 'part' && t.zone === 'dalam');
  part.stage = 1;
  const after = remainingByTool(tasks, 'dalam');
  assert.equal(after.crowbar, inside.crowbar - 1);
  assert.equal(after.hammer || 0, (inside.hammer || 0) + 1);
  part.stage = 2;
  assert.equal(remainingByTool(tasks, 'dalam').hammer || 0, inside.hammer || 0);
  assert.equal(zoneAt(0, 2), 'dalam');
  assert.equal(zoneAt(0, 12), 'depan');
  assert.equal(zoneAt(3, -12), 'belakang');
});

test('endless houses: house 1 is the original, later houses differ but stay deterministic and complete', () => {
  assert.equal(buildTaskSpecs(houseVariant(1).seed, 1).length, 122); // 4 backyard grass patches gave way to the dry-docked boat (+2 hull sides)
  const sig = (n) => buildTaskSpecs(houseVariant(n).seed, n).map((s) => s.id).sort().join();
  assert.equal(sig(5), sig(5));
  assert.notEqual(sig(2), sig(3));
  const slotIds = new Set(partSlots().map((s) => s.id));
  for (let n = 2; n < 12; n++) {
    const specs = buildTaskSpecs(houseVariant(n).seed, n);
    assert.equal(new Set(specs.map((s) => s.id)).size, specs.length);
    for (const z of ['depan', 'belakang', 'dalam']) assert.ok(specs.filter((s) => s.zone === z).length >= 5, `house ${n} ${z}`);
    for (const s of specs) if (s.kind === 'part') assert.ok(slotIds.has(s.id));
  }
});

test('language detection: 13 languages incl. Arabic, English default, every key translated', () => {
  assert.equal(LANGS.length, 13);
  assert.equal(detectLang(['ar-SA']), 'ar');
  assert.equal(detectLang(['de-AT', 'en']), 'de');
  assert.equal(detectLang(['in-ID']), 'id');
  assert.equal(detectLang(['xx', 'pt-BR']), 'pt');
  assert.equal(detectLang(['sw-KE']), 'en');
  assert.equal(detectLang([]), 'en');
  for (const l of LANGS) for (const k of Object.keys(STR.en)) assert.ok(STR[l][k], `${l} ${k}`);
  setLang('ja');
  assert.equal(tr('done.part', 'X'), '✓ X 設置済み');
  setLang('en');
});

test('walls finish at 60% coverage for both scraping and painting', () => {
  const w = makeTask({ id: 'w', kind: 'wall', zone: 'depan' });
  assert.equal(areaDone(w), 0.6);
  assert.equal(cover(w, 0.55).status, 'working');
  assert.equal(cover(w, 0.6).status, 'stepComplete');
  assert.equal(cover(w, 0.6, { color: '#fff' }).status, 'stepComplete');
  assert.ok(isDone(w));
});

test('outer walls overlap at the corners (no slit)', () => {
  const colliders = buildColliders();
  // a point just inside the corner is still blocked by a wall
  const p = resolveCircle({ x: 7.08, z: 5.58 }, 0.05, colliders);
  assert.ok(p.x > 7.12 || p.z > 5.62);
});

test('indoor layout keeps furniture and crates clear of doorways and inside the house', () => {
  const doors = WALLS.flatMap((w) => w.openings.filter((o) => o.kind === 'door').map((o) => (w.axis === 'x' ? [o.c, w.at] : [w.at, o.c])));
  for (const f of FURNITURE) {
    const [x, , z] = f.pos;
    assert.ok(x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1, f.v);
    for (const [dx, dz] of doors) assert.ok(Math.hypot(x - dx, z - dz) > 1.3, `${f.v} blocks a doorway`);
  }
  for (const [key, c] of Object.entries(CRATES)) {
    if (!key.startsWith('in_')) continue;
    for (const f of FURNITURE) assert.ok(Math.hypot(c.pos[0] - f.pos[0], c.pos[1] - f.pos[2]) > 1.2, `${key} overlaps ${f.v}`);
  }
});

test('before/after wipe starts on the old house and ends on the restored one', () => {
  assert.equal(beforeShare(0), 1);
  assert.equal(beforeShare(1), 0);
  assert.ok(beforeShare(0.5) > 0.3 && beforeShare(0.5) < 0.7);
  for (let k = 0; k < 1; k += 0.05) assert.ok(beforeShare(k + 0.05) <= beforeShare(k) + 1e-9);
});

test('supply crates stand apart so the right one is easy to grab', () => {
  const list = Object.values(CRATES);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    assert.ok(Math.hypot(list[i].pos[0] - list[j].pos[0], list[i].pos[1] - list[j].pos[1]) >= 1.3);
  }
});


test('dry-docked boat: each hull side is sponged, scraped, then painted', async () => {
  const { hullSides, inDrydock, DRYDOCK } = await import('../src/logic/layout.js');
  const T = await import('../src/logic/tasks.js');
  const specs = buildTaskSpecs();
  assert.equal(specs.filter((s) => s.kind === 'hull').length, 2);
  assert.ok(!specs.some((s) => s.kind === 'trash' && inDrydock(s.pos[0], s.pos[2])));
  const t = T.makeTask(hullSides()[0]);
  assert.deepEqual(T.stepsOf(t).map((s) => s.tool), ['sponge', 'scraper', 'roller']);
  assert.equal(T.check(t, 'scraper').status, 'wrongTool');
  T.cover(t, 0.6, {});
  T.cover(t, 0.6, {});
  const r = T.cover(t, 0.6, { color: '#2f5d73' });
  assert.ok(r.done && r.reward === 60 && t.color === '#2f5d73');
  assert.equal(T.check(t, 'roller', { color: '#ffffff' }).status, 'repaint');
  assert.ok(DRYDOCK.L > 0);
});

test('day / night: keys loop, night is dark but lit, golden hour matches the original look', async () => {
  const { sampleDay, DAY_KEYS, GOLDEN } = await import('../src/world/daynight.js');
  for (let i = 1; i < DAY_KEYS.length; i++) assert.ok(DAY_KEYS[i].at > DAY_KEYS[i - 1].at);
  assert.deepEqual(sampleDay(0), sampleDay(1));
  assert.deepEqual(sampleDay(-0.25), sampleDay(0.75));
  const g = sampleDay(GOLDEN);
  assert.equal(g.color, 0xffc58a);
  assert.ok(g.night < 1e-6);
  const n = sampleDay(0.85);
  assert.ok(n.night > 0.999);
  assert.ok(n.lamps > 0.999);
  assert.ok(n.power >= 0.5 && n.hemi >= 0.4, 'night must stay readable');
  assert.ok(sampleDay(0.3).lamps < 1e-6);
  // continuous: no jumps between neighbouring samples
  for (let p = 0; p < 1; p += 0.01) assert.ok(Math.abs(sampleDay(p).power - sampleDay(p + 0.01).power) < 0.12);
});

test('meta: daily streak, rank, badges, shop and legacy saves', async () => {
  const M = await import('../src/meta.js');
  const m = M.newMeta();
  const day = (d) => new Date(2026, 11, d, 10);
  assert.equal(M.claimDaily(m, day(1)), M.DAILY[0]);
  assert.equal(M.claimDaily(m, day(1)), 0, 'one claim per day');
  assert.equal(M.dailyState(m, day(1)).due, false);
  M.claimDaily(m, day(2));
  M.claimDaily(m, day(3));
  assert.equal(m.streak, 3);
  assert.equal(M.dailyState(m, day(5)).streak, 1, 'a missed day resets the streak');
  assert.equal(m.best, 3);
  // month boundary counts as consecutive
  const n2 = M.newMeta();
  M.claimDaily(n2, new Date(2026, 10, 30, 23));
  assert.equal(M.dailyState(n2, new Date(2026, 11, 1, 1)).streak, 2);
  // 8th day starts the reward cycle again
  const c = M.newMeta();
  for (let i = 1; i <= 8; i++) M.claimDaily(c, day(i));
  assert.equal(c.streak, 8);
  assert.equal(M.dailyState(c, day(8)).amount, M.DAILY[0]);
  // rank and rank unlocks
  assert.equal(M.rankOf(0).id, 'deckhand');
  assert.equal(M.rankOf(1).id, 'sailor');
  assert.equal(M.rankOf(2).left, 1);
  assert.equal(M.rankOf(99).next, null);
  const s = M.newMeta();
  let up = null;
  for (let h = 1; h <= 10; h++) { const r = M.recordSale(s, h, 500); if (r.rankUp) up = r; }
  assert.equal(up.rankUp, 'captain');
  assert.ok(s.paints.includes('gold') && s.plates.includes('captain'));
  assert.equal(s.log.length, 10);
  // badges pay once
  const got = M.evalBadges(s, 20000).map((b) => b.id);
  assert.ok(got.includes('first') && got.includes('ten') && got.includes('rich'));
  assert.equal(M.evalBadges(s, 20000).length, 0);
  // shop
  const b = M.newMeta();
  assert.equal(M.buy(b, 'paint', 'coral'), 'poor');
  b.shells = 100;
  assert.equal(M.buy(b, 'paint', 'coral'), 'ok');
  assert.equal(b.shells, 40);
  assert.equal(M.buy(b, 'paint', 'coral'), 'owned');
  assert.equal(M.buy(b, 'plate', 'gold'), 'rank');
  assert.deepEqual(M.paletteOf(b, ['#fff']), ['#fff', '#e2574c']);
  // older saves: rank from the harbors already sold; junk is dropped
  assert.equal(M.loadMeta(null, { house: 4, won: true }).sold, 4);
  const L = M.loadMeta({ shells: -5, paints: ['coral', 'nope'], plate: 'pearl', log: [{ h: 1, s: 2 }, 'x'] });
  assert.equal(L.shells, 0);
  assert.deepEqual(L.paints, ['coral']);
  assert.equal(L.plate, 'rope', 'cannot equip a plate you do not own');
  assert.equal(L.log.length, 1);
});
