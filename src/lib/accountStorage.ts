import type { SettingsState } from '../types/ps';
import { maskEmail } from './maskEmail';
import { DEF_SETTINGS } from './psConstants';

export interface SavedAccountSlot {
  uid: string;
  accountName: string;
  emailMasked: string;
  photoUrl?: string;
  lastUsedAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const ACCOUNTS_KEY = 'ps_accounts';
export const MIGRATED_LEGACY_KEY = 'ps_legacy_migrated_uid';
const MAX_SAVED_ACCOUNTS = 8;

export function getStorageScope(uid?: string | null): string {
  const clean = (uid || '').trim();
  return clean ? `u_${clean}` : 'guest';
}

export function scopedKey(
  base: 'ps_set' | 'ps_photo' | 'ps_avatar' | 'ps_banner',
  scope: string
): string {
  return `${base}::${scope || 'guest'}`;
}

export function migrateLegacyStorageOnce(storage: StorageLike, uid: string): boolean {
  const cleanUid = uid.trim();
  if (!cleanUid) return false;
  try {
    if (storage.getItem(MIGRATED_LEGACY_KEY)) return false;

    const legacySet = storage.getItem('ps_set');
    const legacyPhoto = storage.getItem('ps_photo');
    const legacyAvatar = storage.getItem('ps_avatar');

    if (!legacySet && !legacyPhoto && !legacyAvatar) {
      return false;
    }

    const scope = getStorageScope(cleanUid);
    if (legacySet && !storage.getItem(scopedKey('ps_set', scope))) {
      storage.setItem(scopedKey('ps_set', scope), legacySet);
    }
    if (legacyPhoto && !storage.getItem(scopedKey('ps_photo', scope))) {
      storage.setItem(scopedKey('ps_photo', scope), legacyPhoto);
    }
    if (legacyAvatar && !storage.getItem(scopedKey('ps_avatar', scope))) {
      storage.setItem(scopedKey('ps_avatar', scope), legacyAvatar);
    }

    storage.setItem(MIGRATED_LEGACY_KEY, cleanUid);
    return true;
  } catch {
    return false;
  }
}

export function loadScopedSettings(storage: StorageLike, scope: string): SettingsState {
  try {
    const raw = storage.getItem(scopedKey('ps_set', scope));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SettingsState>;
      return { ...DEF_SETTINGS, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEF_SETTINGS };
}

export function saveScopedSettings(
  storage: StorageLike,
  scope: string,
  settings: SettingsState
): void {
  try {
    storage.setItem(scopedKey('ps_set', scope), JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadScopedAsset(
  storage: StorageLike,
  base: 'ps_photo' | 'ps_avatar' | 'ps_banner',
  scope: string
): string {
  try {
    return storage.getItem(scopedKey(base, scope)) || '';
  } catch {
    return '';
  }
}

export function saveScopedAsset(
  storage: StorageLike,
  base: 'ps_photo' | 'ps_avatar' | 'ps_banner',
  scope: string,
  value: string
): boolean {
  try {
    if (value) {
      storage.setItem(scopedKey(base, scope), value);
    } else {
      storage.removeItem(scopedKey(base, scope));
    }
    return true;
  } catch {
    return false;
  }
}

export function loadSavedAccounts(storage: StorageLike): SavedAccountSlot[] {
  try {
    const raw = storage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedAccountSlot =>
          Boolean(item) &&
          typeof item.uid === 'string' &&
          item.uid.trim().length > 0 &&
          typeof item.accountName === 'string'
      )
      .map((item) => ({
        uid: item.uid.trim(),
        accountName: item.accountName.trim().slice(0, 32) || 'Player',
        emailMasked: maskEmail(String(item.emailMasked || '')),
        photoUrl: typeof item.photoUrl === 'string' ? item.photoUrl : undefined,
        lastUsedAt: typeof item.lastUsedAt === 'number' ? item.lastUsedAt : 0,
      }))
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
      .slice(0, MAX_SAVED_ACCOUNTS);
  } catch {
    return [];
  }
}

export function upsertSavedAccount(
  storage: StorageLike,
  entry: {
    uid: string;
    accountName: string;
    email?: string | null;
    photoUrl?: string | null;
    now?: number;
  }
): SavedAccountSlot[] {
  const uid = entry.uid.trim();
  if (!uid) return loadSavedAccounts(storage);

  const existing = loadSavedAccounts(storage);
  const prev = existing.find((a) => a.uid === uid);
  const nextSlot: SavedAccountSlot = {
    uid,
    accountName: entry.accountName.trim().slice(0, 32) || prev?.accountName || 'Player',
    emailMasked: entry.email ? maskEmail(entry.email) : prev?.emailMasked || '',
    photoUrl: entry.photoUrl || prev?.photoUrl,
    lastUsedAt: entry.now ?? Date.now(),
  };

  const merged = [nextSlot, ...existing.filter((a) => a.uid !== uid)].slice(0, MAX_SAVED_ACCOUNTS);
  try {
    storage.setItem(ACCOUNTS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
}

export function removeSavedAccount(storage: StorageLike, uid: string): SavedAccountSlot[] {
  const cleanUid = uid.trim();
  const next = loadSavedAccounts(storage).filter((a) => a.uid !== cleanUid);
  try {
    storage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
