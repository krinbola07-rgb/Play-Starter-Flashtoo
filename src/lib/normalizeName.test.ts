import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePlayerName, toNameLookupKey } from './normalizeName';

test('normalizes extra whitespace and caps length at 32 chars', () => {
  assert.equal(normalizePlayerName('  Player   One  '), 'Player One');
  assert.equal(normalizePlayerName('A'.repeat(50)).length, 32);
});

test('builds case-insensitive lookup key preserving characters', () => {
  assert.equal(toNameLookupKey('  KrInBoLa  07 '), 'krinbola 07');
  assert.equal(toNameLookupKey('João Pedro'), 'joão pedro');
  assert.equal(toNameLookupKey(''), '');
});
