import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf("/* i18n:start */");
const end = html.indexOf("/* i18n:end */");
assert.ok(start !== -1 && end > start, "missing i18n block markers");

const context = vm.createContext({});
vm.runInContext(`${html.slice(start, end)}\nglobalThis.api = { I18N, I18N_PATTERNS, LANGUAGES, translateString };`, context);
const { I18N, I18N_PATTERNS, LANGUAGES, translateString } = context.api;

assert.deepEqual(Object.keys(LANGUAGES).sort(), ["ar", "en", "id"]);
assert.equal(LANGUAGES.ar.rtl, true);

for (const [key, value] of Object.entries(I18N)) {
  assert.ok(value.en, `missing English for "${key}"`);
  assert.ok(value.ar, `missing Arabic for "${key}"`);
}
for (const [pattern, templates] of I18N_PATTERNS) {
  assert.ok(templates.en && templates.ar, `pattern ${pattern} needs English and Arabic`);
}

// Every plain showToast("...", n) call in the game has a translation.
const toastLiterals = [...html.matchAll(/showToast\(\s*"((?:[^"\\]|\\.)*)"\s*,/g)].map((m) => m[1]);
assert.ok(toastLiterals.length >= 10, "expected to find the game's toast strings");
for (const text of toastLiterals) {
  assert.notEqual(translateString(text, "en"), text, `toast has no English text: ${text}`);
  assert.notEqual(translateString(text, "ar"), text, `toast has no Arabic text: ${text}`);
}

assert.equal(translateString("Tumpukan 3 · 70 jarum", "en"), "Pile 3 · 70 needles");
assert.equal(translateString("Sisa 12 · Jerami 0/1 · Silo 3/25", "ar"), "المتبقي 12 · القش 0/1 · الصومعة 3/25");
assert.equal(translateString("60 koin · +25 ruang", "en"), "60 coins · +25 slots");
assert.equal(translateString("Jerami ditemukan! +25 koin.", "en"), "Hay found! +25 coins.");
assert.equal(translateString("  PILIH\nBENDA ", "en"), "  SELECT\nITEM ", "outer whitespace and inner newline are preserved");
assert.equal(translateString("Pemain", "id"), "Pemain", "Indonesian is the untouched source");
assert.equal(translateString("Nama Bebas", "ar"), "Nama Bebas", "unknown text, such as player names, is left alone");
assert.equal(translateString("12", "ar"), "12");

console.log("i18n: complete English and Arabic tables, number patterns and passthrough rules passed");
