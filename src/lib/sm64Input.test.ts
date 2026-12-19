import test from 'node:test';
import assert from 'node:assert/strict';
import { getSm64KeySpec, resolveStickDirections, SM64_KEY_BINDINGS } from './sm64Input';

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
