import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectLang, resolveLang } from '../src/logic/lang.js';

test('device language mapping', () => {
  const cases = [[['id-ID'], 'id'], [['in'], 'id'], [['ar-SA'], 'ar'], [['es-MX'], 'es'], [['es-ES'], 'es'],
    [['fr-FR'], 'fr'], [['fr-CA'], 'fr'], [['de-DE'], 'en'], [[], 'en'], [['de-DE', 'fr-FR'], 'fr'], [null, 'en']];
  for (const [list, want] of cases) assert.equal(detectLang(list), want, JSON.stringify(list));
});

test('manual choice wins', () => {
  assert.equal(resolveLang('fr', ['id-ID']), 'fr');
  assert.equal(resolveLang('xx', ['id-ID']), 'id');
  assert.equal(resolveLang(null, []), 'en');
});
