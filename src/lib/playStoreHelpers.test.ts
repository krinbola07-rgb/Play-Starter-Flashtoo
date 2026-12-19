import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/ps';
import {
  buildStoreCatalog,
  installUgcRecord,
  installedUgcToGameEntries,
  loadInstalledUgc,
  sanitizeHtmlDownloadFilename,
  sortHotGames,
  sortMostPlayedGlobal,
  uninstallUgcRecord,
  validateUgcSubmission,
  type UgcGameRecord,
} from './playStoreHelpers';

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

test('validates UGC HTML submissions and rejects invalid or oversized HTML', () => {
  const badShort = validateUgcSubmission({
    title: 'A',
    desc: 'Desc valida',
    category: 'Arcade',
    c1: '#1d5bc4',
    c2: '#081b4b',
    htmlContent: '<div>oi</div>',
  });
  assert.equal(badShort.ok, false);

  const noHtml = validateUgcSubmission({
    title: 'Jogo Sem HTML',
    desc: 'Descrição válida aqui',
    category: 'Puzzle',
    c1: '#1d5bc4',
    c2: '#081b4b',
    htmlContent: 'apenas texto puro sem nenhuma tag html valida',
  });
  assert.equal(noHtml.ok, false);

  const valid = validateUgcSubmission({
    title: '  Nave Neon  ',
    desc: '  Desvie dos obstáculos  ',
    category: 'Ação',
    c1: '#e06319',
    c2: '#4d1405',
    htmlContent: '<!doctype html><html><body><canvas id="c"></canvas></body></html>',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.title, 'Nave Neon');
  assert.equal(valid.category, 'Ação');
});

test('sanitizes HTML download filenames cleanly', () => {
  assert.equal(sanitizeHtmlDownloadFilename('Super Aventura: Retrô 64!'), 'super-aventura-retro-64.html');
  assert.equal(sanitizeHtmlDownloadFilename('   '), 'jogo-ps.html');
});

test('sorts Hot and Mais Tempo Jogado (Global) rankings correctly', () => {
  const builtins: GameEntry[] = [
    {
      id: 'g_a',
      name: 'Star Runner',
      baseName: 'Star Runner',
      kind: 'html',
      c1: '#111111',
      c2: '#222222',
      cover: '',
      bg: '',
      url: 'jogos/Star%20Runner.html',
      swf: '',
      desc: 'Nave',
    },
    {
      id: 'g_b',
      name: 'Quebra Blocos',
      baseName: 'Quebra Blocos',
      kind: 'html',
      c1: '#111111',
      c2: '#222222',
      cover: '',
      bg: '',
      url: 'jogos/Quebra%20Blocos.html',
      swf: '',
      desc: 'Cristais',
    },
  ];
  const ugc: UgcGameRecord[] = [
    {
      id: 'ugc_1',
      title: 'Mini Pong',
      desc: 'Pong feito pela comunidade',
      category: 'Arcade',
      authorUid: 'uid_1',
      authorName: 'Carlos',
      c1: '#1d5bc4',
      c2: '#081b4b',
      htmlContent: '<!doctype html><html><body><canvas></canvas></body></html>',
      totalPlayMs: 120_000,
      playCount: 40,
      downloadCount: 15,
      likesCount: 20,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  const catalog = buildStoreCatalog({
    builtinGames: builtins,
    globalStats: {
      g_a: {
        gameId: 'g_a',
        gameName: 'Star Runner',
        sourceKind: 'builtin',
        totalPlayMs: 3_600_000,
        playCount: 10,
        downloadCount: 0,
        likesCount: 1,
        updatedAtMs: 500,
      },
    },
    ugcGames: ugc,
    localPlayStats: {},
  });

  const mostPlayed = sortMostPlayedGlobal(catalog);
  assert.equal(mostPlayed[0].id, 'g_a');
  assert.equal(mostPlayed[1].id, 'ugc_1');

  const hot = sortHotGames(catalog);
  assert.equal(hot[0].id, 'ugc_1'); // highest combined plays + likes + downloads
});

test('installs, converts, and uninstalls UGC HTML games scoped per account', () => {
  const storage = makeMemoryStorage();
  const ugc: UgcGameRecord = {
    id: 'ugc_demo',
    title: 'Labirinto HTML',
    desc: 'Escape do labirinto',
    category: 'Puzzle',
    authorUid: 'u1',
    authorName: 'Ana',
    c1: '#178a5b',
    c2: '#062c1e',
    htmlContent: '<!doctype html><html><body><h1>Labirinto</h1></body></html>',
    totalPlayMs: 0,
    playCount: 0,
    downloadCount: 0,
    likesCount: 0,
    createdAtMs: 100,
    updatedAtMs: 100,
  };

  const res = installUgcRecord(storage, 'u_p1', ugc);
  assert.equal(res.saved, true);
  assert.equal(loadInstalledUgc(storage, 'u_p1').length, 1);
  assert.equal(loadInstalledUgc(storage, 'guest').length, 0);

  const entries = installedUgcToGameEntries(res.records);
  assert.equal(entries[0].sandboxed, true);
  assert.equal(entries[0].isUgc, true);
  assert.ok(entries[0].htmlContent?.includes('Labirinto'));

  const remaining = uninstallUgcRecord(storage, 'u_p1', 'ugc_demo');
  assert.equal(remaining.length, 0);
});
