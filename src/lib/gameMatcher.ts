import type { GameEntry } from '../types/ps';
import { detectEmulatorCore, isRomExtension } from './emulatorCores';

export interface GameFolderEntry {
  name: string;
  isDirectory: boolean;
  hasIndexHtml?: boolean;
  children?: Array<string | GameFolderEntry>;
}

export interface GameMetadataOverride {
  name?: string;
  desc?: string;
  c1?: string;
  c2?: string;
  core?: string;
  url?: string;
}

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const GAME_EXTENSIONS = new Set(['.swf', '.html', '.htm']);
const IGNORED_DOC_FILES = new Set([
  'readme.md',
  'leia-me.md',
  'leiame.md',
  'instrucoes.md',
  'como_usar.md',
  'changelog.md',
  'license.md',
  'contributing.md',
  'notes.md',
  'todo.md',
]);

const FALLBACK_PALETTES: Array<[string, string]> = [
  ['#ff8a1f', '#4a0e8f'],
  ['#25d6a3', '#0a3a6b'],
  ['#ff4d6d', '#2b0a3d'],
  ['#ffd23f', '#7a1d00'],
  ['#4cc9f0', '#240046'],
  ['#b8f35a', '#0b3d2e'],
  ['#ff6b35', '#1d3557'],
  ['#a78bfa', '#1e1b4b'],
];

function splitExt(filename: string): { base: string; ext: string } {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0) return { base: filename, ext: '' };
  return {
    base: filename.slice(0, dot),
    ext: filename.slice(dot).toLowerCase(),
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function encodeSegments(segments: string[]): string {
  return segments.map((seg) => encodeURIComponent(seg)).join('/');
}

function buildImageIndex(files: string[]): Map<string, { exact: string; ci: string }> {
  const exactMap = new Map<string, string>();
  const ciMap = new Map<string, string>();

  for (const file of files) {
    if (!file || file.startsWith('.')) continue;
    const { base, ext } = splitExt(file);
    if (!IMAGE_EXTENSIONS.has(ext)) continue;
    if (!exactMap.has(base)) exactMap.set(base, file);
    const lower = base.toLowerCase();
    if (!ciMap.has(lower)) ciMap.set(lower, file);
  }

  const combined = new Map<string, { exact: string; ci: string }>();
  for (const [k, v] of ciMap.entries()) {
    combined.set(k, { exact: exactMap.get(k) || '', ci: v });
  }
  for (const [k, v] of exactMap.entries()) {
    const entry = combined.get(k.toLowerCase());
    if (entry) {
      entry.exact = v;
    }
  }
  return combined;
}

function findMatchingImage(
  baseName: string,
  folderName: 'covers' | 'backgrounds',
  files: string[],
  index: Map<string, { exact: string; ci: string }>
): string {
  const exact = files.find((f) => {
    if (!f || f.startsWith('.')) return false;
    const { base, ext } = splitExt(f);
    return IMAGE_EXTENSIONS.has(ext) && base === baseName;
  });
  if (exact) return encodeSegments([folderName, exact]);

  const ci = index.get(baseName.toLowerCase())?.ci;
  if (ci) return encodeSegments([folderName, ci]);

  return '';
}

export function formatGameTitle(baseName: string): string {
  if (!baseName) return 'Jogo';
  const cleaned = baseName.includes(' ') ? baseName : baseName.replace(/_/g, ' ');
  return cleaned.trim() || baseName;
}

function lookupOverride(
  metadataOverrides: Record<string, GameMetadataOverride>,
  keys: string[]
): GameMetadataOverride {
  for (const key of keys) {
    if (!key) continue;
    if (metadataOverrides[key]) return metadataOverrides[key];
    const lower = key.toLowerCase();
    if (metadataOverrides[lower]) return metadataOverrides[lower];
  }
  return {};
}

function resolveSafeExternalUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^https:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function matchGameAssetsInternal(
  gameEntries: Array<string | GameFolderEntry>,
  coverFiles: string[],
  backgroundFiles: string[],
  metadataOverrides: Record<string, GameMetadataOverride>,
  parentFolders: string[]
): GameEntry[] {
  const coverIndex = buildImageIndex(coverFiles);
  const bgIndex = buildImageIndex(backgroundFiles);

  const normalizedEntries: GameFolderEntry[] = gameEntries.map((entry) => {
    if (typeof entry === 'string') {
      if (entry.endsWith('/')) {
        return { name: entry.slice(0, -1), isDirectory: true, hasIndexHtml: true };
      }
      return { name: entry, isDirectory: false };
    }
    return entry;
  });

  const games: GameEntry[] = [];
  const seenBaseNames = new Set<string>();

  for (const entry of normalizedEntries) {
    if (!entry.name || entry.name.startsWith('.')) continue;

    let baseName = '';
    let kind: 'swf' | 'html' | 'rom' | 'folder' = 'html';
    let url = '';
    let swf = '';
    let rom = '';
    let core = '';
    let platformLabel = '';
    let folderGames: GameEntry[] | undefined;

    if (entry.isDirectory) {
      if (entry.hasIndexHtml !== false) {
        baseName = entry.name;
        kind = 'html';
        url = encodeSegments(['jogos', ...parentFolders, entry.name, 'index.html']);
      } else if (entry.children && entry.children.length > 0 && parentFolders.length === 0) {
        const nestedGames = matchGameAssetsInternal(
          entry.children,
          coverFiles,
          backgroundFiles,
          metadataOverrides,
          [...parentFolders, entry.name]
        );
        if (nestedGames.length === 0) continue;
        baseName = entry.name;
        kind = 'folder';
        folderGames = nestedGames;
        platformLabel = `Pasta · ${nestedGames.length} ${nestedGames.length === 1 ? 'jogo' : 'jogos'}`;
      } else {
        continue;
      }
    } else {
      const { base, ext } = splitExt(entry.name);
      if (IGNORED_DOC_FILES.has(entry.name.toLowerCase())) continue;
      const isRom = isRomExtension(ext);
      if ((!GAME_EXTENSIONS.has(ext) && !isRom) || !base) continue;
      baseName = base;
      if (ext === '.swf') {
        kind = 'swf';
        swf = encodeSegments(['jogos', ...parentFolders, entry.name]);
        platformLabel = 'Flash';
      } else if (isRom) {
        kind = 'rom';
        rom = encodeSegments(['jogos', ...parentFolders, entry.name]);
      } else {
        kind = 'html';
        url = encodeSegments(['jogos', ...parentFolders, entry.name]);
        platformLabel = 'Web';
      }
    }

    const dedupeKey = `${parentFolders.join('/')}::${baseName.toLowerCase()}::${kind}`;
    if (seenBaseNames.has(dedupeKey)) continue;
    seenBaseNames.add(dedupeKey);

    const relFolderPrefix = parentFolders.length > 0 ? `${parentFolders.join('/')}/` : '';
    let cover =
      findMatchingImage(baseName, 'covers', coverFiles, coverIndex) ||
      (kind !== 'folder' && baseName.toLowerCase() === 'sm64'
        ? findMatchingImage('sm-64', 'covers', coverFiles, coverIndex)
        : '');
    let bg =
      findMatchingImage(baseName, 'backgrounds', backgroundFiles, bgIndex) ||
      (kind !== 'folder' && baseName.toLowerCase() === 'sm64'
        ? findMatchingImage('sm-64', 'backgrounds', backgroundFiles, bgIndex)
        : '');

    if (kind === 'folder' && folderGames) {
      if (!cover) cover = folderGames.find((g) => g.cover)?.cover || '';
      if (!bg) bg = folderGames.find((g) => g.bg)?.bg || '';
    }

    const override = lookupOverride(metadataOverrides, [
      `${relFolderPrefix}${baseName}`,
      `${relFolderPrefix}${entry.name}`,
      baseName,
      entry.name,
    ]);

    if (kind === 'rom') {
      const detected = detectEmulatorCore(entry.name, override.core);
      core = detected?.core || 'arcade';
      platformLabel = detected?.label || 'Emulador';
    } else if (kind === 'html') {
      const safeExternalUrl = resolveSafeExternalUrl(override.url);
      if (safeExternalUrl) {
        url = safeExternalUrl;
      }
    }

    const idSeed = parentFolders.length > 0 ? `${parentFolders.join('/')}/${entry.name}` : entry.name;
    const palette = FALLBACK_PALETTES[hashString(idSeed) % FALLBACK_PALETTES.length];
    const displayName = override.name || formatGameTitle(baseName);
    const defaultDesc =
      kind === 'folder'
        ? `Pasta com ${folderGames?.length || 0} ${(folderGames?.length || 0) === 1 ? 'jogo' : 'jogos'}.`
        : kind === 'swf'
        ? 'Jogo Flash (.swf) pronto para jogar com Ruffle.'
        : kind === 'rom'
        ? `ROM de ${platformLabel} pronta para jogar no emulador.`
        : 'Jogo Web (.html) pronto para iniciar.';

    games.push({
      id: `game_${hashString(idSeed).toString(36)}`,
      name: displayName,
      baseName,
      kind,
      c1: override.c1 || palette[0],
      c2: override.c2 || palette[1],
      cover,
      bg,
      url,
      swf,
      ...(kind === 'rom' ? { rom, core, platformLabel } : { platformLabel }),
      ...(folderGames ? { folderGames } : {}),
      desc: override.desc || defaultDesc,
    });
  }

  games.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' }));
  return games;
}

export function matchGameAssets(
  gameEntries: Array<string | GameFolderEntry>,
  coverFiles: string[],
  backgroundFiles: string[],
  metadataOverrides: Record<string, GameMetadataOverride> = {}
): GameEntry[] {
  return matchGameAssetsInternal(gameEntries, coverFiles, backgroundFiles, metadataOverrides, []);
}
