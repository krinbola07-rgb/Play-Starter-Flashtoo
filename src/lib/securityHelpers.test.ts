import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLOUD_AVATAR_MAX_CHARS,
  DEFAULT_PRIVACY,
  NAME_CHANGE_COOLDOWN_MS,
  formatNameCooldownPt,
  getNameChangeCooldownState,
  injectSafeUgcCsp,
  loadPrivacySettings,
  normalizePrivacySettings,
  sanitizeCloudProfileMedia,
  sanitizeCssImageUrl,
  sanitizePhotoUrl,
  savePrivacySettings,
} from './securityHelpers';

test('sanitizeCssImageUrl allows valid https, safe relative paths, and safe data images only', () => {
  assert.equal(sanitizeCssImageUrl('https://example.com/wall.jpg'), 'https://example.com/wall.jpg');
  assert.equal(sanitizeCssImageUrl('covers/Solara.jpg'), 'covers/Solara.jpg');
  assert.equal(sanitizeCssImageUrl('./backgrounds/Solara.jpg'), './backgrounds/Solara.jpg');
  assert.equal(sanitizeCssImageUrl('../secret/a.jpg'), '');
  assert.equal(sanitizeCssImageUrl('//evil.com/a.jpg'), '');
  assert.equal(sanitizeCssImageUrl('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(sanitizeCssImageUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeCssImageUrl('http://example.com/wall.jpg'), '');
  assert.equal(sanitizeCssImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeCssImageUrl('https://example.com/a.jpg");background:url(x'), '');
  assert.equal(sanitizeCssImageUrl('https://example.com/a.jpg) ; color:red'), '');
  assert.equal(sanitizeCssImageUrl('data:image/png;base64,AAAA', false), '');
});

test('sanitizePhotoUrl rejects non-https, data urls, long strings, and CSS break chars', () => {
  assert.equal(sanitizePhotoUrl('https://cdn.example.com/u/1.webp'), 'https://cdn.example.com/u/1.webp');
  assert.equal(sanitizePhotoUrl('http://cdn.example.com/u/1.webp'), '');
  assert.equal(sanitizePhotoUrl('data:image/png;base64,AAAA'), '');
  assert.equal(sanitizePhotoUrl('https://cdn.example.com/a"b.png'), '');
  assert.equal(sanitizePhotoUrl(`https://cdn.example.com/${'a'.repeat(520)}`), '');
});

test('sanitizeCloudProfileMedia accepts canonical presets, compact raster data URLs, and https', () => {
  assert.equal(sanitizeCloudProfileMedia('preset:saga-cobalt-knight'), 'preset:saga-cobalt-knight');
  assert.equal(sanitizeCloudProfileMedia('preset:game-banner-game_1'), 'preset:game-banner-game_1');
  assert.equal(sanitizeCloudProfileMedia('preset:../bad'), '');
  assert.equal(
    sanitizeCloudProfileMedia('data:image/jpeg;base64,/9j/4AAQSkZJRg==', CLOUD_AVATAR_MAX_CHARS),
    'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  );
  assert.equal(sanitizeCloudProfileMedia('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(
    sanitizeCloudProfileMedia(`data:image/jpeg;base64,${'A'.repeat(100)}`, 40),
    '',
  );
  assert.equal(sanitizeCloudProfileMedia('https://cdn.example.com/avatar.jpg'), 'https://cdn.example.com/avatar.jpg');
  assert.equal(sanitizeCloudProfileMedia('javascript:alert(1)'), '');
});

test('7-day name change cooldown state and formatting', () => {
  const base = 1_700_000_000_000;
  assert.deepEqual(getNameChangeCooldownState(null, base), {
    allowed: true,
    remainingMs: 0,
    nextAllowedAtMs: null,
  });

  const twoDaysLater = base + 2 * 24 * 60 * 60 * 1000;
  const mid = getNameChangeCooldownState(base, twoDaysLater);
  assert.equal(mid.allowed, false);
  assert.equal(mid.remainingMs, 5 * 24 * 60 * 60 * 1000);
  assert.equal(formatNameCooldownPt(mid.remainingMs), '5d restantes');

  const done = getNameChangeCooldownState(base, base + NAME_CHANGE_COOLDOWN_MS);
  assert.equal(done.allowed, true);
  assert.equal(done.remainingMs, 0);
  assert.equal(formatNameCooldownPt(0), 'Disponível agora');
  assert.equal(formatNameCooldownPt(3 * 60 * 60 * 1000 + 20 * 60 * 1000), '3h 20min restantes');
});

test('privacy settings normalize and persist safely', () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  assert.deepEqual(loadPrivacySettings(storage, 'u1'), DEFAULT_PRIVACY);
  savePrivacySettings(storage, 'u1', {
    ...DEFAULT_PRIVACY,
    showPlayTime: false,
    showFollowers: false,
    discoverableByEmail: false,
  });

  const loaded = loadPrivacySettings(storage, 'u1');
  assert.equal(loaded.showPlayTime, false);
  assert.equal(loaded.showFollowers, false);
  assert.equal(loaded.discoverableByEmail, false);
  assert.equal(loaded.showPlayedGames, true);

  assert.deepEqual(normalizePrivacySettings({ showFriends: 'invalid' }), DEFAULT_PRIVACY);
});

test('injectSafeUgcCsp inserts restrictive CSP meta into head or wraps fragments', () => {
  const withHead = injectSafeUgcCsp('<!DOCTYPE html><html><head><title>G</title></head><body>ok</body></html>');
  assert.match(withHead, /http-equiv="Content-Security-Policy"/);
  assert.match(withHead, /object-src 'none'/);
  assert.match(withHead, /form-action 'none'/);
  assert.match(withHead, /base-uri 'none'/);

  const frag = injectSafeUgcCsp('<canvas></canvas><script>1+1</script>');
  assert.match(frag, /^<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy"/);
  assert.match(frag, /<canvas><\/canvas>/);
});
