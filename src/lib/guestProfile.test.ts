import assert from 'node:assert/strict';
import test from 'node:test';
import type { StorageLike } from './accountStorage';
import {
  addGuestFriendByName,
  canUsersChat,
  loadGuestBio,
  loadGuestFriends,
  removeGuestFriend,
  saveGuestBio,
} from './guestProfile';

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

test('guest bio persists per scope', () => {
  const st = makeMemoryStorage();
  saveGuestBio(st, 'guest', 'Curto jogos Flash');
  assert.equal(loadGuestBio(st, 'guest'), 'Curto jogos Flash');
  assert.equal(loadGuestBio(st, 'u_other'), '');
});

test('guest friends can be added, deduplicated, guarded from self, and removed', () => {
  const st = makeMemoryStorage();
  const selfRes = addGuestFriendByName(st, 'guest', 'Player', 'Player', 10);
  assert.equal(selfRes.status, 'self');

  const invalidRes = addGuestFriendByName(st, 'guest', '   ', 'Player', 10);
  assert.equal(invalidRes.status, 'invalid');

  const added = addGuestFriendByName(st, 'guest', 'LucasPS', 'Player', 20);
  assert.equal(added.status, 'added');
  assert.equal(added.friends.length, 1);
  assert.equal(added.friends[0].noEmail, true);

  const dup = addGuestFriendByName(st, 'guest', 'lucasps', 'Player', 30);
  assert.equal(dup.status, 'duplicate');

  const afterRemove = removeGuestFriend(st, 'guest', added.entry!.id);
  assert.equal(afterRemove.length, 0);
  assert.equal(loadGuestFriends(st, 'guest').length, 0);
});

test('canUsersChat blocks messaging in both directions when either user lacks email', () => {
  assert.equal(canUsersChat(true, true).allowed, true);
  assert.equal(canUsersChat(false, true).allowed, false);
  assert.equal(canUsersChat(true, false).allowed, false);
  assert.equal(canUsersChat(false, false).allowed, false);
});
