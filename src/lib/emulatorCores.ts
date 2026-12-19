export interface EmulatorCoreInfo {
  core: string;
  label: string;
  fullName: string;
}

export interface EmulatorCoreOption {
  core: string;
  label: string;
}

const EXT_TO_CORE: Record<string, EmulatorCoreInfo> = {
  '.gba': { core: 'gba', label: 'GBA', fullName: 'Game Boy Advance' },
  '.gb': { core: 'gb', label: 'GB', fullName: 'Game Boy' },
  '.gbc': { core: 'gbc', label: 'GBC', fullName: 'Game Boy Color' },
  '.sfc': { core: 'snes', label: 'SNES', fullName: 'Super Nintendo' },
  '.smc': { core: 'snes', label: 'SNES', fullName: 'Super Nintendo' },
  '.nes': { core: 'nes', label: 'NES', fullName: 'Nintendo (NES)' },
  '.n64': { core: 'n64', label: 'N64', fullName: 'Nintendo 64' },
  '.z64': { core: 'n64', label: 'N64', fullName: 'Nintendo 64' },
  '.v64': { core: 'n64', label: 'N64', fullName: 'Nintendo 64' },
  '.nds': { core: 'nds', label: 'NDS', fullName: 'Nintendo DS' },
  '.md': { core: 'segaMD', label: 'Mega Drive', fullName: 'Mega Drive / Genesis' },
  '.gen': { core: 'segaMD', label: 'Mega Drive', fullName: 'Mega Drive / Genesis' },
  '.smd': { core: 'segaMD', label: 'Mega Drive', fullName: 'Mega Drive / Genesis' },
  '.sms': { core: 'segaMS', label: 'Master System', fullName: 'Master System' },
  '.gg': { core: 'segaGG', label: 'Game Gear', fullName: 'Game Gear' },
  '.iso': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.bin': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.cue': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.chd': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.pbp': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.img': { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  '.cso': { core: 'psp', label: 'PSP', fullName: 'PlayStation Portable (PSP)' },
  '.pce': { core: 'pce', label: 'PC Engine', fullName: 'PC Engine' },
  '.a26': { core: 'atari2600', label: 'Atari 2600', fullName: 'Atari 2600' },
  '.zip': { core: 'arcade', label: 'Arcade / ZIP', fullName: 'Arcade ou ROM compactada' },
};

export const CORE_LABELS: Record<string, EmulatorCoreInfo> = {
  gba: { core: 'gba', label: 'GBA', fullName: 'Game Boy Advance' },
  gb: { core: 'gb', label: 'GB', fullName: 'Game Boy' },
  gbc: { core: 'gbc', label: 'GBC', fullName: 'Game Boy Color' },
  snes: { core: 'snes', label: 'SNES', fullName: 'Super Nintendo' },
  nes: { core: 'nes', label: 'NES', fullName: 'Nintendo (NES)' },
  n64: { core: 'n64', label: 'N64', fullName: 'Nintendo 64' },
  nds: { core: 'nds', label: 'NDS', fullName: 'Nintendo DS' },
  segaMD: { core: 'segaMD', label: 'Mega Drive', fullName: 'Mega Drive / Genesis' },
  segaMS: { core: 'segaMS', label: 'Master System', fullName: 'Master System' },
  segaGG: { core: 'segaGG', label: 'Game Gear', fullName: 'Game Gear' },
  psx: { core: 'psx', label: 'PS1', fullName: 'PlayStation 1' },
  psp: { core: 'psp', label: 'PSP', fullName: 'PlayStation Portable (PSP)' },
  pce: { core: 'pce', label: 'PC Engine', fullName: 'PC Engine' },
  atari2600: { core: 'atari2600', label: 'Atari 2600', fullName: 'Atari 2600' },
  arcade: { core: 'arcade', label: 'Arcade', fullName: 'Arcade' },
};

export const EMULATOR_CORE_OPTIONS: EmulatorCoreOption[] = [
  { core: 'auto', label: 'Detectar automático' },
  { core: 'gba', label: 'GBA' },
  { core: 'snes', label: 'SNES' },
  { core: 'n64', label: 'N64' },
  { core: 'nds', label: 'NDS' },
  { core: 'psx', label: 'PS1' },
  { core: 'psp', label: 'PSP' },
  { core: 'segaMD', label: 'Mega Drive' },
  { core: 'nes', label: 'NES' },
  { core: 'gbc', label: 'GBC' },
  { core: 'gb', label: 'GB' },
  { core: 'arcade', label: 'Arcade' },
];

export const ROM_EXTENSIONS = new Set(Object.keys(EXT_TO_CORE));

export const ROM_ACCEPT_ATTR = [
  ...Array.from(ROM_EXTENSIONS),
  '.swf',
].join(',');

export function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0) return '';
  return filename.slice(dot).toLowerCase();
}

export function isRomExtension(ext: string): boolean {
  return ROM_EXTENSIONS.has(ext.toLowerCase());
}

export function getEmulatorCoreInfo(core: string): EmulatorCoreInfo | null {
  if (!core) return null;
  if (CORE_LABELS[core]) return CORE_LABELS[core];
  const lowered = core.toLowerCase();
  const found = Object.values(CORE_LABELS).find((c) => c.core.toLowerCase() === lowered);
  return found || { core, label: core.toUpperCase(), fullName: core };
}

export function detectEmulatorCore(filename: string, overrideCore?: string): EmulatorCoreInfo | null {
  if (overrideCore && overrideCore !== 'auto') {
    return getEmulatorCoreInfo(overrideCore);
  }
  const ext = getFileExtension(filename);
  return EXT_TO_CORE[ext] || null;
}

export function isAmbiguousRomFile(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext === '.zip' || ext === '.iso';
}
