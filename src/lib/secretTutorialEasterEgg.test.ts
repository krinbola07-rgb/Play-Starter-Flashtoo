import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAKE_DOWNLOAD_LOGS,
  FAKE_TUTORIAL_STEPS,
  KONAMI_SEQUENCE,
  loadUnlockedSecretThemes,
  matchSecretKeyBuffer,
  SECRET_THEME_HYPERCAM_ID,
  SECRET_THEMES,
  unlockSecretTheme,
} from './secretTutorialEasterEgg';

test('matchSecretKeyBuffer triggers on Konami sequence and hypercam word', () => {
  let buf: string[] = [];
  for (let i = 0; i < KONAMI_SEQUENCE.length - 1; i++) {
    const res = matchSecretKeyBuffer(buf, KONAMI_SEQUENCE[i]);
    assert.equal(res.matched, false);
    buf = res.nextBuffer;
  }
  const doneKonami = matchSecretKeyBuffer(buf, KONAMI_SEQUENCE[KONAMI_SEQUENCE.length - 1]);
  assert.equal(doneKonami.matched, true);

  let wordBuf: string[] = [];
  for (const ch of 'hyperca') {
    const res = matchSecretKeyBuffer(wordBuf, ch);
    assert.equal(res.matched, false);
    wordBuf = res.nextBuffer;
  }
  const doneWord = matchSecretKeyBuffer(wordBuf, 'm');
  assert.equal(doneWord.matched, true);
});

test('unlockSecretTheme persists unlocked theme idempotently', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.deepEqual(loadUnlockedSecretThemes(storage), []);

  const first = unlockSecretTheme(storage, SECRET_THEME_HYPERCAM_ID);
  assert.equal(first.newlyUnlocked, true);
  assert.deepEqual(first.unlocked, [SECRET_THEME_HYPERCAM_ID]);

  const second = unlockSecretTheme(storage, SECRET_THEME_HYPERCAM_ID);
  assert.equal(second.newlyUnlocked, false);
  assert.deepEqual(second.unlocked, [SECRET_THEME_HYPERCAM_ID]);

  const invalid = unlockSecretTheme(storage, 'nonexistent');
  assert.equal(invalid.newlyUnlocked, false);
  assert.deepEqual(invalid.unlocked, [SECRET_THEME_HYPERCAM_ID]);
});

test('secret tutorial steps, fake logs and secret theme colors are defined', () => {
  assert.ok(FAKE_TUTORIAL_STEPS.length >= 4);
  assert.ok(FAKE_DOWNLOAD_LOGS.length >= 4);
  assert.ok(SECRET_THEMES.some((t) => t.id === SECRET_THEME_HYPERCAM_ID));
});
