import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf("/* quality:start */");
const end = html.indexOf("/* quality:end */");
assert.ok(start !== -1 && end > start, "missing quality block markers");
const context = vm.createContext({});
vm.runInContext(`${html.slice(start, end)}\nglobalThis.api = { QUALITY_TIERS, QUALITY_ORDER, pickInitialTier, resolveQualityTier, decideQualityTier, medianOf, isSoftwareRenderer, isWeakMobileGpu };`, context);
const api = context.api;

// Presets get cheaper from high to low.
const { low, mid, high } = api.QUALITY_TIERS;
assert.ok(low.dprCap < mid.dprCap && mid.dprCap < high.dprCap);
assert.equal(low.shadows, false);
assert.ok(mid.shadowMap < high.shadowMap);
assert.ok(low.decor < mid.decor && mid.decor < high.decor && high.decor === 1);

// First guess.
assert.equal(api.pickInitialTier({ gpu: "ANGLE (Google, Vulkan, SwiftShader)" }), "low");
assert.equal(api.pickInitialTier({ gpu: "Mali-T720", touch: true, cores: 8, memory: 8 }), "low");
assert.equal(api.pickInitialTier({ touch: true, cores: 8, memory: 3 }), "low");
assert.equal(api.pickInitialTier({ touch: true, cores: 2 }), "low");
assert.equal(api.pickInitialTier({ touch: true, cores: 6, memory: 0 }), "mid", "unknown memory (iPhone) starts mid");
assert.equal(api.pickInitialTier({ touch: true, cores: 8, memory: 8 }), "high");
assert.equal(api.pickInitialTier({ touch: false, cores: 4, memory: 8 }), "mid");
assert.equal(api.pickInitialTier({ touch: false, cores: 12, memory: 8 }), "high");
assert.equal(api.pickInitialTier({ touch: false, cores: 2, memory: 4 }), "low");
assert.equal(api.pickInitialTier({}), "mid");

// A manual choice or a learned tier beats the guess.
assert.equal(api.resolveQualityTier("low", "high", { cores: 16 }), "low");
assert.equal(api.resolveQualityTier("auto", "mid", { cores: 16 }), "mid");
assert.equal(api.resolveQualityTier("auto", null, { cores: 16, memory: 8 }), "high");
assert.equal(api.resolveQualityTier("bogus", "bogus", {}), "mid");

assert.equal(api.medianOf([5, 1, 3]), 3);
assert.equal(api.medianOf([1, 2, 3, 4]), 2.5);
assert.equal(api.medianOf([]), 0);

// Tuning: slow frames step down and stop upgrades above that tier.
let state = { tier: "high", ceiling: "high", upgradeTried: false };
let step = api.decideQualityTier(state, 30);
assert.deepEqual({ ...step }, { tier: "mid", ceiling: "mid", upgradeTried: false, done: false });
step = api.decideQualityTier(step, 30);
assert.deepEqual({ ...step }, { tier: "low", ceiling: "low", upgradeTried: false, done: true });
step = api.decideQualityTier({ tier: "low", ceiling: "low", upgradeTried: false }, 20);
assert.equal(step.tier, "low");
assert.equal(step.done, true);

// A steady 60 fps earns one upgrade trial; failing it returns to the old tier for good.
step = api.decideQualityTier({ tier: "mid", ceiling: "high", upgradeTried: false }, 60);
assert.deepEqual({ ...step }, { tier: "high", ceiling: "high", upgradeTried: true, done: false });
const fail = api.decideQualityTier({ tier: step.tier, ceiling: step.ceiling, upgradeTried: step.upgradeTried }, 35);
assert.deepEqual({ ...fail }, { tier: "mid", ceiling: "mid", upgradeTried: true, done: false });
const settle = api.decideQualityTier({ tier: fail.tier, ceiling: fail.ceiling, upgradeTried: fail.upgradeTried }, 60);
assert.equal(settle.tier, "mid");
assert.equal(settle.done, true);

// Between the thresholds nothing changes; a learned tier skips the upgrade trial.
assert.equal(api.decideQualityTier({ tier: "mid", ceiling: "high", upgradeTried: false }, 50).done, true);
assert.equal(api.decideQualityTier({ tier: "mid", ceiling: "high", upgradeTried: true }, 60).tier, "mid");
assert.equal(api.decideQualityTier({ tier: "high", ceiling: "high", upgradeTried: false }, 60).done, true);

// Every game-facing quality string has English and Arabic text.
const i18nStart = html.indexOf("/* i18n:start */");
const i18nEnd = html.indexOf("/* i18n:end */");
const i18n = vm.createContext({});
vm.runInContext(`${html.slice(i18nStart, i18nEnd)}\nglobalThis.api = { I18N };`, i18n);
for (const key of ["Grafik", "OTOMATIS", "RENDAH", "SEDANG", "TINGGI", "Aktif: RENDAH", "Aktif: SEDANG", "Aktif: TINGGI"]) {
  assert.ok(i18n.api.I18N[key] && i18n.api.I18N[key].en && i18n.api.I18N[key].ar, `missing translation: ${key}`);
}

console.log("quality: presets, device guess, auto-tuning steps and translations passed");
