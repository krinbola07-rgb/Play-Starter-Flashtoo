import assert from 'node:assert/strict';
import test from 'node:test';
import type { StorageLike } from './accountStorage';
import {
  computeCropDrawRect,
  formatPlayTimePt,
  getRecentGames,
  getTotalPlayTimeMs,
  loadCustomPresence,
  loadFavorites,
  loadPlayStats,
  loadProfileAccent,
  recordPlaySession,
  saveCustomPresence,
  saveFavorites,
  saveProfileAccent,
  sortGamesWithFavorites,
  toggleFavoriteId,
} from './playerData';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('favorites toggle, persist per scope, and sort first', () => {
  const st = makeMemoryStorage();
  const r1 = toggleFavoriteId([], 'g2');
  assert.deepEqual(r1, { next: ['g2'], added: true });
  saveFavorites(st, 'guest', r1.next);
  assert.deepEqual(loadFavorites(st, 'guest'), ['g2']);
  assert.deepEqual(loadFavorites(st, 'u_other'), []);

  const games = [{ id: 'g1' }, { id: 'g2' }, { id: 'g3' }];
  assert.deepEqual(
    sortGamesWithFavorites(games, ['g3', 'g2']).map((g) => g.id),
    ['g3', 'g2', 'g1']
  );

  const r2 = toggleFavoriteId(r1.next, 'g2');
  assert.deepEqual(r2, { next: [], added: false });
});

test('play stats accumulate duration, count sessions, and sort recent games', () => {
  const st = makeMemoryStorage();
  recordPlaySession(st, 'guest', { gameId: 'a', name: 'Alpha', durationMs: 90_000, playedAt: 100 });
  recordPlaySession(st, 'guest', { gameId: 'b', name: 'Beta', durationMs: 3_720_000, playedAt: 200 });
  recordPlaySession(st, 'guest', { gameId: 'a', name: 'Alpha', durationMs: 30_000, playedAt: 300 });

  const stats = loadPlayStats(st, 'guest');
  assert.equal(stats.a.totalMs, 120_000);
  assert.equal(stats.a.sessions, 2);
  assert.equal(getTotalPlayTimeMs(stats), 3_840_000);

  const recent = getRecentGames(stats);
  assert.deepEqual(recent.map((r) => r.gameId), ['a', 'b']);

  assert.equal(formatPlayTimePt(20_000), '< 1 min');
  assert.equal(formatPlayTimePt(120_000), '2 min');
  assert.equal(formatPlayTimePt(3_600_000), '1h');
  assert.equal(formatPlayTimePt(3_720_000), '1h 2min');
});

test('custom presence and profile accent persist and clamp safely', () => {
  const st = makeMemoryStorage();
  saveCustomPresence(st, 'u_1', { mode: 'dnd', note: '  Jogando ranked  ' });
  assert.deepEqual(loadCustomPresence(st, 'u_1'), { mode: 'dnd', note: 'Jogando ranked' });
  assert.deepEqual(loadCustomPresence(st, 'guest'), { mode: 'online', note: '' });

  saveProfileAccent(st, 'u_1', 'gold');
  assert.equal(loadProfileAccent(st, 'u_1'), 'gold');
  saveProfileAccent(st, 'u_1', 'invalid-accent');
  assert.equal(loadProfileAccent(st, 'u_1'), 'ps-blue');
});

test('computeCropDrawRect covers viewport and clamps offsets inside image bounds', () => {
  // Square crop on 1600x800 landscape image at zoom 1
  const c1 = computeCropDrawRect({
    imgW: 1600,
    imgH: 800,
    cropW: 200,
    cropH: 200,
    zoom: 1,
    offsetX: 999,
    offsetY: 999,
  });
  assert.equal(c1.sw, 800);
  assert.equal(c1.sh, 800);
  assert.equal(c1.clampedOffsetX, c1.maxOffsetX);
  assert.equal(c1.clampedOffsetY, 0);
  assert.equal(c1.sx, 0);
  assert.equal(c1.sy, 0);

  // Zoom 2x centers cleanly and doubles crop precision
  const c2 = computeCropDrawRect({
    imgW: 1000,
    imgH: 1000,
    cropW: 200,
    cropH: 200,
    zoom: 2,
    offsetX: 0,
    offsetY: 0,
  });
  assert.equal(c2.sw, 500);
  assert.equal(c2.sh, 500);
  assert.equal(c2.sx, 250);
  assert.equal(c2.sy, 250);
});
