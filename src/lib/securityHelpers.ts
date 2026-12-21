export const NAME_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const CSS_UNSAFE_URL_CHARS = /["'();\\\r\n\t]/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HTTPS_PHOTO_RE = /^https:\/\/[^"'();\\\s]+$/i;
const SAFE_RELATIVE_ASSET_RE = /^(?:\.\/|\/)?[A-Za-z0-9._\-\/%À-ú ]+\.(?:png|jpe?g|webp|gif|avif)(?:\?[A-Za-z0-9=&_-]*)?$/i;

export function sanitizeCssImageUrl(raw: string | null | undefined, allowDataImage = true): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 4_000_000) return '';
  if (trimmed.startsWith('data:')) {
    if (!allowDataImage) return '';
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : '';
  }
  if (CSS_UNSAFE_URL_CHARS.test(trimmed)) return '';
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.startsWith('//')) return '';
    return SAFE_RELATIVE_ASSET_RE.test(trimmed) ? trimmed : '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (CSS_UNSAFE_URL_CHARS.test(parsed.href)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return '';
  if (trimmed.startsWith('data:')) return '';
  if (!SAFE_HTTPS_PHOTO_RE.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    const href = parsed.href;
    if (href.length > 512 || !SAFE_HTTPS_PHOTO_RE.test(href)) return '';
    return href;
  } catch {
    return '';
  }
}

export const CLOUD_AVATAR_MAX_CHARS = 65_000;
export const CLOUD_BANNER_MAX_CHARS = 120_000;
const SAFE_PRESET_REF_RE = /^preset:[a-zA-Z0-9._-]+$/;
const SAFE_CLOUD_DATA_IMAGE_RE = /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeCloudProfileMedia(
  raw: string | null | undefined,
  maxDataUrlChars: number = CLOUD_BANNER_MAX_CHARS,
): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (SAFE_PRESET_REF_RE.test(trimmed) && trimmed.length <= 128) {
    return trimmed;
  }
  if (trimmed.startsWith('data:')) {
    if (trimmed.length > maxDataUrlChars) return '';
    return SAFE_CLOUD_DATA_IMAGE_RE.test(trimmed) ? trimmed : '';
  }
  return sanitizePhotoUrl(trimmed);
}

export interface NameCooldownState {
  allowed: boolean;
  remainingMs: number;
  nextAllowedAtMs: number | null;
}

export function getNameChangeCooldownState(
  lastChangedMs: number | null | undefined,
  nowMs: number = Date.now(),
): NameCooldownState {
  if (typeof lastChangedMs !== 'number' || !Number.isFinite(lastChangedMs) || lastChangedMs <= 0) {
    return { allowed: true, remainingMs: 0, nextAllowedAtMs: null };
  }
  const nextAllowedAtMs = lastChangedMs + NAME_CHANGE_COOLDOWN_MS;
  const remainingMs = Math.max(0, nextAllowedAtMs - nowMs);
  return {
    allowed: remainingMs <= 0,
    remainingMs,
    nextAllowedAtMs,
  };
}

export function formatNameCooldownPt(remainingMs: number): string {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 'Disponível agora';
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h restantes` : `${days}d restantes`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}min restantes` : `${hours}h restantes`;
  }
  return `${Math.max(1, minutes)}min restantes`;
}

export interface PrivacySettings {
  showPlayedGames: boolean;
  showPlayTime: boolean;
  showFollowers: boolean;
  showFriends: boolean;
  showFollowing: boolean;
  showProfileViews: boolean;
  discoverableByEmail: boolean;
  showActivityStatus: boolean;
}

export const DEFAULT_PRIVACY: PrivacySettings = {
  showPlayedGames: true,
  showPlayTime: true,
  showFollowers: true,
  showFriends: true,
  showFollowing: true,
  showProfileViews: true,
  discoverableByEmail: true,
  showActivityStatus: true,
};

export function normalizePrivacySettings(raw: unknown): PrivacySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PRIVACY };
  const src = raw as Record<string, unknown>;
  return {
    showPlayedGames: typeof src.showPlayedGames === 'boolean' ? src.showPlayedGames : DEFAULT_PRIVACY.showPlayedGames,
    showPlayTime: typeof src.showPlayTime === 'boolean' ? src.showPlayTime : DEFAULT_PRIVACY.showPlayTime,
    showFollowers: typeof src.showFollowers === 'boolean' ? src.showFollowers : DEFAULT_PRIVACY.showFollowers,
    showFriends: typeof src.showFriends === 'boolean' ? src.showFriends : DEFAULT_PRIVACY.showFriends,
    showFollowing: typeof src.showFollowing === 'boolean' ? src.showFollowing : DEFAULT_PRIVACY.showFollowing,
    showProfileViews: typeof src.showProfileViews === 'boolean' ? src.showProfileViews : DEFAULT_PRIVACY.showProfileViews,
    discoverableByEmail:
      typeof src.discoverableByEmail === 'boolean' ? src.discoverableByEmail : DEFAULT_PRIVACY.discoverableByEmail,
    showActivityStatus:
      typeof src.showActivityStatus === 'boolean' ? src.showActivityStatus : DEFAULT_PRIVACY.showActivityStatus,
  };
}

export function privacyStorageKey(scope: string): string {
  const safeScope = (scope || 'anon').trim() || 'anon';
  return `ps_privacy_v1_${safeScope}`;
}

export interface SimpleStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadPrivacySettings(storage: SimpleStorageLike | null | undefined, scope: string): PrivacySettings {
  if (!storage) return { ...DEFAULT_PRIVACY };
  try {
    const raw = storage.getItem(privacyStorageKey(scope));
    if (!raw) return { ...DEFAULT_PRIVACY };
    return normalizePrivacySettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PRIVACY };
  }
}

export function savePrivacySettings(
  storage: SimpleStorageLike | null | undefined,
  scope: string,
  next: PrivacySettings,
): void {
  if (!storage) return;
  try {
    storage.setItem(privacyStorageKey(scope), JSON.stringify(normalizePrivacySettings(next)));
  } catch {
    // ignore quota / storage errors
  }
}

export function injectSafeUgcCsp(html: string): string {
  const cspMeta =
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob: data: https:; style-src \'unsafe-inline\' https: data:; img-src data: blob: https:; media-src data: blob: https:; font-src data: https:; connect-src https: data: blob:; object-src \'none\'; base-uri \'none\'; form-action \'none\';">';
  const headOpenRe = /<head\b[^>]*>/i;
  if (headOpenRe.test(html)) {
    return html.replace(headOpenRe, (match) => `${match}\n${cspMeta}`);
  }
  const htmlOpenRe = /<html\b[^>]*>/i;
  if (htmlOpenRe.test(html)) {
    return html.replace(htmlOpenRe, (match) => `${match}\n<head>${cspMeta}</head>`);
  }
  return `<!DOCTYPE html><html><head>${cspMeta}</head><body>${html}</body></html>`;
}
