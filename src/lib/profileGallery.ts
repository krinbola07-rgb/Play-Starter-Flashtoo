import {
  CLOUD_AVATAR_MAX_CHARS,
  CLOUD_BANNER_MAX_CHARS,
  sanitizeCloudProfileMedia,
  sanitizeCssImageUrl,
} from './securityHelpers';

export type ProfileGalleryTab = 'avatars' | 'banners';

export interface ProfilePresetItem {
  id: string;
  label: string;
  saga: string;
  kind: 'avatar' | 'banner';
  source: 'saga' | 'game';
  url: string;
}

export interface ProfilePresetMeta {
  id: string;
  label: string;
  saga: string;
  kind: 'avatar' | 'banner';
  accent: string;
}

export const SAGA_AVATAR_META: readonly ProfilePresetMeta[] = [
  {
    id: 'saga-cobalt-knight',
    label: 'Cavaleiro Cobalto',
    saga: 'Guardião PS',
    kind: 'avatar',
    accent: '#2c7cf6',
  },
  {
    id: 'saga-emerald-hero',
    label: 'Guardiã Esmeralda',
    saga: 'Crônicas do Templo',
    kind: 'avatar',
    accent: '#2cb67d',
  },
  {
    id: 'saga-vice-driver',
    label: 'Piloto Vice',
    saga: 'Costa Neon 86',
    kind: 'avatar',
    accent: '#e83e8c',
  },
];

export const SAGA_BANNER_META: readonly ProfilePresetMeta[] = [
  {
    id: 'saga-cobalt-cosmos',
    label: 'Cosmos Cobalto',
    saga: 'Guardião PS',
    kind: 'banner',
    accent: '#2c7cf6',
  },
  {
    id: 'saga-temple-dawn',
    label: 'Cidadela da Alvorada',
    saga: 'Crônicas do Templo',
    kind: 'banner',
    accent: '#2cb67d',
  },
  {
    id: 'saga-vice-horizon',
    label: 'Horizonte Vice',
    saga: 'Costa Neon 86',
    kind: 'banner',
    accent: '#e83e8c',
  },
];

export interface GameVisualSource {
  id: string;
  name: string;
  kind?: string;
  cover?: string;
  bg?: string;
}

export const PRESET_REF_PREFIX = 'preset:';
const PRESET_REF_RE = /^preset:([a-zA-Z0-9._-]+)$/;

export function toPresetRef(id: string): string {
  const clean = (id || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  return clean ? `${PRESET_REF_PREFIX}${clean}` : '';
}

export function presetIdFromRef(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  const m = PRESET_REF_RE.exec(raw.trim());
  return m ? m[1] : '';
}

export function buildProfileGalleryItems(
  kind: 'avatar' | 'banner',
  sagaItems: readonly ProfilePresetItem[],
  games: readonly GameVisualSource[],
): ProfilePresetItem[] {
  const out: ProfilePresetItem[] = [];
  const seenUrls = new Set<string>();

  for (const item of sagaItems) {
    if (item.kind !== kind) continue;
    const safeUrl = sanitizeCssImageUrl(item.url);
    if (!safeUrl || seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);
    out.push({ ...item, url: safeUrl });
  }

  for (const game of games) {
    if (game.kind === 'folder') continue;
    const candidate = kind === 'banner' ? game.bg || game.cover : game.cover || game.bg;
    const safeUrl = sanitizeCssImageUrl(candidate || '', false);
    if (!safeUrl || seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);
    out.push({
      id: `game-${kind}-${game.id}`,
      label: game.name,
      saga: 'Sua biblioteca',
      kind,
      source: 'game',
      url: safeUrl,
    });
  }

  return out;
}

export function resolveProfileMediaUrl(
  raw: string | null | undefined,
  sagaPresets: readonly ProfilePresetItem[],
  games: readonly GameVisualSource[],
): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const presetId = presetIdFromRef(trimmed);
  if (presetId) {
    const sagaHit = sagaPresets.find((p) => p.id === presetId);
    if (sagaHit) return sanitizeCssImageUrl(sagaHit.url);

    if (presetId.startsWith('game-avatar-')) {
      const gameId = presetId.slice('game-avatar-'.length);
      const game = games.find((g) => g.id === gameId);
      if (game) return sanitizeCssImageUrl(game.cover || game.bg || '', false);
    }
    if (presetId.startsWith('game-banner-')) {
      const gameId = presetId.slice('game-banner-'.length);
      const game = games.find((g) => g.id === gameId);
      if (game) return sanitizeCssImageUrl(game.bg || game.cover || '', false);
    }
    return '';
  }

  return sanitizeCssImageUrl(trimmed);
}

export function toCloudStorableMedia(
  raw: string | null | undefined,
  kind: 'avatar' | 'banner',
  sagaPresets: readonly ProfilePresetItem[],
  games: readonly GameVisualSource[],
): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const maxLen = kind === 'avatar' ? CLOUD_AVATAR_MAX_CHARS : CLOUD_BANNER_MAX_CHARS;
  const direct = sanitizeCloudProfileMedia(trimmed, maxLen);
  if (direct) return direct;

  const normalizedTarget = sanitizeCssImageUrl(trimmed, false);
  if (!normalizedTarget) return '';

  const matchedSaga = sagaPresets.find(
    (p) => p.kind === kind && sanitizeCssImageUrl(p.url, false) === normalizedTarget,
  );
  if (matchedSaga) return toPresetRef(matchedSaga.id);

  const built = buildProfileGalleryItems(kind, [], games);
  const matchedGame = built.find((p) => p.url === normalizedTarget);
  if (matchedGame) return toPresetRef(matchedGame.id);

  return '';
}

export function isPresetSelected(
  currentRaw: string,
  candidateItem: Pick<ProfilePresetItem, 'id' | 'url'>,
  sagaPresets: readonly ProfilePresetItem[] = [],
  games: readonly GameVisualSource[] = [],
): boolean {
  const currentId = presetIdFromRef(currentRaw);
  if (currentId && currentId === candidateItem.id) return true;
  const resolvedCurrent =
    sagaPresets.length > 0 || games.length > 0
      ? resolveProfileMediaUrl(currentRaw, sagaPresets, games)
      : sanitizeCssImageUrl(currentRaw);
  const b = sanitizeCssImageUrl(candidateItem.url);
  if (!resolvedCurrent || !b) return false;
  return resolvedCurrent === b;
}

export function filterPresetsBySource(
  items: readonly ProfilePresetItem[],
  source: 'all' | 'saga' | 'game',
): ProfilePresetItem[] {
  if (source === 'all') return [...items];
  return items.filter((item) => item.source === source);
}
