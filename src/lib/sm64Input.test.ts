import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSm64KeySpec,
  isFireTvUserAgent,
  resolveFireStickAction,
  resolveStickDirections,
  SM64_KEY_BINDINGS,
} from './sm64Input';

test('SM64 key bindings match Emscripten SDL2 expectations', () => {
  assert.deepEqual(getSm64KeySpec('up'), {
    action: 'up',
    key: 'ArrowUp',
    code: 'ArrowUp',
    keyCode: 38,
    which: 38,
    label: 'Mover cima',
  });
  assert.equal(SM64_KEY_BINDINGS.jump.key, 'x');
  assert.equal(SM64_KEY_BINDINGS.jump.keyCode, 88);
  assert.equal(SM64_KEY_BINDINGS.attack.key, 'c');
  assert.equal(SM64_KEY_BINDINGS.attack.keyCode, 67);
  assert.equal(SM64_KEY_BINDINGS.crouch.key, ' ');
  assert.equal(SM64_KEY_BINDINGS.crouch.code, 'Space');
  assert.equal(SM64_KEY_BINDINGS.crouch.keyCode, 32);
  assert.equal(SM64_KEY_BINDINGS.start.key, 'Enter');
  assert.equal(SM64_KEY_BINDINGS.start.keyCode, 13);
});

test('resolveStickDirections respects deadzone and 8-way diagonals', () => {
  assert.deepEqual(resolveStickDirections(0.1, -0.1), []);
  assert.deepEqual(resolveStickDirections(0.8, 0), ['right']);
  assert.deepEqual(resolveStickDirections(-0.7, -0.7), ['up', 'left']);
  assert.deepEqual(resolveStickDirections(0.5, 0.9), ['down', 'right']);
});

test('resolveFireStickAction maps Fire TV D-pad to move and center button to jump', () => {
  assert.equal(resolveFireStickAction('ArrowUp', 38), 'up');
  assert.equal(resolveFireStickAction('Unidentified', 19), 'up');
  assert.equal(resolveFireStickAction('ArrowDown', 40), 'down');
  assert.equal(resolveFireStickAction('Unidentified', 20), 'down');
  assert.equal(resolveFireStickAction('ArrowLeft', 37), 'left');
  assert.equal(resolveFireStickAction('Unidentified', 21), 'left');
  assert.equal(resolveFireStickAction('ArrowRight', 39), 'right');
  assert.equal(resolveFireStickAction('Unidentified', 22), 'right');
  assert.equal(resolveFireStickAction('Enter', 13), 'jump');
  assert.equal(resolveFireStickAction('Select', 23), 'jump');
  assert.equal(resolveFireStickAction('DPadCenter', 23), 'jump');
  assert.equal(resolveFireStickAction('Ok', 0), 'jump');
  assert.equal(resolveFireStickAction('NumpadEnter', 13), 'jump');
  assert.equal(resolveFireStickAction('MediaPlayPause', 179), 'start');
  assert.equal(resolveFireStickAction('MediaFastForward', 228), 'attack');
  assert.equal(resolveFireStickAction('MediaRewind', 227), 'crouch');
  assert.equal(resolveFireStickAction('Escape', 27), null);
});

test('isFireTvUserAgent detects Amazon Fire TV / Silk and skips phones/desktop', () => {
  assert.equal(isFireTvUserAgent('Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/110.2.1'), true);
  assert.equal(isFireTvUserAgent('Mozilla/5.0 (Linux; Android 11; Pixel 6) AppleWebKit/537.36 Mobile Safari/537.36'), false);
  assert.equal(isFireTvUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'), false);
});
