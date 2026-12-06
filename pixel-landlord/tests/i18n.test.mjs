import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detectLanguage, makeT, DEFAULT_STRINGS, LANGS } from "../src/i18n.js";

test("language detection with fallback", () => {
  assert.equal(detectLanguage(["in-ID"]), "id");
  assert.equal(detectLanguage(["id"]), "id");
  assert.equal(detectLanguage(["de-DE", "fr-CA"]), "fr");
  assert.equal(detectLanguage(["ar-SA"]), "ar");
  assert.equal(detectLanguage(["ja"]), "en");
  assert.equal(detectLanguage(null), "en");
});

test("every language has every key, in code and in game_config.json", () => {
  const config = JSON.parse(readFileSync(new URL("../game_config.json", import.meta.url)));
  for (const table of [DEFAULT_STRINGS, config.strings]) {
    for (const lang of LANGS) for (const key of Object.keys(DEFAULT_STRINGS.en)) assert.ok(table[lang][key], lang + "." + key);
  }
});

test("t fills variables and falls back to English", () => {
  const t = makeT({ en: { a: "Need {n}", b: "B" }, id: { a: "Butuh {n}" } }, "id");
  assert.equal(t("a", { n: 30 }), "Butuh 30");
  assert.equal(t("b"), "B");
  assert.equal(t("zzz"), "zzz");
});
