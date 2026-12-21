import test from 'node:test';
import assert from 'node:assert/strict';
import { getGameControlProfile } from './gameControls';

test('returns exact virtual profile for Super Mario 64', () => {
  const profile = getGameControlProfile('sm-64', 'Super Mario 64');
  assert.equal(profile.mode, 'virtual');
  assert.ok(profile.bindings.length >= 4);
});

test('matches new famous ports case- and punctuation-insensitively', () => {
  const sh = getGameControlProfile('Silent Hill Origins', 'Silent Hill: Origins');
  assert.equal(sh.mode, 'native-touch');
  assert.equal(sh.key, 'silent hill origins');

  const sa = getGameControlProfile('GTA San Andreas', 'GTA: San Andreas');
  assert.equal(sa.key, 'gta san andreas');
  assert.equal(sa.mode, 'native-touch');

  const ctw = getGameControlProfile('GTA Chinatown Wars', 'GTA: Chinatown Wars');
  assert.equal(ctw.key, 'gta chinatown wars');

  const cave = getGameControlProfile('Cave Story', 'Cave Story');
  assert.equal(cave.key, 'cave story');

  const nfs = getGameControlProfile('Need for Speed Most Wanted', 'Need for Speed: Most Wanted');
  assert.equal(nfs.mode, 'gamepad-keyboard');
});

test('falls back cleanly to default profile for unknown games', () => {
  const profile = getGameControlProfile('Unknown Game 99', 'Unknown Game 99');
  assert.equal(profile.key, 'default');
  assert.ok(profile.bindings.length >= 2);
});
