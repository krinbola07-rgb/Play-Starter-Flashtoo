import { type FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  type Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { isEmbeddedInIframe, isStoragePartitionAuthError } from './lib/authHelpers';
import { MAX_BIO_LENGTH, moderateBio } from './lib/bioModeration';
import { normalizePlayerName, toNameLookupKey } from './lib/normalizeName';
import {
  CLOUD_AVATAR_MAX_CHARS,
  CLOUD_BANNER_MAX_CHARS,
  formatNameCooldownPt,
  getNameChangeCooldownState,
  normalizePrivacySettings,
  type PrivacySettings,
  sanitizeCloudProfileMedia,
} from './lib/securityHelpers';
import {
  ACTIVE_SESSION_UID_KEY,
  allocateSlotAppName,
  DEFAULT_APP_NAME,
  loadActiveSessionUid,
  loadSessionAppMap,
  MAX_SESSION_SLOTS,
  registerSessionMapping,
  removeSessionMapping,
  saveActiveSessionUid,
} from './lib/sessionRegistry';
import {
  buildChatId,
  groupNotifications,
  type NotificationItem,
  type NotificationKind,
} from './lib/socialHelpers';
import {
  type GlobalGameStatRecord,
  normalizeGameStatId,
  type UgcCategory,
  UGC_CATEGORIES,
  type UgcGameRecord,
  validateUgcSubmission,
} from './lib/playStoreHelpers';

interface FirebaseSessionBundle {
  appName: string;
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

function initPersistentAuth(targetApp: FirebaseApp): Auth {
  try {
    return initializeAuth(targetApp, {
      persistence: [browserLocalPersistence, indexedDBLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(targetApp);
  }
}

async function waitForAuthReady(authInstance: Auth, timeoutMs = 2500): Promise<void> {
  try {
    await Promise.race([
      authInstance.authStateReady(),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // ignore broken slot
  }
}

function hasStoredSessionEntry(appName: string): boolean {
  if (sessionBundles.has(appName)) return true;
  try {
    const key = `firebase:authUser:${firebaseConfig.apiKey}:${appName}`;
    return Boolean(localStorage.getItem(key));
  } catch {
    return false;
  }
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = initPersistentAuth(app);

const sessionBundles = new Map<string, FirebaseSessionBundle>([
  [DEFAULT_APP_NAME, { appName: DEFAULT_APP_NAME, app, auth, db }],
]);

let activeAppName = DEFAULT_APP_NAME;
let activeUser: User | null = null;
const authListeners = new Set<(user: User | null) => void>();

function getOrCreateSessionBundle(appName: string): FirebaseSessionBundle {
  const existing = sessionBundles.get(appName);
  if (existing) return existing;

  const existingApp = getApps().find((a) => a.name === appName);
  const nextApp =
    existingApp ||
    (appName === DEFAULT_APP_NAME ? app : initializeApp(firebaseConfig, appName));
  const bundle: FirebaseSessionBundle = {
    appName,
    app: nextApp,
    auth: appName === DEFAULT_APP_NAME ? auth : initPersistentAuth(nextApp),
    db:
      appName === DEFAULT_APP_NAME
        ? db
        : getFirestore(nextApp, firebaseConfig.firestoreDatabaseId),
  };
  sessionBundles.set(appName, bundle);
  return bundle;
}

function getActiveBundle(): FirebaseSessionBundle {
  return getOrCreateSessionBundle(activeAppName);
}

function getActiveAuth(): Auth {
  return getActiveBundle().auth;
}

function getActiveDb(): Firestore {
  return getActiveBundle().db;
}

function getSessionDbForUid(uid: string): Firestore {
  const map = loadSessionAppMap(localStorage);
  const appName = map[uid];
  if (appName) {
    const bundle = getOrCreateSessionBundle(appName);
    if (bundle.auth.currentUser?.uid === uid) {
      return bundle.db;
    }
  }
  return getActiveDb();
}

function notifyAuthListeners(user: User | null): void {
  activeUser = user;
  authListeners.forEach((cb) => cb(user));
}

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentAuth = getActiveAuth();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentAuth.currentUser?.uid,
      email: currentAuth.currentUser?.email,
      emailVerified: currentAuth.currentUser?.emailVerified,
      isAnonymous: currentAuth.currentUser?.isAnonymous,
      tenantId: currentAuth.currentUser?.tenantId,
      providerInfo:
        currentAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface UserProfileRecord {
  uid: string;
  email: string;
  accountName: string;
  photoUrl?: string;
  lastNameChangeAtMs?: number;
}

export type PlayerStatus = 'online' | 'playing' | 'offline';

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export type RelationRequestState = 'none' | 'incoming' | 'outgoing' | 'accepted';

export interface PublicProfileRecord {
  uid: string;
  accountName: string;
  photoUrl?: string;
  bannerUrl?: string;
  bio: string;
  status: PlayerStatus;
  currentGame: string;
  followersCount: number;
  followingCount: number;
  privacy?: PrivacySettings;
  lastNameChangeAtMs?: number;
  isPublic: boolean;
}

export interface SocialPerson extends PublicProfileRecord {
  iFollow: boolean;
  followsMe: boolean;
  isFriend: boolean;
  requestState: RelationRequestState;
  requestId?: string;
}

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  toUid: string;
  status: FriendRequestStatus;
  person: SocialPerson;
  createdAtMs: number;
}

export interface SocialSnapshot {
  myProfile: PublicProfileRecord;
  following: SocialPerson[];
  followers: SocialPerson[];
  friends: SocialPerson[];
  incomingRequests: FriendRequestRecord[];
  outgoingRequests: FriendRequestRecord[];
}

export interface SearchPlayerResult {
  status: 'found' | 'not_found' | 'self' | 'invalid_name';
  person?: SocialPerson;
  message: string;
}

export interface FriendRequestActionResult {
  status: 'sent' | 'accepted' | 'already_pending' | 'already_friends' | 'not_found' | 'self';
  message: string;
}

async function restoreAllSavedSessions(): Promise<User | null> {
  const map = loadSessionAppMap(localStorage);
  const appNames = Array.from(new Set([DEFAULT_APP_NAME, ...Object.values(map)]));
  const bundles = appNames.map((name) => getOrCreateSessionBundle(name));

  await Promise.all(bundles.map((b) => waitForAuthReady(b.auth)));

  // Sync mapping for any live restored Firebase Auth sessions.
  const liveByUid = new Map<string, FirebaseSessionBundle>();
  bundles.forEach((b) => {
    const u = b.auth.currentUser;
    if (u) {
      liveByUid.set(u.uid, b);
      registerSessionMapping(localStorage, u.uid, b.appName);
    }
  });

  const savedActiveRaw = localStorage.getItem(ACTIVE_SESSION_UID_KEY);
  if (savedActiveRaw === 'guest') {
    return null;
  }

  const savedActiveUid = loadActiveSessionUid(localStorage);
  if (savedActiveUid && liveByUid.has(savedActiveUid)) {
    const target = liveByUid.get(savedActiveUid)!;
    activeAppName = target.appName;
    return target.auth.currentUser;
  }

  const firstLive = liveByUid.values().next().value as FirebaseSessionBundle | undefined;
  if (firstLive && firstLive.auth.currentUser) {
    activeAppName = firstLive.appName;
    saveActiveSessionUid(localStorage, firstLive.auth.currentUser.uid);
    return firstLive.auth.currentUser;
  }

  activeAppName = DEFAULT_APP_NAME;
  return null;
}

export function getConnectedSessionUids(): string[] {
  const map = loadSessionAppMap(localStorage);
  const live = new Set<string>();
  for (const [uid, appName] of Object.entries(map)) {
    const bundle = getOrCreateSessionBundle(appName);
    if (bundle.auth.currentUser?.uid === uid) {
      live.add(uid);
    }
  }
  sessionBundles.forEach((b) => {
    if (b.auth.currentUser) live.add(b.auth.currentUser.uid);
  });
  return Array.from(live);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  authListeners.add(cb);

  let active = true;
  const slotUnsubscribes: Array<() => void> = [];

  void restoreAllSavedSessions().then((initialUser) => {
    if (!active) return;
    notifyAuthListeners(initialUser);

    // Watch the active session for external token revocations/sign-outs.
    sessionBundles.forEach((bundle) => {
      const unsub = onAuthStateChanged(bundle.auth, (u) => {
        if (!active) return;
        if (!u && activeAppName === bundle.appName && activeUser) {
          notifyAuthListeners(null);
        }
      });
      slotUnsubscribes.push(unsub);
    });
  });

  return () => {
    active = false;
    authListeners.delete(cb);
    slotUnsubscribes.forEach((u) => u());
  };
}

export async function switchToSavedSession(uid: string): Promise<User | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;

  const map = loadSessionAppMap(localStorage);
  const candidateNames = new Set<string>([DEFAULT_APP_NAME, ...Object.values(map)]);
  if (map[cleanUid]) {
    const mappedBundle = getOrCreateSessionBundle(map[cleanUid]);
    await waitForAuthReady(mappedBundle.auth);
    if (mappedBundle.auth.currentUser?.uid === cleanUid) {
      activeAppName = mappedBundle.appName;
      saveActiveSessionUid(localStorage, cleanUid);
      notifyAuthListeners(mappedBundle.auth.currentUser);
      return mappedBundle.auth.currentUser;
    }
  }

  for (let i = 1; i <= MAX_SESSION_SLOTS + 2; i++) {
    const slotName = `ps_slot_${i}`;
    if (hasStoredSessionEntry(slotName)) {
      candidateNames.add(slotName);
    }
  }
  for (const name of candidateNames) {
    const bundle = getOrCreateSessionBundle(name);
    await waitForAuthReady(bundle.auth);
    if (bundle.auth.currentUser?.uid === cleanUid) {
      registerSessionMapping(localStorage, cleanUid, bundle.appName);
      activeAppName = bundle.appName;
      saveActiveSessionUid(localStorage, cleanUid);
      notifyAuthListeners(bundle.auth.currentUser);
      return bundle.auth.currentUser;
    }
  }
  return null;
}

export function switchToGuestSession(): void {
  saveActiveSessionUid(localStorage, null);
  notifyAuthListeners(null);
}

export function formatAuthErrorMessage(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    const isAiStudioHost = /\.run\.app$/i.test(host);
    if (isAiStudioHost) {
      return `Este endereço (${host}) ainda não está autorizado para login Google neste projeto Firebase. Confirme a configuração do Firebase aqui no AI Studio para liberar o login.`;
    }
    return `Domínio "${host}" não autorizado no Firebase Auth. Adicione "${host}" em Authentication → Settings → Authorized domains no Firebase Console.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'O navegador bloqueou a janela de login. Libere pop-ups para este site ou abra em uma guia normal (fora de navegador interno).';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    if (isEmbeddedInIframe()) {
      return 'O login foi fechado ou bloqueado dentro deste preview incorporado (sessionStorage particionado). Abra o PS em uma nova guia para entrar com sua conta Google.';
    }
    return 'A janela de login foi fechada antes de concluir. Se apareceu "missing initial state", abra o site direto no Chrome/Safari (fora de navegador interno ou aba anônima).';
  }
  if (isStoragePartitionAuthError(error)) {
    return 'O navegador bloqueou o sessionStorage temporário do login Google (missing initial state). Abra o site em uma guia normal do Chrome/Safari (fora de iframe ou navegador interno).';
  }
  if (code === 'auth/user-disabled') {
    return 'Esta conta foi desativada no Firebase.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Falha de conexão com a internet ao tentar entrar.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Login com Google não está ativado no Firebase Authentication.';
  }
  return code
    ? `Não foi possível conectar a conta (${code}).`
    : 'Não foi possível conectar com a conta de e-mail. Tente novamente.';
}

export async function signInWithEmailGoogle(): Promise<User> {
  const usedLiveApps = new Set<string>();
  const existingMap = loadSessionAppMap(localStorage);
  const candidateAppNames = Array.from(
    new Set([DEFAULT_APP_NAME, ...Object.values(existingMap)])
  );
  const bundlesToCheck = candidateAppNames.map((name) => getOrCreateSessionBundle(name));
  await Promise.all(bundlesToCheck.map((b) => waitForAuthReady(b.auth)));
  for (const b of bundlesToCheck) {
    if (b.auth.currentUser) {
      usedLiveApps.add(b.appName);
    }
  }

  const slotAppName = allocateSlotAppName(usedLiveApps);
  const targetBundle = getOrCreateSessionBundle(slotAppName);
  const result = await signInWithPopup(targetBundle.auth, googleProvider);
  const signedInUser = result.user;

  // If this exact Google account is already signed in inside another slot, reuse that slot!
  for (const existingBundle of sessionBundles.values()) {
    if (
      existingBundle.appName !== targetBundle.appName &&
      existingBundle.auth.currentUser?.uid === signedInUser.uid
    ) {
      await signOut(targetBundle.auth).catch(() => {});
      activeAppName = existingBundle.appName;
      registerSessionMapping(localStorage, signedInUser.uid, existingBundle.appName);
      saveActiveSessionUid(localStorage, signedInUser.uid);
      notifyAuthListeners(existingBundle.auth.currentUser);
      return existingBundle.auth.currentUser;
    }
  }

  activeAppName = targetBundle.appName;
  registerSessionMapping(localStorage, signedInUser.uid, targetBundle.appName);
  saveActiveSessionUid(localStorage, signedInUser.uid);
  notifyAuthListeners(signedInUser);
  return signedInUser;
}

export async function signOutAccount(targetUid?: string): Promise<void> {
  const uidToSignOut = targetUid || activeUser?.uid || getActiveAuth().currentUser?.uid;
  if (!uidToSignOut) {
    saveActiveSessionUid(localStorage, null);
    notifyAuthListeners(null);
    return;
  }

  const map = loadSessionAppMap(localStorage);
  const appName = map[uidToSignOut];
  if (appName) {
    const bundle = getOrCreateSessionBundle(appName);
    await signOut(bundle.auth).catch(() => {});
    removeSessionMapping(localStorage, uidToSignOut);
    if (activeAppName === appName || activeUser?.uid === uidToSignOut) {
      saveActiveSessionUid(localStorage, null);
      notifyAuthListeners(null);
    }
    return;
  }

  await signOut(getActiveAuth()).catch(() => {});
  removeSessionMapping(localStorage, uidToSignOut);
  if (activeUser?.uid === uidToSignOut) {
    saveActiveSessionUid(localStorage, null);
    notifyAuthListeners(null);
  }
}

export async function hashName(name: string): Promise<string> {
  const clean = toNameLookupKey(name);
  const bytes = new TextEncoder().encode(clean);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizePhotoUrl(url?: string | null): string | undefined {
  const safe = sanitizeCloudProfileMedia(url, CLOUD_AVATAR_MAX_CHARS);
  return safe || undefined;
}

function sanitizeBannerUrl(url?: string | null): string | undefined {
  const safe = sanitizeCloudProfileMedia(url, CLOUD_BANNER_MAX_CHARS);
  return safe || undefined;
}

function mapPublicProfile(uid: string, data: Record<string, unknown>): PublicProfileRecord {
  const statusVal = data.status;
  const status: PlayerStatus =
    statusVal === 'playing' || statusVal === 'offline' ? statusVal : 'online';
  const lastNameChangeAtMs = readTimestampMs(data.lastNameChangeAt) || undefined;
  return {
    uid: String(data.uid || uid),
    accountName: normalizePlayerName(String(data.accountName || 'Player')) || 'Player',
    photoUrl: sanitizePhotoUrl(typeof data.photoUrl === 'string' ? data.photoUrl : undefined),
    bannerUrl: sanitizeBannerUrl(typeof data.bannerUrl === 'string' ? data.bannerUrl : undefined),
    bio: String(data.bio || '').slice(0, MAX_BIO_LENGTH),
    status,
    currentGame: String(data.currentGame || '').slice(0, 80),
    followersCount: typeof data.followersCount === 'number' ? Math.max(0, data.followersCount) : 0,
    followingCount: typeof data.followingCount === 'number' ? Math.max(0, data.followingCount) : 0,
    privacy: normalizePrivacySettings(data.privacy),
    lastNameChangeAtMs,
    isPublic: data.isPublic !== false,
  };
}

function readTimestampMs(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(value);
  }
  return 0;
}

function parseRequestStatus(val: unknown): FriendRequestStatus {
  if (val === 'accepted' || val === 'declined') return val;
  return 'pending';
}

export async function loadUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(getActiveDb(), 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      email: String(data.email || ''),
      accountName: String(data.accountName || ''),
      photoUrl: sanitizePhotoUrl(typeof data.photoUrl === 'string' ? data.photoUrl : undefined),
      lastNameChangeAtMs: readTimestampMs(data.lastNameChangeAt) || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function syncNameLookup(uid: string, accountName: string, previousName?: string): Promise<void> {
  const lookupKey = toNameLookupKey(accountName);
  if (!lookupKey) return;

  const newHash = await hashName(accountName);
  const newRef = doc(getActiveDb(), 'nameLookup', newHash);

  try {
    const existingSnap = await getDoc(newRef);
    const payload = {
      uid,
      accountName,
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(newRef, payload);
    } else if (existingSnap.data().uid === uid) {
      await updateDoc(newRef, payload);
    }
  } catch (error) {
    console.warn('Name lookup sync skipped:', error);
  }

  if (previousName && toNameLookupKey(previousName) !== lookupKey) {
    const oldHash = await hashName(previousName);
    const oldRef = doc(getActiveDb(), 'nameLookup', oldHash);
    try {
      const oldSnap = await getDoc(oldRef);
      if (oldSnap.exists() && oldSnap.data().uid === uid) {
        await deleteDoc(oldRef);
      }
    } catch {
      // ignore cleanup failure on legacy name hash
    }
  }
}

export async function syncMyPublicProfile(params: {
  user: User;
  accountName: string;
  status?: PlayerStatus;
  currentGame?: string;
}): Promise<PublicProfileRecord> {
  const { user, accountName, status = 'online', currentGame = '' } = params;
  const uid = user.uid;
  const cleanName = normalizePlayerName(accountName || user.displayName || 'Player') || 'Player';
  const photoUrl = sanitizePhotoUrl(user.photoURL);
  const cleanGame = currentGame.trim().slice(0, 80);

  const profilePath = `profiles/${uid}`;
  const profileRef = doc(getActiveDb(), 'profiles', uid);
  let result: PublicProfileRecord;
  let previousName = '';

  try {
    const existingSnap = await getDoc(profileRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      previousName = String(existingData.accountName || '');
      const nameChanged = cleanName !== previousName;
      const updatePayload: Record<string, unknown> = {
        status,
        currentGame: cleanGame,
        updatedAt: serverTimestamp(),
      };
      if (nameChanged) {
        const lastMs = readTimestampMs(existingData.lastNameChangeAt);
        const cd = getNameChangeCooldownState(lastMs);
        if (cd.allowed) {
          updatePayload.accountName = cleanName;
          updatePayload.lastNameChangeAt = serverTimestamp();
        }
      }
      if (photoUrl && typeof existingData.photoUrl !== 'string') {
        updatePayload.photoUrl = photoUrl;
      }
      if ('maskedEmail' in existingData) {
        updatePayload.maskedEmail = deleteField();
      }
      await updateDoc(profileRef, updatePayload);
      result = mapPublicProfile(uid, {
        ...existingData,
        accountName: typeof updatePayload.accountName === 'string' ? updatePayload.accountName : previousName || cleanName,
        photoUrl: typeof existingData.photoUrl === 'string' ? existingData.photoUrl : photoUrl,
        status,
        currentGame: cleanGame,
      });
    } else {
      const createPayload: Record<string, unknown> = {
        uid,
        accountName: cleanName,
        bio: '',
        status,
        currentGame: cleanGame,
        followersCount: 0,
        followingCount: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoUrl) createPayload.photoUrl = photoUrl;
      await setDoc(profileRef, createPayload);
      result = {
        uid,
        accountName: cleanName,
        photoUrl,
        bio: '',
        status,
        currentGame: cleanGame,
        followersCount: 0,
        followingCount: 0,
        privacy: normalizePrivacySettings(undefined),
        isPublic: true,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  await syncNameLookup(uid, result.accountName, previousName);
  return result;
}

export async function saveProfileAppearance(params: {
  user: User;
  photoUrl?: string;
  bannerUrl?: string;
}): Promise<boolean> {
  const { user, photoUrl, bannerUrl } = params;
  const uid = user.uid;
  const activeDatabase = getActiveDb();
  const profileRef = doc(activeDatabase, 'profiles', uid);
  const profileUpdates: Record<string, unknown> = {};
  let hasChanges = false;

  if (photoUrl !== undefined) {
    const cleanPhoto = photoUrl === '' ? '' : sanitizeCloudProfileMedia(photoUrl, CLOUD_AVATAR_MAX_CHARS);
    if (photoUrl !== '' && !cleanPhoto) return false;
    profileUpdates.photoUrl = cleanPhoto;
    hasChanges = true;
  }

  if (bannerUrl !== undefined) {
    const cleanBanner = bannerUrl === '' ? '' : sanitizeCloudProfileMedia(bannerUrl, CLOUD_BANNER_MAX_CHARS);
    if (bannerUrl !== '' && !cleanBanner) return false;
    profileUpdates.bannerUrl = cleanBanner;
    hasChanges = true;
  }

  if (!hasChanges) return false;

  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return false;
    await updateDoc(profileRef, {
      ...profileUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }

  if (photoUrl !== undefined) {
    try {
      const userRef = doc(activeDatabase, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        await updateDoc(userRef, {
          photoUrl: profileUpdates.photoUrl,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // non-fatal mirror update on private profile
    }
  }

  return true;
}

export async function saveUserProfile(params: {
  user: User;
  accountName: string;
  isNew?: boolean;
}): Promise<UserProfileRecord> {
  const { user, accountName } = params;
  const uid = user.uid;
  const email = (user.email || '').trim().slice(0, 254);
  const cleanName = normalizePlayerName(accountName);
  if (!cleanName) {
    throw new Error('Digite um nome válido para a conta.');
  }
  const googlePhotoUrl = sanitizePhotoUrl(user.photoURL);
  let resolvedPhotoUrl = googlePhotoUrl;
  const path = `users/${uid}`;
  const ref = doc(getActiveDb(), 'users', uid);
  let lastNameChangeAtMs: number | undefined;

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      const prevName = String(existingData.accountName || '');
      const existingLastMs = readTimestampMs(existingData.lastNameChangeAt) || undefined;
      const nameChanged = cleanName !== prevName;
      if (nameChanged && existingLastMs) {
        const cd = getNameChangeCooldownState(existingLastMs);
        if (!cd.allowed) {
          throw new Error(`Você só pode trocar o nome novamente em ${formatNameCooldownPt(cd.remainingMs)}.`);
        }
      }
      const updatePayload: Record<string, unknown> = {
        accountName: cleanName,
        updatedAt: serverTimestamp(),
      };
      if (nameChanged) {
        updatePayload.lastNameChangeAt = serverTimestamp();
        lastNameChangeAtMs = Date.now();
      } else {
        lastNameChangeAtMs = existingLastMs;
      }
      if (typeof existingData.photoUrl === 'string') {
        resolvedPhotoUrl = sanitizePhotoUrl(existingData.photoUrl);
      } else if (googlePhotoUrl) {
        updatePayload.photoUrl = googlePhotoUrl;
      }
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        uid,
        email,
        accountName: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (googlePhotoUrl) createPayload.photoUrl = googlePhotoUrl;
      await setDoc(ref, createPayload);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('trocar o nome novamente')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  await syncMyPublicProfile({ user, accountName: cleanName, status: 'online', currentGame: '' });
  return { uid, email, accountName: cleanName, photoUrl: resolvedPhotoUrl, lastNameChangeAtMs };
}

export async function updateMyPrivacy(user: User, privacy: PrivacySettings): Promise<void> {
  const safePrivacy = normalizePrivacySettings(privacy);
  const path = `profiles/${user.uid}`;
  const ref = doc(getActiveDb(), 'profiles', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      privacy: safePrivacy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMyBio(user: User, rawBio: string): Promise<PublicProfileRecord> {
  const mod = moderateBio(rawBio);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'Sua biografia foi bloqueada pela moderação.');
  }
  const path = `profiles/${user.uid}`;
  const ref = doc(getActiveDb(), 'profiles', user.uid);
  try {
    await updateDoc(ref, {
      bio: mod.sanitized,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Perfil não encontrado.');
    }
    return mapPublicProfile(user.uid, snap.data());
  } catch (error) {
    if (error instanceof Error && error.message === 'Perfil não encontrado.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePresenceStatus(
  uid: string,
  status: PlayerStatus,
  currentGame: string
): Promise<void> {
  const cleanGame = status === 'playing' ? currentGame.trim().slice(0, 80) : '';
  const path = `profiles/${uid}`;
  const ref = doc(getSessionDbForUid(uid), 'profiles', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status === status && String(data.currentGame || '') === cleanGame) {
      return;
    }
    await updateDoc(ref, {
      status,
      currentGame: cleanGame,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getPublicProfile(uid: string): Promise<PublicProfileRecord | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(getActiveDb(), 'profiles', uid));
    if (!snap.exists()) return null;
    return mapPublicProfile(uid, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function followUserByUid(user: User, targetUid: string): Promise<void> {
  if (!targetUid || targetUid === user.uid) {
    throw new Error('Você não pode seguir a si mesmo.');
  }
  const followId = `${user.uid}_${targetUid}`;
  const edgeRef = doc(getActiveDb(), 'follows', followId);
  try {
    const existingEdge = await getDoc(edgeRef);
    if (existingEdge.exists()) return;

    const activeDatabase = getActiveDb();
    const batch = writeBatch(activeDatabase);
    batch.set(edgeRef, {
      followerUid: user.uid,
      targetUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(activeDatabase, 'profiles', user.uid), {
      followingCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(activeDatabase, 'profiles', targetUid), {
      followersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function unfollowUserByUid(user: User, targetUid: string): Promise<void> {
  if (!targetUid || targetUid === user.uid) return;
  const followId = `${user.uid}_${targetUid}`;
  const edgeRef = doc(getActiveDb(), 'follows', followId);
  try {
    const existingEdge = await getDoc(edgeRef);
    if (!existingEdge.exists()) return;

    const activeDatabase = getActiveDb();
    const batch = writeBatch(activeDatabase);
    batch.delete(edgeRef);
    batch.update(doc(activeDatabase, 'profiles', user.uid), {
      followingCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(activeDatabase, 'profiles', targetUid), {
      followersCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function searchPlayerByName(
  user: User,
  rawName: string
): Promise<SearchPlayerResult> {
  const cleanName = normalizePlayerName(rawName);
  if (!cleanName) {
    return {
      status: 'invalid_name',
      message: 'Digite o nome da conta do jogador.',
    };
  }

  const nameHash = await hashName(cleanName);
  const lookupPath = `nameLookup/${nameHash}`;
  let targetUid = '';
  try {
    const lookupSnap = await getDoc(doc(getActiveDb(), 'nameLookup', nameHash));
    if (!lookupSnap.exists()) {
      return {
        status: 'not_found',
        message: 'Nenhum jogador encontrado com esse nome. A pessoa precisa entrar no PS pelo menos uma vez.',
      };
    }
    targetUid = String(lookupSnap.data().uid || '');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lookupPath);
  }

  if (!targetUid) {
    return {
      status: 'not_found',
      message: 'Jogador não encontrado.',
    };
  }
  if (targetUid === user.uid) {
    return {
      status: 'self',
      message: 'Esse é o seu próprio perfil.',
    };
  }

  const profile = await getPublicProfile(targetUid);
  if (!profile) {
    return {
      status: 'not_found',
      message: 'Este perfil não está disponível no momento.',
    };
  }

  const safeGetDoc = async (pathCol: 'follows' | 'friendRequests', id: string) => {
    try {
      return await getDoc(doc(getActiveDb(), pathCol, id));
    } catch {
      return null;
    }
  };

  const [myFollowSnap, reverseFollowSnap, outgoingReqSnap, incomingReqSnap] = await Promise.all([
    safeGetDoc('follows', `${user.uid}_${targetUid}`),
    safeGetDoc('follows', `${targetUid}_${user.uid}`),
    safeGetDoc('friendRequests', `${user.uid}_${targetUid}`),
    safeGetDoc('friendRequests', `${targetUid}_${user.uid}`),
  ]);

  const iFollow = Boolean(myFollowSnap?.exists());
  const followsMe = Boolean(reverseFollowSnap?.exists());
  const outgoingStatus = outgoingReqSnap?.exists()
    ? parseRequestStatus(outgoingReqSnap.data().status)
    : null;
  const incomingStatus = incomingReqSnap?.exists()
    ? parseRequestStatus(incomingReqSnap.data().status)
    : null;

  let requestState: RelationRequestState = 'none';
  let requestId: string | undefined;
  if (outgoingStatus === 'accepted' && outgoingReqSnap) {
    requestState = 'accepted';
    requestId = outgoingReqSnap.id;
  } else if (incomingStatus === 'accepted' && incomingReqSnap) {
    requestState = 'accepted';
    requestId = incomingReqSnap.id;
  } else if (incomingStatus === 'pending' && incomingReqSnap) {
    requestState = 'incoming';
    requestId = incomingReqSnap.id;
  } else if (outgoingStatus === 'pending' && outgoingReqSnap) {
    requestState = 'outgoing';
    requestId = outgoingReqSnap.id;
  }

  const isFriend = (iFollow && followsMe) || requestState === 'accepted';
  return {
    status: 'found',
    person: {
      ...profile,
      iFollow,
      followsMe,
      isFriend,
      requestState,
      requestId,
    },
    message: `Jogador encontrado: ${profile.accountName}.`,
  };
}

function resolveActorDisplayName(user: User, actorName?: string): string {
  const clean = (actorName || '').trim();
  if (clean) return clean.slice(0, 32);
  const disp = (user.displayName || '').trim();
  if (disp) return disp.slice(0, 32);
  return 'Player';
}

export async function createNotification(params: {
  actorUser: User;
  actorName?: string;
  recipientUid: string;
  type: Exclude<NotificationKind, 'profile_view'>;
  messagePreview?: string;
  chatId?: string;
}): Promise<void> {
  const { actorUser, actorName, recipientUid, type, messagePreview = '', chatId = '' } = params;
  if (!recipientUid || recipientUid === actorUser.uid) return;
  const activeDatabase = getActiveDb();
  const displayName = resolveActorDisplayName(actorUser, actorName);
  const cleanPreview = messagePreview.trim().slice(0, 140);
  const cleanChatId = chatId.trim().slice(0, 260);

  let notifId = `fr_req_${recipientUid}_${actorUser.uid}`;
  if (type === 'message') notifId = `msg_${recipientUid}_${actorUser.uid}`;
  else if (type === 'friend_accepted') notifId = `fr_acc_${recipientUid}_${actorUser.uid}`;
  else if (type === 'friend_removed') notifId = `fr_rem_${recipientUid}_${actorUser.uid}`;

  const notifRef = doc(activeDatabase, 'notifications', notifId);
  try {
    const existingSnap = await getDoc(notifRef);
    if (type === 'message') {
      const prevData = existingSnap.exists() ? existingSnap.data() : null;
      const prevList =
        prevData && Array.isArray(prevData.recentMessages)
          ? prevData.recentMessages.map((x) => String(x || '').trim().slice(0, 140)).filter(Boolean)
          : prevData && prevData.messagePreview
          ? [String(prevData.messagePreview).trim().slice(0, 140)]
          : [];
      const nextRecent = cleanPreview ? [cleanPreview, ...prevList].slice(0, 8) : prevList.slice(0, 8);
      if (existingSnap.exists()) {
        await updateDoc(notifRef, {
          actorName: displayName,
          messagePreview: cleanPreview,
          recentMessages: nextRecent,
          chatId: cleanChatId,
          read: false,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(notifRef, {
          recipientUid,
          actorUid: actorUser.uid,
          actorName: displayName,
          type,
          messagePreview: cleanPreview,
          recentMessages: nextRecent,
          chatId: cleanChatId,
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    if (existingSnap.exists()) {
      await updateDoc(notifRef, {
        actorName: displayName,
        messagePreview: cleanPreview,
        read: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(notifRef, {
        recipientUid,
        actorUid: actorUser.uid,
        actorName: displayName,
        type,
        messagePreview: cleanPreview,
        chatId: cleanChatId,
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // non-fatal so core friend/chat actions never fail solely due to notification write
  }
}

export async function sendFriendRequest(
  user: User,
  targetUid: string,
  actorName?: string
): Promise<FriendRequestActionResult> {
  if (!targetUid || targetUid === user.uid) {
    return { status: 'self', message: 'Você não pode enviar pedido para si mesmo.' };
  }

  const outgoingId = `${user.uid}_${targetUid}`;
  const incomingId = `${targetUid}_${user.uid}`;
  const outgoingRef = doc(getActiveDb(), 'friendRequests', outgoingId);
  const incomingRef = doc(getActiveDb(), 'friendRequests', incomingId);

  try {
    const [outgoingSnap, incomingSnap] = await Promise.all([
      getDoc(outgoingRef),
      getDoc(incomingRef),
    ]);

    if (incomingSnap.exists()) {
      const status = parseRequestStatus(incomingSnap.data().status);
      if (status === 'accepted') {
        return { status: 'already_friends', message: 'Vocês já são amigos!' };
      }
      if (status === 'pending') {
        await updateDoc(incomingRef, {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        await createNotification({
          actorUser: user,
          actorName,
          recipientUid: targetUid,
          type: 'friend_accepted',
        });
        return {
          status: 'accepted',
          message: 'Pedido recebido aceito! Vocês agora são amigos.',
        };
      }
    }

    if (outgoingSnap.exists()) {
      const status = parseRequestStatus(outgoingSnap.data().status);
      if (status === 'accepted') {
        return { status: 'already_friends', message: 'Vocês já são amigos!' };
      }
      if (status === 'pending') {
        return { status: 'already_pending', message: 'Você já enviou um pedido para este jogador.' };
      }
      await updateDoc(outgoingRef, {
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        actorUser: user,
        actorName,
        recipientUid: targetUid,
        type: 'friend_request',
      });
      return { status: 'sent', message: 'Pedido de amizade enviado!' };
    }

    await setDoc(outgoingRef, {
      fromUid: user.uid,
      toUid: targetUid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      actorUser: user,
      actorName,
      recipientUid: targetUid,
      type: 'friend_request',
    });
    return { status: 'sent', message: 'Pedido de amizade enviado!' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendRequests/${outgoingId}`);
  }
}

export async function acceptFriendRequest(
  user: User,
  fromUid: string,
  actorName?: string
): Promise<void> {
  const reqId = `${fromUid}_${user.uid}`;
  const ref = doc(getActiveDb(), 'friendRequests', reqId);
  try {
    await updateDoc(ref, {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      actorUser: user,
      actorName,
      recipientUid: fromUid,
      type: 'friend_accepted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${reqId}`);
  }
}

export async function declineFriendRequest(user: User, fromUid: string): Promise<void> {
  const reqId = `${fromUid}_${user.uid}`;
  const ref = doc(getActiveDb(), 'friendRequests', reqId);
  try {
    await updateDoc(ref, {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${reqId}`);
  }
}

export async function cancelFriendRequest(user: User, toUid: string): Promise<void> {
  const reqId = `${user.uid}_${toUid}`;
  const ref = doc(getActiveDb(), 'friendRequests', reqId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendRequests/${reqId}`);
  }
}

export async function removeFriendship(
  user: User,
  otherUid: string,
  actorName?: string
): Promise<void> {
  const activeDatabase = getActiveDb();
  const outRef = doc(activeDatabase, 'friendRequests', `${user.uid}_${otherUid}`);
  const inRef = doc(activeDatabase, 'friendRequests', `${otherUid}_${user.uid}`);
  try {
    const [outSnap, inSnap] = await Promise.all([getDoc(outRef), getDoc(inRef)]);
    const ops: Promise<void>[] = [];
    if (outSnap.exists() && parseRequestStatus(outSnap.data().status) === 'accepted') {
      ops.push(deleteDoc(outRef));
    }
    if (inSnap.exists() && parseRequestStatus(inSnap.data().status) === 'accepted') {
      ops.push(deleteDoc(inRef));
    }
    await Promise.all(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendRequests/${user.uid}_${otherUid}`);
  }
  await unfollowUserByUid(user, otherUid);
  await createNotification({
    actorUser: user,
    actorName,
    recipientUid: otherUid,
    type: 'friend_removed',
  });
}

export async function loadSocialData(
  user: User,
  fallbackName: string
): Promise<SocialSnapshot> {
  let myProfile = await getPublicProfile(user.uid);
  if (!myProfile) {
    myProfile = await syncMyPublicProfile({
      user,
      accountName: fallbackName || user.displayName || 'Player',
      status: 'online',
      currentGame: '',
    });
  } else {
    void syncNameLookup(user.uid, myProfile.accountName).catch(() => {});
  }

  const activeDatabase = getActiveDb();
  const followsCol = collection(activeDatabase, 'follows');
  const reqsCol = collection(activeDatabase, 'friendRequests');

  let followingSnap;
  let followersSnap;
  let incomingReqSnap;
  let outgoingReqSnap;

  try {
    [followingSnap, followersSnap] = await Promise.all([
      getDocs(query(followsCol, where('followerUid', '==', user.uid), limit(100))),
      getDocs(query(followsCol, where('targetUid', '==', user.uid), limit(100))),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'follows');
  }

  try {
    [incomingReqSnap, outgoingReqSnap] = await Promise.all([
      getDocs(query(reqsCol, where('toUid', '==', user.uid), limit(100))),
      getDocs(query(reqsCol, where('fromUid', '==', user.uid), limit(100))),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'friendRequests');
  }

  const followingUids = new Set<string>();
  const followerUids = new Set<string>();
  const acceptedFriendUids = new Set<string>();
  const requestMetaByUid = new Map<string, { state: RelationRequestState; id: string }>();

  const pendingIncomingRaw: { id: string; fromUid: string; toUid: string; createdAtMs: number }[] = [];
  const pendingOutgoingRaw: { id: string; fromUid: string; toUid: string; createdAtMs: number }[] = [];

  followingSnap.forEach((d) => {
    const t = String(d.data().targetUid || '');
    if (t && t !== user.uid) followingUids.add(t);
  });
  followersSnap.forEach((d) => {
    const f = String(d.data().followerUid || '');
    if (f && f !== user.uid) followerUids.add(f);
  });

  incomingReqSnap.forEach((d) => {
    const data = d.data();
    const fromUid = String(data.fromUid || '');
    if (!fromUid || fromUid === user.uid) return;
    const status = parseRequestStatus(data.status);
    if (status === 'pending') {
      pendingIncomingRaw.push({
        id: d.id,
        fromUid,
        toUid: user.uid,
        createdAtMs: readTimestampMs(data.createdAt),
      });
      requestMetaByUid.set(fromUid, { state: 'incoming', id: d.id });
    } else if (status === 'accepted') {
      acceptedFriendUids.add(fromUid);
      requestMetaByUid.set(fromUid, { state: 'accepted', id: d.id });
    }
  });

  outgoingReqSnap.forEach((d) => {
    const data = d.data();
    const toUid = String(data.toUid || '');
    if (!toUid || toUid === user.uid) return;
    const status = parseRequestStatus(data.status);
    if (status === 'pending') {
      pendingOutgoingRaw.push({
        id: d.id,
        fromUid: user.uid,
        toUid,
        createdAtMs: readTimestampMs(data.createdAt),
      });
      if (!requestMetaByUid.has(toUid)) {
        requestMetaByUid.set(toUid, { state: 'outgoing', id: d.id });
      }
    } else if (status === 'accepted') {
      acceptedFriendUids.add(toUid);
      requestMetaByUid.set(toUid, { state: 'accepted', id: d.id });
    }
  });

  const allOtherUids = Array.from(
    new Set([
      ...followingUids,
      ...followerUids,
      ...acceptedFriendUids,
      ...pendingIncomingRaw.map((r) => r.fromUid),
      ...pendingOutgoingRaw.map((r) => r.toUid),
    ])
  );

  const fetchedProfiles = await Promise.all(
    allOtherUids.map(async (uid) => {
      try {
        return await getPublicProfile(uid);
      } catch {
        return null;
      }
    })
  );

  const profileMap = new Map<string, PublicProfileRecord>();
  fetchedProfiles.forEach((p) => {
    if (p) profileMap.set(p.uid, p);
  });

  const toSocialPerson = (uid: string): SocialPerson | null => {
    const prof = profileMap.get(uid);
    if (!prof) return null;
    const iFollow = followingUids.has(uid);
    const followsMe = followerUids.has(uid);
    const reqMeta = requestMetaByUid.get(uid);
    const requestState = reqMeta?.state || 'none';
    const isFriend = (iFollow && followsMe) || acceptedFriendUids.has(uid);
    return {
      ...prof,
      iFollow,
      followsMe,
      isFriend,
      requestState,
      requestId: reqMeta?.id,
    };
  };

  const sortPeople = (a: SocialPerson, b: SocialPerson) => {
    if (a.isFriend !== b.isFriend) return a.isFriend ? -1 : 1;
    const rank = (s: PlayerStatus) => (s === 'playing' ? 0 : s === 'online' ? 1 : 2);
    if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
    return a.accountName.localeCompare(b.accountName, 'pt-BR');
  };

  const following = Array.from(followingUids)
    .map(toSocialPerson)
    .filter((p): p is SocialPerson => Boolean(p))
    .sort(sortPeople);

  const followers = Array.from(followerUids)
    .map(toSocialPerson)
    .filter((p): p is SocialPerson => Boolean(p))
    .sort(sortPeople);

  const friendUidSet = new Set<string>([...acceptedFriendUids]);
  followingUids.forEach((uid) => {
    if (followerUids.has(uid)) friendUidSet.add(uid);
  });

  const friends = Array.from(friendUidSet)
    .map(toSocialPerson)
    .filter((p): p is SocialPerson => Boolean(p))
    .sort(sortPeople);

  const incomingRequests: FriendRequestRecord[] = pendingIncomingRaw
    .map((r): FriendRequestRecord | null => {
      const person = toSocialPerson(r.fromUid);
      if (!person) return null;
      return {
        id: r.id,
        fromUid: r.fromUid,
        toUid: r.toUid,
        status: 'pending',
        person,
        createdAtMs: r.createdAtMs,
      };
    })
    .filter((r): r is FriendRequestRecord => Boolean(r))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  const outgoingRequests: FriendRequestRecord[] = pendingOutgoingRaw
    .map((r): FriendRequestRecord | null => {
      const person = toSocialPerson(r.toUid);
      if (!person) return null;
      return {
        id: r.id,
        fromUid: r.fromUid,
        toUid: r.toUid,
        status: 'pending',
        person,
        createdAtMs: r.createdAtMs,
      };
    })
    .filter((r): r is FriendRequestRecord => Boolean(r))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  return {
    myProfile,
    following,
    followers,
    friends,
    incomingRequests,
    outgoingRequests,
  };
}

export interface ProfileViewRecord {
  id: string;
  targetUid: string;
  viewerUid: string;
  viewerName: string;
  viewerPhotoUrl?: string;
  viewedAtMs: number;
}

export interface ChatMessageRecord {
  id: string;
  senderUid: string;
  recipientUid: string;
  text: string;
  createdAtMs: number;
}

function parseNotificationType(raw: unknown): NotificationKind {
  if (
    raw === 'message' ||
    raw === 'friend_accepted' ||
    raw === 'friend_removed' ||
    raw === 'friend_request' ||
    raw === 'profile_view'
  ) {
    return raw;
  }
  return 'friend_request';
}

function mapNotificationDoc(id: string, data: Record<string, unknown>): NotificationItem {
  const recentRaw = Array.isArray(data.recentMessages) ? data.recentMessages : undefined;
  const recentMessages = recentRaw
    ? recentRaw.map((x) => String(x || '').trim().slice(0, 140)).filter(Boolean).slice(0, 8)
    : undefined;
  return {
    id,
    recipientUid: String(data.recipientUid || ''),
    actorUid: String(data.actorUid || ''),
    actorName: String(data.actorName || 'Player'),
    type: parseNotificationType(data.type),
    messagePreview: String(data.messagePreview || ''),
    recentMessages,
    chatId: String(data.chatId || ''),
    read: Boolean(data.read),
    createdAtMs: readTimestampMs(data.createdAt),
    updatedAtMs: readTimestampMs(data.updatedAt) || readTimestampMs(data.createdAt),
  };
}

export async function recordProfileView(params: {
  viewerUser: User;
  viewerName?: string;
  viewerPhotoUrl?: string;
  targetUid: string;
}): Promise<void> {
  const { viewerUser, viewerName, viewerPhotoUrl, targetUid } = params;
  if (!targetUid || targetUid === viewerUser.uid) return;

  const activeDatabase = getActiveDb();
  const displayName = resolveActorDisplayName(viewerUser, viewerName);
  const safePhoto =
    sanitizePhotoUrl(viewerPhotoUrl) || sanitizePhotoUrl(viewerUser.photoURL);

  const viewId = `${targetUid}_${viewerUser.uid}`;
  const viewRef = doc(activeDatabase, 'profileViews', viewId);
  try {
    const existingView = await getDoc(viewRef);
    if (existingView.exists()) {
      const payload: Record<string, unknown> = {
        viewerName: displayName,
        viewedAt: serverTimestamp(),
      };
      if (safePhoto) payload.viewerPhotoUrl = safePhoto;
      await updateDoc(viewRef, payload);
    } else {
      const payload: Record<string, unknown> = {
        targetUid,
        viewerUid: viewerUser.uid,
        viewerName: displayName,
        isPublic: true,
        viewedAt: serverTimestamp(),
      };
      if (safePhoto) payload.viewerPhotoUrl = safePhoto;
      await setDoc(viewRef, payload);
    }
  } catch {
    // non-fatal view tracking error
  }

  const notifId = `pv_${targetUid}_${viewerUser.uid}`;
  const notifRef = doc(activeDatabase, 'notifications', notifId);
  try {
    const existingNotif = await getDoc(notifRef);
    if (!existingNotif.exists()) {
      await setDoc(notifRef, {
        recipientUid: targetUid,
        actorUid: viewerUser.uid,
        actorName: displayName,
        type: 'profile_view',
        messagePreview: '',
        chatId: '',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existingNotif.data();
      const prevMs = readTimestampMs(data.updatedAt);
      const wasRead = Boolean(data.read);
      const now = Date.now();
      if (now - prevMs > 5 * 60_000 || (wasRead && now - prevMs > 60_000)) {
        await updateDoc(notifRef, {
          actorName: displayName,
          read: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // non-fatal notification error
  }
}

export async function loadProfileViews(targetUid: string): Promise<ProfileViewRecord[]> {
  if (!targetUid) return [];
  const activeDatabase = getActiveDb();
  try {
    const snap = await getDocs(
      query(
        collection(activeDatabase, 'profileViews'),
        where('targetUid', '==', targetUid),
        where('isPublic', '==', true),
        limit(50)
      )
    );
    const items: ProfileViewRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        targetUid: String(data.targetUid || ''),
        viewerUid: String(data.viewerUid || ''),
        viewerName: String(data.viewerName || 'Player'),
        viewerPhotoUrl: sanitizePhotoUrl(
          typeof data.viewerPhotoUrl === 'string' ? data.viewerPhotoUrl : undefined
        ),
        viewedAtMs: readTimestampMs(data.viewedAt),
      });
    });
    return items.sort((a, b) => b.viewedAtMs - a.viewedAtMs);
  } catch {
    return [];
  }
}

export function subscribeNotifications(
  uid: string,
  onChange: (items: NotificationItem[]) => void
): () => void {
  if (!uid) {
    onChange([]);
    return () => {};
  }
  const activeDatabase = getSessionDbForUid(uid);
  const q = query(
    collection(activeDatabase, 'notifications'),
    where('recipientUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: NotificationItem[] = [];
      snap.forEach((d) => {
        items.push(mapNotificationDoc(d.id, d.data()));
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(items);
    },
    () => {
      // avoid surfacing transient errors during session switch
    }
  );
}

export async function fetchUnreadNotificationCountForUid(uid: string): Promise<number> {
  if (!uid) return 0;
  try {
    const targetDb = getSessionDbForUid(uid);
    const snap = await getDocs(
      query(
        collection(targetDb, 'notifications'),
        where('recipientUid', '==', uid),
        limit(50)
      )
    );
    const items: NotificationItem[] = [];
    snap.forEach((d) => {
      items.push(mapNotificationDoc(d.id, d.data()));
    });
    const grouped = groupNotifications(items);
    return grouped.filter((g) => !g.read).length;
  } catch {
    return 0;
  }
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return;
  const activeDatabase = getActiveDb();
  const batch = writeBatch(activeDatabase);
  uniqueIds.slice(0, 40).forEach((id) => {
    batch.update(doc(activeDatabase, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${uniqueIds[0]}`);
  }
}

export async function deleteNotificationIds(ids: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return;
  const activeDatabase = getActiveDb();
  const batch = writeBatch(activeDatabase);
  uniqueIds.slice(0, 40).forEach((id) => {
    batch.delete(doc(activeDatabase, 'notifications', id));
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${uniqueIds[0]}`);
  }
}

export function subscribeChatMessages(
  userUid: string,
  friendUid: string,
  onChange: (messages: ChatMessageRecord[]) => void
): () => void {
  if (!userUid || !friendUid || userUid === friendUid) {
    onChange([]);
    return () => {};
  }

  const chatId = buildChatId(userUid, friendUid);
  const activeDatabase = getActiveDb();
  const chatRef = doc(activeDatabase, 'chats', chatId);
  let messagesUnsub: (() => void) | null = null;
  let active = true;

  const chatUnsub = onSnapshot(
    chatRef,
    (chatSnap) => {
      if (!active) return;
      if (!chatSnap.exists()) {
        if (messagesUnsub) {
          messagesUnsub();
          messagesUnsub = null;
        }
        onChange([]);
        return;
      }
      if (!messagesUnsub) {
        const msgQuery = query(
          collection(activeDatabase, 'chats', chatId, 'messages'),
          orderBy('createdAt', 'asc'),
          limit(100)
        );
        messagesUnsub = onSnapshot(
          msgQuery,
          (snap) => {
            if (!active) return;
            const list: ChatMessageRecord[] = [];
            snap.forEach((d) => {
              const data = d.data();
              list.push({
                id: d.id,
                senderUid: String(data.senderUid || ''),
                recipientUid: String(data.recipientUid || ''),
                text: String(data.text || ''),
                createdAtMs: readTimestampMs(data.createdAt),
              });
            });
            onChange(list);
          },
          () => {
            // ignore transient permission error when friendship changes
          }
        );
      }
    },
    () => {
      if (active) onChange([]);
    }
  );

  return () => {
    active = false;
    chatUnsub();
    if (messagesUnsub) messagesUnsub();
  };
}

export async function sendChatMessage(params: {
  user: User;
  senderName?: string;
  friendUid: string;
  text: string;
}): Promise<void> {
  const { user, senderName, friendUid, text } = params;
  const cleanText = text.trim().slice(0, 500);
  if (!cleanText || !friendUid || friendUid === user.uid) return;

  const chatId = buildChatId(user.uid, friendUid);
  const [uid1, uid2] = user.uid < friendUid ? [user.uid, friendUid] : [friendUid, user.uid];
  const activeDatabase = getActiveDb();
  const chatRef = doc(activeDatabase, 'chats', chatId);
  const msgRef = doc(collection(activeDatabase, 'chats', chatId, 'messages'));
  const preview = cleanText.slice(0, 200);

  try {
    const existingChat = await getDoc(chatRef);
    const batch = writeBatch(activeDatabase);
    if (existingChat.exists()) {
      batch.update(chatRef, {
        lastMessage: preview,
        lastSenderUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(chatRef, {
        uid1,
        uid2,
        lastMessage: preview,
        lastSenderUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(msgRef, {
      senderUid: user.uid,
      recipientUid: friendUid,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages/${msgRef.id}`);
  }

  await createNotification({
    actorUser: user,
    actorName: senderName,
    recipientUid: friendUid,
    type: 'message',
    messagePreview: cleanText.slice(0, 140),
    chatId,
  });
}

// ---------- Play Store (Global Playtime Rankings & Community UGC HTML Games) ----------

function parseUgcCategory(raw: unknown): UgcCategory {
  const str = String(raw || '');
  return (UGC_CATEGORIES as readonly string[]).includes(str)
    ? (str as UgcCategory)
    : 'Arcade';
}

export async function loadGlobalGameStats(): Promise<Record<string, GlobalGameStatRecord>> {
  const activeDatabase = getActiveDb();
  const out: Record<string, GlobalGameStatRecord> = {};
  try {
    const snap = await getDocs(
      query(
        collection(activeDatabase, 'gameStats'),
        where('isPublic', '==', true),
        limit(80)
      )
    );
    snap.forEach((d) => {
      const data = d.data();
      const gameId = String(data.gameId || d.id);
      const sourceRaw = String(data.sourceKind || 'builtin');
      const sourceKind: 'builtin' | 'ugc' | 'rom' =
        sourceRaw === 'ugc' || sourceRaw === 'rom' ? sourceRaw : 'builtin';
      out[gameId] = {
        gameId,
        gameName: String(data.gameName || gameId).slice(0, 80),
        sourceKind,
        totalPlayMs: typeof data.totalPlayMs === 'number' ? Math.max(0, data.totalPlayMs) : 0,
        playCount: typeof data.playCount === 'number' ? Math.max(0, data.playCount) : 0,
        downloadCount: typeof data.downloadCount === 'number' ? Math.max(0, data.downloadCount) : 0,
        likesCount: typeof data.likesCount === 'number' ? Math.max(0, data.likesCount) : 0,
        updatedAtMs: readTimestampMs(data.updatedAt),
      };
    });
  } catch {
    // fallback gracefully if rules aren't deployed yet or client is offline
  }
  return out;
}

export async function loadUgcGames(): Promise<UgcGameRecord[]> {
  const activeDatabase = getActiveDb();
  const out: UgcGameRecord[] = [];
  try {
    const snap = await getDocs(
      query(
        collection(activeDatabase, 'ugcGames'),
        where('isPublic', '==', true),
        limit(60)
      )
    );
    snap.forEach((d) => {
      const data = d.data();
      out.push({
        id: String(data.id || d.id),
        title: String(data.title || 'Jogo HTML').slice(0, 60),
        desc: String(data.desc || '').slice(0, 240),
        category: parseUgcCategory(data.category),
        authorUid: String(data.authorUid || ''),
        authorName: String(data.authorName || 'Criador').slice(0, 32),
        c1: /^#[0-9a-fA-F]{6}$/.test(String(data.c1 || '')) ? String(data.c1) : '#1d5bc4',
        c2: /^#[0-9a-fA-F]{6}$/.test(String(data.c2 || '')) ? String(data.c2) : '#081b4b',
        htmlContent: String(data.htmlContent || ''),
        totalPlayMs: typeof data.totalPlayMs === 'number' ? Math.max(0, data.totalPlayMs) : 0,
        playCount: typeof data.playCount === 'number' ? Math.max(0, data.playCount) : 0,
        downloadCount: typeof data.downloadCount === 'number' ? Math.max(0, data.downloadCount) : 0,
        likesCount: typeof data.likesCount === 'number' ? Math.max(0, data.likesCount) : 0,
        createdAtMs: readTimestampMs(data.createdAt),
        updatedAtMs: readTimestampMs(data.updatedAt),
      });
    });
    out.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    // fallback gracefully if rules aren't deployed yet or client is offline
  }
  return out;
}

export async function loadMyUgcLikes(uid: string): Promise<string[]> {
  if (!uid) return [];
  const activeDatabase = getActiveDb();
  try {
    const snap = await getDocs(
      query(collection(activeDatabase, 'ugcLikes'), where('uid', '==', uid), limit(100))
    );
    const ids: string[] = [];
    snap.forEach((d) => {
      const gid = String(d.data().gameId || '');
      if (gid) ids.push(gid);
    });
    return ids;
  } catch {
    return [];
  }
}

export async function recordGlobalGameSession(params: {
  user: User;
  gameId: string;
  gameName: string;
  durationMs: number;
  sourceKind: 'builtin' | 'ugc' | 'rom';
  isUgc?: boolean;
}): Promise<void> {
  const { user, gameId, gameName, durationMs, sourceKind, isUgc } = params;
  if (!user.emailVerified) return;
  const statId = normalizeGameStatId(gameId);
  const clampedMs = Math.max(1000, Math.min(7_200_000, Math.round(durationMs)));
  const cleanName = gameName.trim().slice(0, 80) || statId;
  const activeDatabase = getSessionDbForUid(user.uid);
  const statRef = doc(activeDatabase, 'gameStats', statId);

  try {
    const snap = await getDoc(statRef);
    if (snap.exists()) {
      await updateDoc(statRef, {
        gameName: cleanName,
        totalPlayMs: increment(clampedMs),
        playCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(statRef, {
        gameId: statId,
        gameName: cleanName,
        sourceKind,
        totalPlayMs: clampedMs,
        playCount: 1,
        downloadCount: 0,
        likesCount: 0,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // non-fatal global stats sync
  }

  if (isUgc) {
    try {
      const ugcRef = doc(activeDatabase, 'ugcGames', statId);
      const ugcSnap = await getDoc(ugcRef);
      if (ugcSnap.exists()) {
        await updateDoc(ugcRef, {
          totalPlayMs: increment(clampedMs),
          playCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // non-fatal UGC stats sync
    }
  }
}

export async function incrementStoreDownload(params: {
  user: User;
  gameId: string;
  gameName: string;
  sourceKind: 'builtin' | 'ugc' | 'rom';
  isUgc?: boolean;
}): Promise<void> {
  const { user, gameId, gameName, sourceKind, isUgc } = params;
  if (!user.emailVerified) return;
  const statId = normalizeGameStatId(gameId);
  const cleanName = gameName.trim().slice(0, 80) || statId;
  const activeDatabase = getActiveDb();
  const statRef = doc(activeDatabase, 'gameStats', statId);

  try {
    const snap = await getDoc(statRef);
    if (snap.exists()) {
      await updateDoc(statRef, {
        downloadCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(statRef, {
        gameId: statId,
        gameName: cleanName,
        sourceKind,
        totalPlayMs: 0,
        playCount: 0,
        downloadCount: 1,
        likesCount: 0,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // non-fatal
  }

  if (isUgc) {
    try {
      await updateDoc(doc(activeDatabase, 'ugcGames', statId), {
        downloadCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal
    }
  }
}

export async function publishUgcGame(params: {
  user: User;
  authorName: string;
  title: string;
  desc: string;
  category: string;
  c1: string;
  c2: string;
  htmlContent: string;
}): Promise<UgcGameRecord> {
  const { user, authorName } = params;
  const check = validateUgcSubmission(params);
  if (!check.ok) {
    throw new Error(check.error || 'Dados inválidos para publicação.');
  }

  const cleanAuthor = resolveActorDisplayName(user, authorName);
  const gameId = `ugc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const activeDatabase = getActiveDb();
  const ugcRef = doc(activeDatabase, 'ugcGames', gameId);
  const statRef = doc(activeDatabase, 'gameStats', gameId);

  try {
    const batch = writeBatch(activeDatabase);
    batch.set(ugcRef, {
      id: gameId,
      title: check.title,
      desc: check.desc,
      category: check.category,
      authorUid: user.uid,
      authorName: cleanAuthor,
      c1: check.c1,
      c2: check.c2,
      htmlContent: check.htmlContent,
      totalPlayMs: 0,
      playCount: 0,
      downloadCount: 0,
      likesCount: 0,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(statRef, {
      gameId,
      gameName: check.title.slice(0, 80),
      sourceKind: 'ugc',
      totalPlayMs: 0,
      playCount: 0,
      downloadCount: 0,
      likesCount: 0,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ugcGames/${gameId}`);
  }

  const now = Date.now();
  return {
    id: gameId,
    title: check.title,
    desc: check.desc,
    category: check.category,
    authorUid: user.uid,
    authorName: cleanAuthor,
    c1: check.c1,
    c2: check.c2,
    htmlContent: check.htmlContent,
    totalPlayMs: 0,
    playCount: 0,
    downloadCount: 0,
    likesCount: 0,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function toggleUgcLike(user: User, ugcGame: UgcGameRecord): Promise<boolean> {
  const activeDatabase = getActiveDb();
  const likeId = `${user.uid}_${ugcGame.id}`;
  const likeRef = doc(activeDatabase, 'ugcLikes', likeId);
  const ugcRef = doc(activeDatabase, 'ugcGames', ugcGame.id);
  const statRef = doc(activeDatabase, 'gameStats', ugcGame.id);

  try {
    const existingLike = await getDoc(likeRef);
    const statSnap = await getDoc(statRef);
    const batch = writeBatch(activeDatabase);
    if (existingLike.exists()) {
      batch.delete(likeRef);
      batch.update(ugcRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      if (statSnap.exists()) {
        batch.update(statRef, {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return false;
    }

    batch.set(likeRef, {
      uid: user.uid,
      gameId: ugcGame.id,
      createdAt: serverTimestamp(),
    });
    batch.update(ugcRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    if (statSnap.exists()) {
      batch.update(statRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statRef, {
        gameId: ugcGame.id,
        gameName: ugcGame.title.slice(0, 80),
        sourceKind: 'ugc',
        totalPlayMs: ugcGame.totalPlayMs,
        playCount: ugcGame.playCount,
        downloadCount: ugcGame.downloadCount,
        likesCount: 1,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ugcLikes/${likeId}`);
  }
}

export async function deleteUgcGame(user: User, gameId: string): Promise<void> {
  const activeDatabase = getActiveDb();
  const path = `ugcGames/${gameId}`;
  try {
    const ref = doc(activeDatabase, 'ugcGames', gameId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    if (snap.data().authorUid !== user.uid) {
      throw new Error('Apenas o criador pode excluir este jogo.');
    }
    await deleteDoc(ref);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Apenas o criador')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
