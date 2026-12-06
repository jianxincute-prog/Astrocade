// Text lookup from gameConfig.strings[lang]; fallback to English, then the key.
let LANG = 'en';
let TABLE = {};

export function setStrings(strings) { TABLE = strings && typeof strings === 'object' ? strings : {}; }
export function setLang(l) { LANG = l; }
export function getLang() { return LANG; }
export function isRTL() { return LANG === 'ar'; }

export function t(key, vars) {
  let s = (TABLE[LANG] && TABLE[LANG][key]) || (TABLE.en && TABLE.en[key]);
  if (s === undefined) {
    if (window.mode === 'edit' && typeof lib !== 'undefined') { try { lib.log('missing string: ' + key); } catch (e) { /* ignore */ } }
    return key;
  }
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
