/* Language: auto-detect from the device (en/id/ar/es/fr, fallback en), manual override saved by the app.
   UI strings live in game_config.json under "strings"; event texts live in data.js as [en,id,ar,es,fr]. */
export const LANGS = ["en", "id", "ar", "es", "fr"];
export const LI = { en: 0, id: 1, ar: 2, es: 3, fr: 4 };
export const LNAME = { en: "English", id: "Indonesia", ar: "العربية", es: "Español", fr: "Français" };
export let lang = "en";
let STR = {};
const warned = new Set();

export function setStrings(s) { STR = s || {}; }
export function setLang(l) { lang = LANGS.includes(l) ? l : "en"; }
export function detectLang() {
  try {
    const ls = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language];
    for (const raw of ls) {
      if (!raw) continue;
      const p = String(raw).toLowerCase().split(/[-_]/)[0];
      if (p === "id" || p === "in") return "id";
      if (LANGS.includes(p)) return p;
    }
  } catch (e) {}
  return "en";
}
export function t(k, v) {
  let s = STR[lang] && STR[lang][k];
  if (s == null) {
    s = STR.en && STR.en[k];
    if (s == null) {
      if (!warned.has(k)) { warned.add(k); try { window.lib && window.lib.log("missing string: " + k); } catch (e) {} }
      s = k;
    }
  }
  if (v) for (const x in v) s = s.split("{" + x + "}").join(v[x]);
  return s;
}
export const tx = a => a[LI[lang]] || a[0];
const SUF = { en: ["K", "M", "B"], id: ["rb", "jt", "M"], ar: ["K", "M", "B"], es: ["K", "M", "MM"], fr: ["k", "M", "Md"] };
/** Rupiah with short suffix; isolated LTR inside Arabic text. */
export function rp(n) {
  const neg = n < 0; n = Math.abs(n); const f = SUF[lang]; let v, u;
  if (n >= 1e9) { v = n / 1e9; u = f[2]; } else if (n >= 1e6) { v = n / 1e6; u = f[1]; } else if (n >= 1e3) { v = n / 1e3; u = f[0]; } else { v = n; u = ""; }
  let s = (v >= 100 || Math.abs(v - Math.round(v)) < .05) ? String(Math.round(v)) : v.toFixed(1);
  if (lang !== "en") s = s.replace(".", ",");
  const out = (neg ? "-" : "") + "Rp " + s + u;
  return lang === "ar" ? "⁦" + out + "⁩" : out;
}
