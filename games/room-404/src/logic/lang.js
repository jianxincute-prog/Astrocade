// Language detection: device languages -> en/id/ar/es/fr, fallback en. Pure, unit-tested.

export const LANGS = ['en', 'id', 'ar', 'es', 'fr'];
export const LANG_NAMES = { en: 'English', id: 'Indonesia', ar: 'العربية', es: 'Español', fr: 'Français' };

export function mapTag(tag) {
  if (typeof tag !== 'string') return null;
  const p = tag.trim().toLowerCase().split(/[-_]/)[0];
  if (p === 'id' || p === 'in') return 'id';
  if (LANGS.includes(p)) return p;
  return null;
}

/** First supported tag in preference order, else 'en'. */
export function detectLang(list) {
  if (!Array.isArray(list)) return 'en';
  for (const tag of list) {
    const m = mapTag(tag);
    if (m) return m;
  }
  return 'en';
}

/** Saved manual choice wins when valid; otherwise auto-detect. */
export function resolveLang(saved, list) {
  if (LANGS.includes(saved)) return saved;
  return detectLang(list);
}

export function deviceLanguages() {
  try {
    const n = typeof navigator !== 'undefined' ? navigator : null;
    if (!n) return [];
    if (Array.isArray(n.languages) && n.languages.length) return n.languages.slice();
    return n.language ? [n.language] : [];
  } catch (e) {
    return [];
  }
}
