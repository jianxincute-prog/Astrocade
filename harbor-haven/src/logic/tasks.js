// Pure task state machine for every restorable element in the house.
// A task walks through ordered steps; each step needs one tool held for `time` seconds.

export const TOOLS = ['hand', 'mower', 'sponge', 'scraper', 'roller', 'crowbar', 'hammer'];

export const TOOL_NAMES = {
  hand: 'Tangan', mower: 'Mesin Rumput', sponge: 'Spons', scraper: 'Kerok',
  roller: 'Rol Cat', crowbar: 'Linggis', hammer: 'Palu',
};

export const PART_NAMES = {
  fence: 'Pagar', post: 'Tiang', window: 'Jendela', door: 'Pintu', decor: 'Dekorasi',
  floor: 'Lantai', ceiling: 'Plafon', furniture: 'Perabot',
};

export const ZONES = { depan: 'Halaman Depan', belakang: 'Halaman Belakang', dalam: 'Interior' };

// Step modes:
//  time   – hold for `time` seconds (picking up)
//  area   – progress is the share of the surface the player has worked over (brush / mower)
//  strike – discrete blows; each swing adds 1/strikes (crowbar / hammer)
export const KIND_STEPS = {
  trash: [{ tool: 'hand', mode: 'time', time: 0.01 }], // a tap picks it up
  grass: [{ tool: 'mower', mode: 'area' }],
  stain: [{ tool: 'sponge', mode: 'area' }],
  wall: [{ tool: 'scraper', mode: 'area' }, { tool: 'roller', mode: 'area' }],
  part: [{ tool: 'crowbar', mode: 'strike' }, { tool: 'hammer', mode: 'strike', needsPart: true }],
};

/** Blows needed to pry off / nail in each part type. */
export const STRIKES = { fence: 2, post: 2, window: 3, door: 3, decor: 2, floor: 3, ceiling: 3, furniture: 3 };
export const strikesFor = (t) => STRIKES[t.part] || 4;

/** Share of a surface that must be worked before the step counts as finished (the rest is tidied up). */
export const AREA_DONE = 0.75;
/** Walls are the biggest surfaces, so scraping and painting finish once a good share is done. */
export function areaDone(t) {
  if (t.kind === 'wall') return 0.6;
  if (t.kind === 'stain') return 0.7;
  return AREA_DONE;
}

export const SCRAP_VALUE = {
  fence: 15, post: 20, window: 25, door: 30, decor: 12, floor: 20, ceiling: 15, furniture: 40,
};

export function makeTask(spec) {
  return { ...spec, stage: 0, progress: 0, color: null };
}

export const stepsOf = (t) => KIND_STEPS[t.kind];
export const isDone = (t) => t.stage >= stepsOf(t).length;
export const currentStep = (t) => (isDone(t) ? null : stepsOf(t)[t.stage]);

/** Fraction 0..1 of the task that is complete. */
export function taskFraction(t) {
  const n = stepsOf(t).length;
  if (isDone(t)) return 1;
  return Math.min(1, (t.stage + t.progress) / n);
}

/** Coins awarded for finishing a given step of a task. */
export function rewardFor(t, stepIndex) {
  if (t.kind === 'trash') return t.value || 10;
  if (t.kind === 'part' && stepIndex === 0) return SCRAP_VALUE[t.part] || 10;
  return 0;
}

/** Which tool the player should use on this task right now (null when nothing to do). */
export function neededTool(t, ctx = {}) {
  const step = currentStep(t);
  if (step) return step.tool;
  return null;
}

/**
 * Can `tool` work on this task right now? Returns
 * { status: 'ok' | 'repaint' | 'done' | 'wrongTool' | 'needPart', need?, mode? }
 */
export function check(t, tool, ctx = {}) {
  const step = currentStep(t);
  if (!step) {
    if (t.kind === 'wall' && tool === 'roller' && ctx.color && ctx.color !== t.color) return { status: 'repaint', mode: 'area' };
    return { status: 'done' };
  }
  if (tool !== step.tool) return { status: 'wrongTool', need: step.tool };
  if (step.needsPart && ctx.carrying !== t.part) return { status: 'needPart', need: t.part };
  return { status: 'ok', mode: step.mode };
}

/**
 * Set the current step's progress (0..1). Mutates the task. When it reaches 1 the step completes.
 * Returns { status: 'working' | 'stepComplete' | 'repainted', ... }.
 */
export function setProgress(t, value, ctx = {}) {
  const repaint = isDone(t);
  t.progress = Math.max(t.progress, Math.min(1, value));
  if (t.progress < 1) return { status: 'working', progress: t.progress };
  t.progress = 0;
  if (repaint) {
    t.color = ctx.color;
    return { status: 'repainted' };
  }
  const stepIndex = t.stage;
  t.stage++;
  if (t.kind === 'wall' && stepIndex === 1) t.color = ctx.color || '#e8f1f2';
  return { status: 'stepComplete', stepIndex, reward: rewardFor(t, stepIndex), done: isDone(t) };
}

/** One crowbar / hammer blow. */
export const strike = (t, ctx) => setProgress(t, t.progress + 1 / strikesFor(t) + 1e-6, ctx);

/** Area coverage (0..1 of the surface worked) → step progress. */
export const cover = (t, coverage, ctx) => setProgress(t, coverage / areaDone(t), ctx);

/** Hold-to-work for 'time' steps. */
export function workOn(t, tool, dt, ctx = {}) {
  const c = check(t, tool, ctx);
  if (c.status !== 'ok') return c;
  const step = currentStep(t);
  if (step.mode === 'strike') return strike(t, ctx);
  return setProgress(t, t.progress + ((dt * (ctx.speed || 1)) / (step.time || 1)), ctx);
}

/** Reset partial progress (player let go or looked away). Repaint progress also resets. */
export function cancelWork(t) {
  t.progress = 0;
}

export function summarize(tasks) {
  const byZone = {};
  let sum = 0;
  let done = 0;
  for (const t of tasks) {
    const z = (byZone[t.zone] ||= { done: 0, total: 0 });
    z.total++;
    const f = taskFraction(t);
    sum += f;
    if (f >= 1) { z.done++; done++; }
  }
  const total = tasks.length;
  const pct = total ? Math.floor((sum / total) * 100 + 1e-9) : 100;
  return { pct: done === total ? 100 : Math.min(99, pct), done, total, byZone };
}

export function serialize(tasks) {
  const out = {};
  for (const t of tasks) if (t.stage > 0) out[t.id] = t.color ? [t.stage, t.color] : [t.stage];
  return out;
}

export function restore(tasks, saved) {
  if (!saved) return;
  for (const t of tasks) {
    const s = saved[t.id];
    if (!s) continue;
    t.stage = Math.min(s[0] | 0, stepsOf(t).length);
    t.color = s[1] || (t.kind === 'wall' && isDone(t) ? '#e8f1f2' : null);
    t.progress = 0;
  }
}

/** Remaining work per needed tool, optionally for one zone: { hand: 3, crowbar: 2, ... } */
export function remainingByTool(tasks, zone = null) {
  const out = {};
  for (const t of tasks) {
    if (zone && t.zone !== zone) continue;
    const need = neededTool(t);
    if (need) out[need] = (out[need] || 0) + 1;
  }
  return out;
}
