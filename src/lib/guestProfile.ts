import type { StorageLike } from './accountStorage';
import { normalizePlayerName, toNameLookupKey } from './normalizeName';

export const GUEST_BIO_KEY = 'ps_guest_bio';
export const GUEST_FRIENDS_KEY = 'ps_guest_friends';

export interface GuestFriendEntry {
  id: string;
  name: string;
  noEmail: true;
  addedAt: number;
}

function scopedKey(base: string, scope: string): string {
  return `${base}::${scope || 'guest'}`;
}

export function loadGuestBio(storage: StorageLike, scope: string): string {
  try {
    return (storage.getItem(scopedKey(GUEST_BIO_KEY, scope)) || '').slice(0, 180);
  } catch {
    return '';
  }
}

export function saveGuestBio(storage: StorageLike, scope: string, bio: string): void {
  try {
    storage.setItem(scopedKey(GUEST_BIO_KEY, scope), bio.slice(0, 180));
  } catch {
    // ignore storage errors
  }
}

export function loadGuestFriends(storage: StorageLike, scope: string): GuestFriendEntry[] {
  try {
    const raw = storage.getItem(scopedKey(GUEST_FRIENDS_KEY, scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is GuestFriendEntry =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          item.name.trim().length > 0
      )
      .map((item) => ({
        id: item.id,
        name: normalizePlayerName(item.name) || item.name.trim().slice(0, 32),
        noEmail: true as const,
        addedAt: typeof item.addedAt === 'number' ? item.addedAt : 0,
      }))
      .sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export function addGuestFriendByName(
  storage: StorageLike,
  scope: string,
  rawName: string,
  myName: string,
  now = Date.now()
): {
  status: 'added' | 'duplicate' | 'self' | 'invalid';
  message: string;
  friends: GuestFriendEntry[];
  entry?: GuestFriendEntry;
} {
  const existing = loadGuestFriends(storage, scope);
  const clean = normalizePlayerName(rawName);
  if (!clean) {
    return {
      status: 'invalid',
      message: 'Digite um nome válido para adicionar o amigo.',
      friends: existing,
    };
  }
  const key = toNameLookupKey(clean);
  if (myName && toNameLookupKey(myName) === key) {
    return {
      status: 'self',
      message: 'Você não pode adicionar o seu próprio perfil.',
      friends: existing,
    };
  }
  if (existing.some((f) => toNameLookupKey(f.name) === key)) {
    return {
      status: 'duplicate',
      message: `${clean} já está na sua lista de amigos.`,
      friends: existing,
    };
  }
  const entry: GuestFriendEntry = {
    id: `local_${key.replace(/[^a-z0-9]/g, '_') || 'player'}_${now}`,
    name: clean,
    noEmail: true,
    addedAt: now,
  };
  const next = [entry, ...existing];
  try {
    storage.setItem(scopedKey(GUEST_FRIENDS_KEY, scope), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return {
    status: 'added',
    message: `${clean} adicionado como amigo! O chat fica bloqueado sem e-mail.`,
    friends: next,
    entry,
  };
}

export function removeGuestFriend(
  storage: StorageLike,
  scope: string,
  friendId: string
): GuestFriendEntry[] {
  const next = loadGuestFriends(storage, scope).filter((f) => f.id !== friendId);
  try {
    storage.setItem(scopedKey(GUEST_FRIENDS_KEY, scope), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

/**
 * Neither party may send or receive chat messages if either account has no verified email.
 */
export function canUsersChat(
  myHasEmail: boolean,
  otherHasEmail: boolean
): { allowed: boolean; reason: string } {
  if (!myHasEmail) {
    return {
      allowed: false,
      reason: 'Mensagens bloqueadas: perfis sem e-mail não podem enviar nem receber mensagens.',
    };
  }
  if (!otherHasEmail) {
    return {
      allowed: false,
      reason: 'Mensagens bloqueadas: este perfil não tem e-mail conectado.',
    };
  }
  return { allowed: true, reason: '' };
}
