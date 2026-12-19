import assert from 'node:assert/strict';
import test from 'node:test';
import { maskEmail } from './maskEmail';

test('masks standard emails keeping first two characters and domain', () => {
  assert.equal(maskEmail('kris@gmail.com'), 'kr****@gmail.com');
  assert.equal(maskEmail('usuario.teste@outlook.com'), 'us***********@outlook.com');
});

test('masks short local-parts cleanly without exposing full local-part', () => {
  assert.equal(maskEmail('a@gmail.com'), '*@gmail.com');
  assert.equal(maskEmail('ab@gmail.com'), 'a*@gmail.com');
  assert.equal(maskEmail('abc@gmail.com'), 'ab****@gmail.com');
});

test('is idempotent and handles empty or malformed values safely', () => {
  assert.equal(maskEmail(''), '');
  assert.equal(maskEmail(null), '');
  assert.equal(maskEmail(undefined), '');
  assert.equal(maskEmail('kr****@gmail.com'), 'kr****@gmail.com');
});
