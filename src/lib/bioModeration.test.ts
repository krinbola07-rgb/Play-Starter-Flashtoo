import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_BIO_LENGTH, moderateBio } from './bioModeration';

test('approves clean gaming bios and normalizes extra whitespace', () => {
  const res = moderateBio('  Curto jogos retrô   e   desafios arcade!  ');
  assert.equal(res.allowed, true);
  assert.equal(res.sanitized, 'Curto jogos retrô e desafios arcade!');
});

test('allows empty bio to clear profile bio', () => {
  const res = moderateBio('   ');
  assert.equal(res.allowed, true);
  assert.equal(res.sanitized, '');
});

test('blocks profanity, slurs, and leetspeak obfuscations', () => {
  assert.equal(moderateBio('Você é um idiota').allowed, false);
  assert.equal(moderateBio('v4i t0m4r n0 cu').allowed, false);
  assert.equal(moderateBio('f*d@ s3 tudo').allowed, false);
  assert.equal(moderateBio('seu m3rd4').allowed, false);
});

test('blocks external links, discord invites, and phone numbers', () => {
  assert.equal(moderateBio('Entre em https://spam.com').allowed, false);
  assert.equal(moderateBio('Meu servidor discord.gg/abc123').allowed, false);
  assert.equal(moderateBio('Chama no 11 99887-6655').allowed, false);
});

test('blocks bios exceeding maximum length', () => {
  const res = moderateBio('a'.repeat(MAX_BIO_LENGTH + 1));
  assert.equal(res.allowed, false);
  assert.equal(res.sanitized.length, MAX_BIO_LENGTH);
});
