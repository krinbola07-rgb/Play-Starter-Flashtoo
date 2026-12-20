import test from 'node:test';
import assert from 'node:assert/strict';
import { matchGameAssets, formatGameTitle } from './gameMatcher';

test('matches .swf and .html games with covers and backgrounds of the exact same name', () => {
  const games = matchGameAssets(
    ['Star Runner.html', 'Super Mario 63.swf'],
    ['Star Runner.jpg', 'Super Mario 63.png'],
    ['Star Runner.jpg', 'Super Mario 63.webp']
  );

  assert.equal(games.length, 2);

  const star = games.find((g) => g.baseName === 'Star Runner');
  assert.ok(star);
  assert.equal(star.kind, 'html');
  assert.equal(star.url, 'jogos/Star%20Runner.html');
  assert.equal(star.swf, '');
  assert.equal(star.cover, 'covers/Star%20Runner.jpg');
  assert.equal(star.bg, 'backgrounds/Star%20Runner.jpg');

  const mario = games.find((g) => g.baseName === 'Super Mario 63');
  assert.ok(mario);
  assert.equal(mario.kind, 'swf');
  assert.equal(mario.swf, 'jogos/Super%20Mario%2063.swf');
  assert.equal(mario.url, '');
  assert.equal(mario.cover, 'covers/Super%20Mario%2063.png');
  assert.equal(mario.bg, 'backgrounds/Super%20Mario%2063.webp');
});

test('matches covers and backgrounds case-insensitively while preferring exact case', () => {
  const games = matchGameAssets(
    ['AlienHominid.swf'],
    ['alienhominid.PNG', 'AlienHominid.jpg'],
    ['ALIENHOMINID.WEBP']
  );

  assert.equal(games.length, 1);
  assert.equal(games[0].cover, 'covers/AlienHominid.jpg');
  assert.equal(games[0].bg, 'backgrounds/ALIENHOMINID.WEBP');
});

test('supports folder-based HTML games with index.html and skips folders without index.html', () => {
  const games = matchGameAssets(
    [
      { name: 'SonicFlash', isDirectory: true, hasIndexHtml: true },
      { name: 'EmptyDir', isDirectory: true, hasIndexHtml: false },
    ],
    ['SonicFlash.png'],
    ['SonicFlash.jpg']
  );

  assert.equal(games.length, 1);
  assert.equal(games[0].url, 'jogos/SonicFlash/index.html');
  assert.equal(games[0].cover, 'covers/SonicFlash.png');
  assert.equal(games[0].bg, 'backgrounds/SonicFlash.jpg');
});

test('ignores non-game files and assigns fallback palette when cover/bg are missing', () => {
  const games = matchGameAssets(
    ['.gitkeep', 'README.md', 'jogos.json', 'OnlyGame.swf'],
    [],
    []
  );

  assert.equal(games.length, 1);
  assert.equal(games[0].baseName, 'OnlyGame');
  assert.equal(games[0].cover, '');
  assert.equal(games[0].bg, '');
  assert.match(games[0].c1, /^#[0-9a-f]{6}$/i);
  assert.match(games[0].c2, /^#[0-9a-f]{6}$/i);
});

test('applies optional metadata overrides and cleans underscores in titles', () => {
  assert.equal(formatGameTitle('super_drift_99'), 'super drift 99');

  const games = matchGameAssets(
    ['super_drift_99.swf'],
    [],
    [],
    {
      super_drift_99: {
        name: 'Super Drift 99',
        desc: 'Corrida clássica em Flash.',
      },
    }
  );

  assert.equal(games[0].name, 'Super Drift 99');
  assert.equal(games[0].desc, 'Corrida clássica em Flash.');
});

test('matches retro ROM files with automatic core detection and jogos.json core override', () => {
  const games = matchGameAssets(
    ['Pokemon Emerald.gba', 'God of War.iso', 'setup.exe'],
    ['Pokemon Emerald.png'],
    [],
    {
      'God of War': {
        core: 'psp',
        name: 'God of War PSP',
      },
    }
  );

  assert.equal(games.length, 2);

  const gba = games.find((g) => g.baseName === 'Pokemon Emerald');
  assert.ok(gba);
  assert.equal(gba.kind, 'rom');
  assert.equal(gba.core, 'gba');
  assert.equal(gba.platformLabel, 'GBA');
  assert.equal(gba.rom, 'jogos/Pokemon%20Emerald.gba');
  assert.equal(gba.cover, 'covers/Pokemon%20Emerald.png');

  const psp = games.find((g) => g.baseName === 'God of War');
  assert.ok(psp);
  assert.equal(psp.kind, 'rom');
  assert.equal(psp.core, 'psp');
  assert.equal(psp.platformLabel, 'PSP');
  assert.equal(psp.name, 'God of War PSP');
});

test('supports multi-game folders without index.html as folder entries with nested games', () => {
  const games = matchGameAssets(
    [
      {
        name: 'Retro Classics',
        isDirectory: true,
        hasIndexHtml: false,
        children: ['Retrô Kart.html', 'Retrô Party.html', 'sm64.html'],
      },
    ],
    ['sm-64.jpg'],
    [],
    {
      'Retro Classics': {
        name: 'Retro Classics',
        desc: 'Pasta de jogos clássicos.',
      },
      'Retro Classics/Retrô Kart': {
        desc: 'Corridas em karts em pistas dinâmicas.',
      },
    }
  );

  assert.equal(games.length, 1);
  const folder = games[0];
  assert.equal(folder.kind, 'folder');
  assert.equal(folder.name, 'Retro Classics');
  assert.equal(folder.platformLabel, 'Pasta · 3 jogos');
  assert.equal(folder.cover, 'covers/sm-64.jpg');
  assert.ok(folder.folderGames);
  assert.equal(folder.folderGames?.length, 3);
  const kart = folder.folderGames?.find((g) => g.baseName === 'Retrô Kart');
  assert.ok(kart);
  assert.equal(kart.url, 'jogos/Retro%20Classics/Retr%C3%B4%20Kart.html');
  assert.equal(kart.desc, 'Corridas em karts em pistas dinâmicas.');
});

test('supports safe https:// url override for html games and ignores unsafe schemes', () => {
  const games = matchGameAssets(
    ['DirectGame.html', 'UnsafeJs.html', 'InsecureHttp.html'],
    [],
    [],
    {
      DirectGame: {
        url: ' https://example.com/game/ ',
      },
      UnsafeJs: {
        url: 'javascript:alert(1)',
      },
      InsecureHttp: {
        url: 'http://example.com/game/',
      },
    }
  );

  const direct = games.find((g) => g.baseName === 'DirectGame');
  assert.ok(direct);
  assert.equal(direct.url, 'https://example.com/game/');

  const unsafe = games.find((g) => g.baseName === 'UnsafeJs');
  assert.ok(unsafe);
  assert.equal(unsafe.url, 'jogos/UnsafeJs.html');

  const insecure = games.find((g) => g.baseName === 'InsecureHttp');
  assert.ok(insecure);
  assert.equal(insecure.url, 'jogos/InsecureHttp.html');
});
