import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getStorageScope,
  loadSavedAccounts,
  loadScopedAsset,
  loadScopedSettings,
  migrateLegacyStorageOnce,
  removeSavedAccount,
  saveScopedAsset,
  saveScopedSettings,
  type StorageLike,
  upsertSavedAccount,
} from './accountStorage';
import { DEF_SETTINGS } from './psConstants';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('isolates settings, photo, and avatar per account scope and guest', () => {
  const store = createMemoryStorage();
  const scopeA = getStorageScope('uidA');
  const scopeB = getStorageScope('uidB');
  const guest = getStorageScope(null);

  saveScopedSettings(store, scopeA, { ...DEF_SETTINGS, name: 'Ana', theme: 2, vol: 40 });
  saveScopedSettings(store, scopeB, { ...DEF_SETTINGS, name: 'Bruno', theme: 3, vol: 90 });
  saveScopedAsset(store, 'ps_photo', scopeA, 'data:image/jpeg;base64,AAA');
  saveScopedAsset(store, 'ps_avatar', scopeB, 'data:image/jpeg;base64,BBB');

  assert.equal(loadScopedSettings(store, scopeA).name, 'Ana');
  assert.equal(loadScopedSettings(store, scopeA).theme, 2);
  assert.equal(loadScopedSettings(store, scopeB).name, 'Bruno');
  assert.equal(loadScopedSettings(store, scopeB).theme, 3);
  assert.equal(loadScopedSettings(store, guest).name, DEF_SETTINGS.name);
  assert.equal(loadScopedSettings(store, guest).theme, DEF_SETTINGS.theme);

  assert.equal(loadScopedAsset(store, 'ps_photo', scopeA), 'data:image/jpeg;base64,AAA');
  assert.equal(loadScopedAsset(store, 'ps_photo', scopeB), '');
  assert.equal(loadScopedAsset(store, 'ps_avatar', scopeA), '');
  assert.equal(loadScopedAsset(store, 'ps_avatar', scopeB), 'data:image/jpeg;base64,BBB');
});

test('migrates legacy global keys only once to the first signed-in account', () => {
  const store = createMemoryStorage({
    ps_set: JSON.stringify({ ...DEF_SETTINGS, name: 'Legacy', theme: 1 }),
    ps_photo: 'https://example.com/bg.jpg',
    ps_avatar: 'https://example.com/av.jpg',
  });

  assert.equal(migrateLegacyStorageOnce(store, 'firstUser'), true);
  assert.equal(migrateLegacyStorageOnce(store, 'secondUser'), false);

  assert.equal(loadScopedSettings(store, getStorageScope('firstUser')).theme, 1);
  assert.equal(
    loadScopedAsset(store, 'ps_photo', getStorageScope('firstUser')),
    'https://example.com/bg.jpg'
  );
  assert.equal(loadScopedSettings(store, getStorageScope('secondUser')).theme, DEF_SETTINGS.theme);
  assert.equal(loadScopedAsset(store, 'ps_photo', getStorageScope('secondUser')), '');
});

test('upserts, masks emails, sorts by lastUsedAt, and removes saved account slots', () => {
  const store = createMemoryStorage();

  upsertSavedAccount(store, {
    uid: 'u1',
    accountName: 'Ana',
    email: 'ana.silva@gmail.com',
    now: 100,
  });
  upsertSavedAccount(store, {
    uid: 'u2',
    accountName: 'Bruno',
    email: 'bruno99@outlook.com',
    now: 200,
  });

  let accounts = loadSavedAccounts(store);
  assert.equal(accounts.length, 2);
  assert.equal(accounts[0].uid, 'u2');
  assert.equal(accounts[0].emailMasked.includes('***'), true);
  assert.equal(accounts[1].uid, 'u1');

  accounts = upsertSavedAccount(store, {
    uid: 'u1',
    accountName: 'Ana Pro',
    now: 300,
  });
  assert.equal(accounts[0].uid, 'u1');
  assert.equal(accounts[0].accountName, 'Ana Pro');

  accounts = removeSavedAccount(store, 'u2');
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].uid, 'u1');
});
