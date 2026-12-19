import type { GameEntry } from '../types/ps';
import type { StorageLike } from './accountStorage';

export const USER_FOLDERS_KEY = 'ps_folders';
export const MAX_USER_FOLDERS = 24;
export const MAX_FOLDER_NAME_LEN = 32;
export const MAX_FOLDER_DESC_LEN = 120;

export interface UserFolderRecord {
  id: string;
  name: string;
  desc: string;
  c1: string;
  c2: string;
  gameIds: string[];
  createdAt: number;
}

export const FOLDER_COLOR_PRESETS: readonly { id: string; label: string; c1: string; c2: string }[] = [
  { id: 'ps-blue', label: 'Azul PS', c1: '#1d5bc4', c2: '#081b4b' },
  { id: 'crimson', label: 'Rubi', c1: '#b81d3a', c2: '#380716' },
  { id: 'emerald', label: 'Esmeralda', c1: '#158056', c2: '#072a1d' },
  { id: 'gold', label: 'Ouro', c1: '#b57b14', c2: '#3b2404' },
  { id: 'violet', label: 'Violeta', c1: '#6c2bd9', c2: '#1f0b4d' },
  { id: 'graphite', label: 'Grafite', c1: '#3b4a62', c2: '#121824' },
];

function scopedKey(scope: string): string {
  return `${USER_FOLDERS_KEY}::${scope || 'guest'}`;
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
}

export function normalizeFolderName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FOLDER_NAME_LEN);
}

export function normalizeFolderDesc(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FOLDER_DESC_LEN);
}

export function loadUserFolders(storage: StorageLike, scope: string): UserFolderRecord[] {
  try {
    const raw = storage.getItem(scopedKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seenIds = new Set<string>();
    const result: UserFolderRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<UserFolderRecord>;
      const id = typeof rec.id === 'string' ? rec.id.trim() : '';
      const name = typeof rec.name === 'string' ? normalizeFolderName(rec.name) : '';
      if (!id || !name || seenIds.has(id)) continue;
      seenIds.add(id);
      const gameIds = Array.isArray(rec.gameIds)
        ? Array.from(
            new Set(
              rec.gameIds.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
            )
          )
        : [];
      result.push({
        id,
        name,
        desc: typeof rec.desc === 'string' ? normalizeFolderDesc(rec.desc) : '',
        c1: isHexColor(rec.c1) ? rec.c1.trim() : FOLDER_COLOR_PRESETS[0].c1,
        c2: isHexColor(rec.c2) ? rec.c2.trim() : FOLDER_COLOR_PRESETS[0].c2,
        gameIds,
        createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : 0,
      });
      if (result.length >= MAX_USER_FOLDERS) break;
    }
    return result;
  } catch {
    return [];
  }
}

export function saveUserFolders(
  storage: StorageLike,
  scope: string,
  folders: UserFolderRecord[]
): void {
  try {
    storage.setItem(scopedKey(scope), JSON.stringify(folders.slice(0, MAX_USER_FOLDERS)));
  } catch {
    // ignore storage errors
  }
}

export function createUserFolder(
  folders: UserFolderRecord[],
  input: {
    name: string;
    desc?: string;
    c1?: string;
    c2?: string;
    initialGameIds?: string[];
    now?: number;
  }
): { folders: UserFolderRecord[]; folder: UserFolderRecord | null; error?: string } {
  const cleanName = normalizeFolderName(input.name);
  if (!cleanName) {
    return { folders, folder: null, error: 'Digite um nome para a pasta.' };
  }
  if (folders.length >= MAX_USER_FOLDERS) {
    return { folders, folder: null, error: 'Limite de pastas atingido.' };
  }
  const now = input.now ?? Date.now();
  const id = `uf_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const initialSet = new Set(
    (input.initialGameIds || []).map((g) => g.trim()).filter((g) => g.length > 0)
  );
  // Ensure any initially selected games are moved cleanly out of other folders
  const cleanedExisting = folders.map((f) => ({
    ...f,
    gameIds: f.gameIds.filter((gid) => !initialSet.has(gid)),
  }));
  const folder: UserFolderRecord = {
    id,
    name: cleanName,
    desc: normalizeFolderDesc(input.desc || ''),
    c1: isHexColor(input.c1) ? input.c1 : FOLDER_COLOR_PRESETS[0].c1,
    c2: isHexColor(input.c2) ? input.c2 : FOLDER_COLOR_PRESETS[0].c2,
    gameIds: Array.from(initialSet),
    createdAt: now,
  };
  return {
    folders: [folder, ...cleanedExisting],
    folder,
  };
}

export function renameUserFolder(
  folders: UserFolderRecord[],
  folderId: string,
  updates: { name: string; desc?: string; c1?: string; c2?: string }
): UserFolderRecord[] {
  const cleanName = normalizeFolderName(updates.name);
  if (!cleanName) return folders;
  return folders.map((f) => {
    if (f.id !== folderId) return f;
    return {
      ...f,
      name: cleanName,
      desc: updates.desc !== undefined ? normalizeFolderDesc(updates.desc) : f.desc,
      c1: isHexColor(updates.c1) ? updates.c1 : f.c1,
      c2: isHexColor(updates.c2) ? updates.c2 : f.c2,
    };
  });
}

export function deleteUserFolder(
  folders: UserFolderRecord[],
  folderId: string
): UserFolderRecord[] {
  return folders.filter((f) => f.id !== folderId);
}

export function assignGameToUserFolder(
  folders: UserFolderRecord[],
  gameId: string,
  targetFolderId: string | null
): UserFolderRecord[] {
  const cleanGameId = gameId.trim();
  if (!cleanGameId) return folders;
  return folders.map((f) => {
    const without = f.gameIds.filter((id) => id !== cleanGameId);
    if (targetFolderId && f.id === targetFolderId) {
      return { ...f, gameIds: [...without, cleanGameId] };
    }
    return { ...f, gameIds: without };
  });
}

export function toggleGameInUserFolder(
  folders: UserFolderRecord[],
  folderId: string,
  gameId: string
): { folders: UserFolderRecord[]; added: boolean } {
  const cleanGameId = gameId.trim();
  if (!cleanGameId) return { folders, added: false };
  const target = folders.find((f) => f.id === folderId);
  if (!target) return { folders, added: false };
  const alreadyIn = target.gameIds.includes(cleanGameId);
  if (alreadyIn) {
    return {
      folders: folders.map((f) =>
        f.id === folderId ? { ...f, gameIds: f.gameIds.filter((id) => id !== cleanGameId) } : f
      ),
      added: false,
    };
  }
  return {
    folders: assignGameToUserFolder(folders, cleanGameId, folderId),
    added: true,
  };
}

export interface MergedFolderGamesResult {
  menuGames: GameEntry[];
  selectableGames: GameEntry[];
  gameToFolderMap: Record<string, string>;
}

/**
 * Combines base games (disk + installed UGC) with player-created custom folders.
 * - Any playable game inside a user folder is grouped into that synthetic `kind: 'folder'` entry
 *   and removed from the root level so the PS4 menu stays tidy.
 * - Empty user folders stay visible so the player can open and add games to them.
 */
export function mergeGamesWithUserFolders(
  baseGames: GameEntry[],
  userFolders: UserFolderRecord[]
): MergedFolderGamesResult {
  const playableById = new Map<string, GameEntry>();
  for (const g of baseGames) {
    if (g.kind !== 'folder') {
      playableById.set(g.id, g);
    }
  }

  const selectableGames = Array.from(playableById.values());
  const assignedIds = new Set<string>();
  const gameToFolderMap: Record<string, string> = {};
  const userFolderEntries: GameEntry[] = [];

  for (const uf of userFolders) {
    const memberGames: GameEntry[] = [];
    for (const gid of uf.gameIds) {
      if (assignedIds.has(gid)) continue;
      const g = playableById.get(gid);
      if (g) {
        assignedIds.add(gid);
        gameToFolderMap[gid] = uf.id;
        memberGames.push(g);
      }
    }
    const firstCover = memberGames.find((m) => m.cover)?.cover || '';
    const firstBg = memberGames.find((m) => m.bg)?.bg || '';
    userFolderEntries.push({
      id: uf.id,
      name: uf.name,
      baseName: uf.name,
      kind: 'folder',
      isUserFolder: true,
      c1: uf.c1,
      c2: uf.c2,
      cover: firstCover,
      bg: firstBg,
      url: '',
      swf: '',
      platformLabel: `Pasta · ${memberGames.length} ${memberGames.length === 1 ? 'jogo' : 'jogos'}`,
      desc:
        uf.desc ||
        (memberGames.length === 0
          ? 'Pasta vazia. Abra para adicionar jogos.'
          : `Pasta criada por você com ${memberGames.length} ${memberGames.length === 1 ? 'jogo' : 'jogos'}.`),
      folderGames: memberGames,
    });
  }

  const rootItems = baseGames.filter((g) => g.kind === 'folder' || !assignedIds.has(g.id));
  return {
    menuGames: [...userFolderEntries, ...rootItems],
    selectableGames,
    gameToFolderMap,
  };
}
