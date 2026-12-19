import type { StorageLike } from './accountStorage';

export const FAVORITES_KEY = 'ps_favs';
export const PLAY_STATS_KEY = 'ps_playstats';
export const PRESENCE_KEY = 'ps_presence';
export const PROFILE_ACCENT_KEY = 'ps_prof_accent';

export const MAX_STATUS_NOTE_LENGTH = 60;

export type CustomPresenceMode = 'online' | 'away' | 'dnd' | 'invisible';

export interface CustomPresence {
  mode: CustomPresenceMode;
  note: string;
}

export interface PresenceMeta {
  mode: CustomPresenceMode;
  label: string;
  color: string;
  desc: string;
}

export const PRESENCE_MODES: readonly PresenceMeta[] = [
  { mode: 'online', label: 'Online', color: '#39d98a', desc: 'Disponível para jogar' },
  { mode: 'away', label: 'Ausente', color: '#f4c04a', desc: 'Volto logo' },
  { mode: 'dnd', label: 'Não perturbe', color: '#f25f5c', desc: 'Avisos silenciados' },
  { mode: 'invisible', label: 'Invisível', color: '#9aa4b2', desc: 'Aparece como offline' },
];

export function getPresenceMeta(mode: CustomPresenceMode): PresenceMeta {
  return PRESENCE_MODES.find((p) => p.mode === mode) || PRESENCE_MODES[0];
}

export interface ProfileAccentPreset {
  id: string;
  label: string;
  color: string;
  rgb: string;
}

export const PROFILE_ACCENTS: readonly ProfileAccentPreset[] = [
  { id: 'ps-blue', label: 'Azul PS', color: '#4da3ff', rgb: '77,163,255' },
  { id: 'white', label: 'Branco', color: '#ffffff', rgb: '255,255,255' },
  { id: 'cyan', label: 'Ciano', color: '#29d4ff', rgb: '41,212,255' },
  { id: 'gold', label: 'Dourado', color: '#f4c04a', rgb: '244,192,74' },
  { id: 'ruby', label: 'Rubi', color: '#ff4d63', rgb: '255,77,99' },
  { id: 'emerald', label: 'Esmeralda', color: '#39d98a', rgb: '57,217,138' },
  { id: 'violet', label: 'Violeta', color: '#a78bfa', rgb: '167,139,250' },
  { id: 'graphite', label: 'Grafite', color: '#94a3b8', rgb: '148,163,184' },
];

export function getProfileAccentPreset(id: string): ProfileAccentPreset {
  return PROFILE_ACCENTS.find((p) => p.id === id) || PROFILE_ACCENTS[0];
}

export interface PlayStatEntry {
  gameId: string;
  name: string;
  cover?: string;
  totalMs: number;
  lastPlayedAt: number;
  sessions: number;
}

export type PlayStatsMap = Record<string, PlayStatEntry>;

function scopedDataKey(base: string, scope: string): string {
  return `${base}::${scope || 'guest'}`;
}

export function loadFavorites(storage: StorageLike, scope: string): string[] {
  try {
    const raw = storage.getItem(scopedDataKey(FAVORITES_KEY, scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim() && !seen.has(item.trim())) {
        seen.add(item.trim());
        out.push(item.trim());
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveFavorites(storage: StorageLike, scope: string, ids: string[]): void {
  try {
    storage.setItem(scopedDataKey(FAVORITES_KEY, scope), JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function toggleFavoriteId(ids: string[], gameId: string): { next: string[]; added: boolean } {
  const clean = gameId.trim();
  if (!clean) return { next: ids, added: false };
  if (ids.includes(clean)) {
    return { next: ids.filter((id) => id !== clean), added: false };
  }
  return { next: [clean, ...ids], added: true };
}

export function sortGamesWithFavorites<T extends { id: string }>(
  games: T[],
  favoriteIds: string[]
): T[] {
  if (!favoriteIds.length) return games;
  const favOrder = new Map<string, number>();
  favoriteIds.forEach((id, i) => favOrder.set(id, i));
  return [...games].sort((a, b) => {
    const aFav = favOrder.has(a.id);
    const bFav = favOrder.has(b.id);
    if (aFav && bFav) return (favOrder.get(a.id) ?? 0) - (favOrder.get(b.id) ?? 0);
    if (aFav) return -1;
    if (bFav) return 1;
    return 0;
  });
}

export function loadPlayStats(storage: StorageLike, scope: string): PlayStatsMap {
  try {
    const raw = storage.getItem(scopedDataKey(PLAY_STATS_KEY, scope));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: PlayStatsMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Partial<PlayStatEntry>;
      const gameId = typeof rec.gameId === 'string' && rec.gameId.trim() ? rec.gameId.trim() : key;
      const totalMs = typeof rec.totalMs === 'number' && Number.isFinite(rec.totalMs) ? Math.max(0, rec.totalMs) : 0;
      const lastPlayedAt =
        typeof rec.lastPlayedAt === 'number' && Number.isFinite(rec.lastPlayedAt)
          ? Math.max(0, rec.lastPlayedAt)
          : 0;
      const sessions =
        typeof rec.sessions === 'number' && Number.isFinite(rec.sessions) ? Math.max(0, Math.floor(rec.sessions)) : 0;
      out[gameId] = {
        gameId,
        name: typeof rec.name === 'string' ? rec.name.slice(0, 80) : gameId,
        cover: typeof rec.cover === 'string' ? rec.cover : undefined,
        totalMs,
        lastPlayedAt,
        sessions,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function recordPlaySession(
  storage: StorageLike,
  scope: string,
  entry: { gameId: string; name: string; cover?: string; durationMs: number; playedAt?: number }
): PlayStatsMap {
  const cleanId = entry.gameId.trim();
  if (!cleanId) return loadPlayStats(storage, scope);
  const current = loadPlayStats(storage, scope);
  const prev = current[cleanId];
  const safeDuration = Math.max(0, Math.round(entry.durationMs));
  const nextEntry: PlayStatEntry = {
    gameId: cleanId,
    name: (entry.name || prev?.name || cleanId).slice(0, 80),
    cover: entry.cover || prev?.cover,
    totalMs: (prev?.totalMs || 0) + safeDuration,
    lastPlayedAt: entry.playedAt ?? Date.now(),
    sessions: (prev?.sessions || 0) + 1,
  };
  const next: PlayStatsMap = { ...current, [cleanId]: nextEntry };
  try {
    storage.setItem(scopedDataKey(PLAY_STATS_KEY, scope), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function getRecentGames(stats: PlayStatsMap, limitCount = 8): PlayStatEntry[] {
  return Object.values(stats)
    .filter((s) => s.lastPlayedAt > 0)
    .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
    .slice(0, Math.max(1, limitCount));
}

export function formatPlayTimePt(totalMs: number): string {
  const safe = Math.max(0, Math.floor(totalMs / 1000));
  if (safe < 60) return '< 1 min';
  const totalMinutes = Math.floor(safe / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

export function getTotalPlayTimeMs(stats: PlayStatsMap): number {
  return Object.values(stats).reduce((sum, entry) => sum + (entry.totalMs || 0), 0);
}

export function loadCustomPresence(storage: StorageLike, scope: string): CustomPresence {
  try {
    const raw = storage.getItem(scopedDataKey(PRESENCE_KEY, scope));
    if (!raw) return { mode: 'online', note: '' };
    const parsed = JSON.parse(raw) as Partial<CustomPresence>;
    const mode: CustomPresenceMode =
      parsed.mode === 'away' || parsed.mode === 'dnd' || parsed.mode === 'invisible'
        ? parsed.mode
        : 'online';
    const note = typeof parsed.note === 'string' ? parsed.note.trim().slice(0, MAX_STATUS_NOTE_LENGTH) : '';
    return { mode, note };
  } catch {
    return { mode: 'online', note: '' };
  }
}

export function saveCustomPresence(
  storage: StorageLike,
  scope: string,
  presence: CustomPresence
): void {
  const clean: CustomPresence = {
    mode: presence.mode,
    note: presence.note.trim().slice(0, MAX_STATUS_NOTE_LENGTH),
  };
  try {
    storage.setItem(scopedDataKey(PRESENCE_KEY, scope), JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function loadProfileAccent(storage: StorageLike, scope: string): string {
  try {
    const raw = (storage.getItem(scopedDataKey(PROFILE_ACCENT_KEY, scope)) || '').trim();
    return PROFILE_ACCENTS.some((p) => p.id === raw) ? raw : PROFILE_ACCENTS[0].id;
  } catch {
    return PROFILE_ACCENTS[0].id;
  }
}

export function saveProfileAccent(storage: StorageLike, scope: string, accentId: string): void {
  const valid = getProfileAccentPreset(accentId).id;
  try {
    storage.setItem(scopedDataKey(PROFILE_ACCENT_KEY, scope), valid);
  } catch {
    // ignore storage errors
  }
}

export interface CropDrawRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  maxOffsetX: number;
  maxOffsetY: number;
  clampedOffsetX: number;
  clampedOffsetY: number;
}

/**
 * Computes source crop rectangle inside an image of (imgW x imgH)
 * to fill a target viewport of (cropW x cropH) at the given zoom (>= 1)
 * and pan offset (in crop-viewport CSS pixels).
 */
export function computeCropDrawRect(params: {
  imgW: number;
  imgH: number;
  cropW: number;
  cropH: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): CropDrawRect {
  const imgW = Math.max(1, params.imgW);
  const imgH = Math.max(1, params.imgH);
  const cropW = Math.max(1, params.cropW);
  const cropH = Math.max(1, params.cropH);
  const zoom = Math.max(1, Math.min(4, params.zoom));

  const baseScale = Math.max(cropW / imgW, cropH / imgH);
  const scale = baseScale * zoom;
  const renderedW = imgW * scale;
  const renderedH = imgH * scale;

  const maxOffsetX = Math.max(0, (renderedW - cropW) / 2);
  const maxOffsetY = Math.max(0, (renderedH - cropH) / 2);

  const clampedOffsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, params.offsetX));
  const clampedOffsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, params.offsetY));

  const leftInImg = (renderedW - cropW) / 2 - clampedOffsetX;
  const topInImg = (renderedH - cropH) / 2 - clampedOffsetY;

  return {
    sx: Math.max(0, leftInImg / scale),
    sy: Math.max(0, topInImg / scale),
    sw: Math.min(imgW, cropW / scale),
    sh: Math.min(imgH, cropH / scale),
    maxOffsetX,
    maxOffsetY,
    clampedOffsetX,
    clampedOffsetY,
  };
}
