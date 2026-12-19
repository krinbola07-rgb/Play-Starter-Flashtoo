import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allocateSlotAppName,
  DEFAULT_APP_NAME,
  loadActiveSessionUid,
  loadSessionAppMap,
  registerSessionMapping,
  removeSessionMapping,
  saveActiveSessionUid,
  type SessionStorageLike,
} from './sessionRegistry';

function createMemStorage(): SessionStorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    setItem: (k, v) => {
      m.set(k, v);
    },
    removeItem: (k) => {
      m.delete(k);
    },
  };
}

test('allocates [DEFAULT] first then unique named ps_slot apps', () => {
  assert.equal(allocateSlotAppName([]), DEFAULT_APP_NAME);
  assert.equal(allocateSlotAppName([DEFAULT_APP_NAME]), 'ps_slot_1');
  assert.equal(allocateSlotAppName([DEFAULT_APP_NAME, 'ps_slot_1']), 'ps_slot_2');
  assert.equal(allocateSlotAppName([DEFAULT_APP_NAME, 'ps_slot_2']), 'ps_slot_1');
});

test('registers multiple uid-to-app mappings without dropping other accounts', () => {
  const s = createMemStorage();
  registerSessionMapping(s, 'uidA', DEFAULT_APP_NAME);
  registerSessionMapping(s, 'uidB', 'ps_slot_1');

  const map = loadSessionAppMap(s);
  assert.deepEqual(map, { uidA: DEFAULT_APP_NAME, uidB: 'ps_slot_1' });

  // Reassigning a slot replaces the old UID bound to that same slot only.
  registerSessionMapping(s, 'uidC', 'ps_slot_1');
  assert.deepEqual(loadSessionAppMap(s), { uidA: DEFAULT_APP_NAME, uidC: 'ps_slot_1' });

  removeSessionMapping(s, 'uidA');
  assert.deepEqual(loadSessionAppMap(s), { uidC: 'ps_slot_1' });
});

test('persists active session UID and guest mode independently', () => {
  const s = createMemStorage();
  assert.equal(loadActiveSessionUid(s), null);
  saveActiveSessionUid(s, 'uidB');
  assert.equal(loadActiveSessionUid(s), 'uidB');
  saveActiveSessionUid(s, null);
  assert.equal(loadActiveSessionUid(s), null);
});
