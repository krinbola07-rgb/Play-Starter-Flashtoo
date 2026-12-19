import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/ps';
import {
  assignGameToUserFolder,
  createUserFolder,
  deleteUserFolder,
  loadUserFolders,
  mergeGamesWithUserFolders,
  renameUserFolder,
  saveUserFolders,
  toggleGameInUserFolder,
} from './customFolders';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
    removeItem(k: string) {
      map.delete(k);
    },
  };
}

function makeGame(id: string, name: string): GameEntry {
  return {
    id,
    name,
    baseName: name,
    kind: 'html',
    c1: '#1d5bc4',
    c2: '#081b4b',
    cover: `covers/${id}.jpg`,
    bg: '',
    url: `jogos/${id}.html`,
    swf: '',
    platformLabel: 'Web',
    desc: `${name} desc`,
  };
}

test('creates, renames, saves, and loads custom folders scoped per account', () => {
  const storage = makeMemoryStorage();
  const created = createUserFolder([], {
    name: '  Meus Clássicos  ',
    desc: 'Favoritos da semana',
    initialGameIds: ['g1', 'g2'],
    now: 1700000000000,
  });
  assert.ok(created.folder);
  assert.equal(created.folder.name, 'Meus Clássicos');
  assert.deepEqual(created.folder.gameIds, ['g1', 'g2']);

  const renamed = renameUserFolder(created.folders, created.folder.id, {
    name: 'Top Retrô',
    desc: 'Atualizado',
  });
  saveUserFolders(storage, 'u_abc', renamed);

  const loadedUser = loadUserFolders(storage, 'u_abc');
  const loadedGuest = loadUserFolders(storage, 'guest');
  assert.equal(loadedUser.length, 1);
  assert.equal(loadedUser[0].name, 'Top Retrô');
  assert.equal(loadedUser[0].desc, 'Atualizado');
  assert.equal(loadedGuest.length, 0);
});

test('assigns and moves games exclusively between folders and restores them on folder delete', () => {
  const r1 = createUserFolder([], { name: 'Ação', initialGameIds: ['g1'], now: 1 });
  const r2 = createUserFolder(r1.folders, { name: 'Arcade', now: 2 });
  const f1Id = r1.folder!.id;
  const f2Id = r2.folder!.id;

  const moved = assignGameToUserFolder(r2.folders, 'g1', f2Id);
  assert.deepEqual(moved.find((f) => f.id === f1Id)?.gameIds, []);
  assert.deepEqual(moved.find((f) => f.id === f2Id)?.gameIds, ['g1']);

  const toggledOff = toggleGameInUserFolder(moved, f2Id, 'g1');
  assert.equal(toggledOff.added, false);
  assert.deepEqual(toggledOff.folders.find((f) => f.id === f2Id)?.gameIds, []);

  const afterDelete = deleteUserFolder(toggledOff.folders, f1Id);
  assert.equal(afterDelete.length, 1);
});

test('mergeGamesWithUserFolders groups foldered games and hides them from root while keeping empty folders', () => {
  const baseGames: GameEntry[] = [
    makeGame('g1', 'Star Runner'),
    makeGame('g2', 'Quebra Blocos'),
    makeGame('g3', 'Super Mario 64'),
  ];
  const f1 = createUserFolder([], { name: 'Arcade', initialGameIds: ['g1', 'g2'], now: 10 });
  const f2 = createUserFolder(f1.folders, { name: 'Vazia', now: 11 });

  const merged = mergeGamesWithUserFolders(baseGames, f2.folders);
  assert.equal(merged.selectableGames.length, 3);
  assert.equal(merged.menuGames.length, 3); // Vazia folder + Arcade folder + Super Mario 64 at root

  const arcade = merged.menuGames.find((g) => g.name === 'Arcade');
  assert.ok(arcade);
  assert.equal(arcade.kind, 'folder');
  assert.equal(arcade.isUserFolder, true);
  assert.equal(arcade.folderGames?.length, 2);
  assert.equal(merged.gameToFolderMap.g1, arcade.id);
  assert.equal(merged.gameToFolderMap.g2, arcade.id);
  assert.ok(merged.menuGames.some((g) => g.id === 'g3'));
  assert.ok(!merged.menuGames.some((g) => g.id === 'g1'));
});
