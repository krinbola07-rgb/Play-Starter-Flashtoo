import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectEmulatorCore,
  getEmulatorCoreInfo,
  isAmbiguousRomFile,
  isRomExtension,
} from './emulatorCores';

test('detects EmulatorJS core and labels from ROM file extensions', () => {
  const gba = detectEmulatorCore('Pokemon Emerald.gba');
  assert.deepEqual(gba, { core: 'gba', label: 'GBA', fullName: 'Game Boy Advance' });

  const snes = detectEmulatorCore('Super Mario World.sfc');
  assert.equal(snes?.core, 'snes');
  assert.equal(snes?.label, 'SNES');

  const psx = detectEmulatorCore('Crash Bandicoot.bin');
  assert.equal(psx?.core, 'psx');

  const psp = detectEmulatorCore('God of War.cso');
  assert.equal(psp?.core, 'psp');

  const md = detectEmulatorCore('Sonic 2.md');
  assert.equal(md?.core, 'segaMD');

  const n64 = detectEmulatorCore('Mario 64.z64');
  assert.equal(n64?.core, 'n64');

  const nds = detectEmulatorCore('New Super Mario.nds');
  assert.equal(nds?.core, 'nds');

  assert.equal(detectEmulatorCore('game.exe'), null);
  assert.equal(detectEmulatorCore('game.html'), null);
  assert.equal(isRomExtension('.gba'), true);
  assert.equal(isRomExtension('.exe'), false);
});

test('supports explicit core override and flags ambiguous .zip/.iso files', () => {
  const overridden = detectEmulatorCore('God of War.iso', 'psp');
  assert.equal(overridden?.core, 'psp');
  assert.equal(overridden?.label, 'PSP');

  const zipAsSnes = detectEmulatorCore('Chrono Trigger.zip', 'snes');
  assert.equal(zipAsSnes?.core, 'snes');

  assert.equal(isAmbiguousRomFile('rom.zip'), true);
  assert.equal(isAmbiguousRomFile('disc.iso'), true);
  assert.equal(isAmbiguousRomFile('game.gba'), false);

  assert.equal(getEmulatorCoreInfo('gba')?.label, 'GBA');
  assert.equal(getEmulatorCoreInfo(''), null);
});
