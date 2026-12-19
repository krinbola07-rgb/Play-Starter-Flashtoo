export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SESSION_APPS_KEY = 'ps_session_apps';
export const ACTIVE_SESSION_UID_KEY = 'ps_active_uid';
export const DEFAULT_APP_NAME = '[DEFAULT]';
export const MAX_SESSION_SLOTS = 8;

export function loadSessionAppMap(storage: SessionStorageLike): Record<string, string> {
  try {
    const raw = storage.getItem(SESSION_APPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [uid, appName] of Object.entries(parsed)) {
      if (
        typeof uid === 'string' &&
        uid.trim().length > 0 &&
        typeof appName === 'string' &&
        appName.trim().length > 0
      ) {
        out[uid.trim()] = appName.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSessionAppMap(
  storage: SessionStorageLike,
  map: Record<string, string>
): void {
  try {
    storage.setItem(SESSION_APPS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadActiveSessionUid(storage: SessionStorageLike): string | null {
  try {
    const raw = storage.getItem(ACTIVE_SESSION_UID_KEY);
    if (!raw || raw === 'guest') return null;
    return raw.trim() || null;
  } catch {
    return null;
  }
}

export function saveActiveSessionUid(
  storage: SessionStorageLike,
  uid: string | null
): void {
  try {
    storage.setItem(ACTIVE_SESSION_UID_KEY, uid && uid.trim() ? uid.trim() : 'guest');
  } catch {
    // ignore storage errors
  }
}

export function allocateSlotAppName(usedAppNames: Iterable<string>): string {
  const used = new Set(usedAppNames);
  if (!used.has(DEFAULT_APP_NAME)) {
    return DEFAULT_APP_NAME;
  }
  for (let i = 1; i <= MAX_SESSION_SLOTS + 4; i++) {
    const candidate = `ps_slot_${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `ps_slot_${Date.now()}`;
}

export function registerSessionMapping(
  storage: SessionStorageLike,
  uid: string,
  appName: string
): Record<string, string> {
  const cleanUid = uid.trim();
  const cleanApp = appName.trim();
  const map = loadSessionAppMap(storage);
  if (!cleanUid || !cleanApp) return map;

  // Ensure one app slot only maps to its latest signed-in UID.
  for (const [existingUid, existingApp] of Object.entries(map)) {
    if (existingApp === cleanApp && existingUid !== cleanUid) {
      delete map[existingUid];
    }
  }
  map[cleanUid] = cleanApp;
  saveSessionAppMap(storage, map);
  return map;
}

export function removeSessionMapping(
  storage: SessionStorageLike,
  uid: string
): Record<string, string> {
  const map = loadSessionAppMap(storage);
  delete map[uid.trim()];
  saveSessionAppMap(storage, map);
  return map;
}
